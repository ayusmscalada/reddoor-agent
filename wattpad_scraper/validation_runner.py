"""
REDDoor Wattpad Intelligence Scraper — validation_runner.py
Runs the full pipeline in Validation Mode and generates a comprehensive report.
"""

import asyncio
import json
import logging
from collections import Counter
from pathlib import Path

# Force validation mode on
import os
os.environ["VALIDATION_MODE"] = "true"

from config import (
    DATA_DIR, DISCOVERED_STORIES_FILE, FILTERED_STORIES_FILE,
    STORY_EXCERPTS_FILE, SCORED_LIBRARY_FILE, AI_PROVIDER, OPENROUTER_MODEL, OPENAI_MODEL
)
from discover import run_discovery
from filter_stories import run_filter
from scrape_story import run_scraper
from score_content import run_scorer
from store_data import export_retrieval_json
from utils import log

VALIDATION_REPORT_FILE = DATA_DIR / "validation_report.json"
MANUAL_REVIEW_FILE = DATA_DIR / "manual_review.json"

# Pricing (input / output per 1M tokens)
PRICING_PER_1M = {
    "openai/gpt-4o-mini": (0.15, 0.60),
    "gpt-4o-mini": (0.15, 0.60),
    "openai/gpt-4o": (5.00, 15.00),
    "gpt-4o": (5.00, 15.00)
}

def clear_validation_data():
    """Clear old validation data to ensure a clean run."""
    log.info("[Validation] Clearing previous validation data...")
    for f in [DISCOVERED_STORIES_FILE, FILTERED_STORIES_FILE, STORY_EXCERPTS_FILE, SCORED_LIBRARY_FILE, VALIDATION_REPORT_FILE, MANUAL_REVIEW_FILE]:
        if f.exists():
            f.unlink()
            
    # Clear dedup files
    for f in DATA_DIR.glob("dedup_*.json"):
        f.unlink()
    
    # Clear progress
    progress_file = DATA_DIR / "progress.json"
    if progress_file.exists():
        progress_file.unlink()

def analyze_duplicate_leakage(discovered, scraped):
    """Ensure no duplicates leaked through."""
    discovered_urls = [s["story_url"] for s in discovered]
    scraped_urls = [s.get("story_url") for s in scraped]
    
    disc_dupes = len(discovered_urls) - len(set(discovered_urls))
    scrape_dupes = len(scraped_urls) - len(set(scraped_urls))
    
    return {
        "discovered_duplicates": disc_dupes,
        "scraped_duplicates": scrape_dupes,
        "leakage_detected": disc_dupes > 0 or scrape_dupes > 0
    }

def generate_cost_report(num_scored_scenes: int):
    """Generate cost report using safe estimates."""
    model = OPENROUTER_MODEL if AI_PROVIDER == "openrouter" else OPENAI_MODEL
    in_price, out_price = PRICING_PER_1M.get(model, (0.15, 0.60)) # Default to 4o-mini
    
    # Safe estimate: 2000 input, 500 output tokens per scene = 2500 total
    tokens_in = 2000
    tokens_out = 500
    
    cost_per_scene = (tokens_in / 1_000_000 * in_price) + (tokens_out / 1_000_000 * out_price)
    
    # Estimate scenes per story: avg 3
    avg_scenes_per_story = 3
    
    return {
        "model_used": model,
        "estimated_cost_per_scene": round(cost_per_scene, 5),
        "cost_per_100_stories": round(100 * avg_scenes_per_story * cost_per_scene, 2),
        "cost_per_500_stories": round(500 * avg_scenes_per_story * cost_per_scene, 2),
        "cost_per_2000_stories": round(2000 * avg_scenes_per_story * cost_per_scene, 2),
    }

def get_failure_tags(scores: dict, generic_score: float) -> list:
    tags = []
    if scores.get("anticipation_score", 0) < 5:
        tags.append("no_tension")
    if scores.get("seduction_score", 0) < 4 and generic_score < 4:
        tags.append("explicit_without_emotion")
    if scores.get("retellable_moment_score", 0) < 5:
        tags.append("weak_retellable_moment")
    if scores.get("dialogue_quality", 0) < 5:
        tags.append("generic_dialogue")
    if generic_score > 7:
        tags.append("fanfic_noise")
        
    return tags

def run_validation():
    clear_validation_data()
    
    log.info("=========================================")
    log.info("🚀 STARTING VALIDATION RUNNER")
    log.info("=========================================")
    
    discovered = asyncio.run(run_discovery())
    filtered = run_filter()
    scraped = asyncio.run(run_scraper())
    scored = run_scorer()
    
    log.info("[Validation] Pipeline complete. Generating reports...")
    
    # Analysis
    duplicates = analyze_duplicate_leakage(discovered, scraped)
    costs = generate_cost_report(len(scored))
    
    # Score Calibration
    all_totals = [s["scores"].get("weighted_total", 0) for s in scored]
    avg_score = sum(all_totals) / len(all_totals) if all_totals else 0
    
    high_score_scenes = len([s for s in all_totals if s >= 8.0])
    
    # Archetype distribution
    archetypes = [s["scores"].get("story_archetype", "unknown") for s in scored]
    archetype_dist = dict(Counter(archetypes))
    
    # Split top vs bad
    # Rank by retellable_moment_score -> emotional_depth -> anticipation_score
    def sort_key(scene):
        sc = scene["scores"]
        return (
            sc.get("retellable_moment_score", 0),
            sc.get("emotional_depth", 0),
            sc.get("anticipation_score", 0)
        )
        
    sorted_scored = sorted(scored, key=sort_key, reverse=True)
    
    top_examples = []
    bad_examples = []
    
    for s in sorted_scored:
        sc = s["scores"]
        is_bad = sc.get("weighted_total", 0) < 6.0
        
        example = {
            "title": s.get("story_title", ""),
            "chapter": s.get("chapter_title", ""),
            "scene_type": s.get("estimated_scene_type", ""),
            "scores": sc,
        }
        
        if is_bad:
            example["is_generic_romance_spam"] = sc.get("generic_score", 0) > 7
            example["failure_tags"] = get_failure_tags(sc, sc.get("generic_score", 0))
            example["why_it_failed"] = sc.get("scene_quality_summary", "")
            bad_examples.append(example)
        else:
            example["why_it_passed"] = sc.get("scene_quality_summary", "")
            top_examples.append(example)
            
    # Hard No-Go Rule: Are the top 10 interchangeable? (i.e. generic score > 6 for most)
    top_10 = sorted_scored[:10]
    high_generic_count = sum(1 for s in top_10 if s["scores"].get("generic_score", 0) > 6)
    interchangeable_flag = high_generic_count >= 5  # If half of the top 10 are generic
    
    ready_for_scale = True
    no_go_reason = []
    
    if interchangeable_flag:
        ready_for_scale = False
        no_go_reason.append("Top 10 examples feel interchangeable (high generic_score).")
    if avg_score > 8.5:
        ready_for_scale = False
        no_go_reason.append("Score inflation detected (average score > 8.5). AI is grading too softly.")
    if duplicates["leakage_detected"]:
        ready_for_scale = False
        no_go_reason.append("Duplicate stories leaked into the pipeline.")
        
    # Generate Manual Review
    manual_review = []
    for s in top_10:
        manual_review.append({
            "story_title": s.get("story_title"),
            "chapter_title": s.get("chapter_title"),
            "chapter_text": s.get("chapter_text", "")[:1500] + "...", # Truncated for readability
            "scores": s.get("scores"),
            "emotional_markers": s["scores"].get("emotional_markers", []),
            "retellable_moment_candidates": s["scores"].get("retellable_moment_candidates", [])
        })
        
    MANUAL_REVIEW_FILE.write_text(json.dumps(manual_review, indent=2, ensure_ascii=False), encoding="utf-8")
    
    # Generate Validation Report
    report = {
        "READY_FOR_SCALE": ready_for_scale,
        "no_go_reasons": no_go_reason,
        "metrics": {
            "stories_discovered": len(discovered),
            "stories_filtered_kept": len(filtered),
            "stories_rejected": len(discovered) - len(filtered),
            "chapters_extracted": len(scraped),
            "chapters_scored": len(scored),
            "high_score_scenes": high_score_scenes,
            "average_score": round(avg_score, 2)
        },
        "archetype_distribution": archetype_dist,
        "duplicate_check": duplicates,
        "cost_projection": costs,
        "top_examples_summary": top_examples[:5],
        "bad_examples_summary": bad_examples[:5],
        "recommended_threshold_changes": []
    }
    
    # Filter calibration
    if len(filtered) / max(1, len(discovered)) < 0.2:
        report["recommended_threshold_changes"].append("Quality filter too strict. Survived < 20%. Consider lowering MIN_READS or MIN_VOTES.")
    elif len(filtered) / max(1, len(discovered)) > 0.8:
        report["recommended_threshold_changes"].append("Quality filter too weak. Survived > 80%. Consider raising MIN_READS.")
        
    VALIDATION_REPORT_FILE.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    
    log.info("=========================================")
    log.info(f"✅ VALIDATION COMPLETE. READY FOR SCALE: {ready_for_scale}")
    log.info(f"Report saved to {VALIDATION_REPORT_FILE}")
    log.info(f"Manual review file saved to {MANUAL_REVIEW_FILE}")
    log.info("=========================================")

if __name__ == "__main__":
    run_validation()
