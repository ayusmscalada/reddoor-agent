"""
REDDoor Wattpad Intelligence Scraper — score_content.py
Phase 4: AI scoring — evaluate each excerpt across emotional dimensions.

Uses OpenAI or OpenRouter. Provider configurable via env.
Batches requests to minimize token spend.
"""

import asyncio
import json
import os
import time
from typing import Any, Optional

import httpx

from config import (
    AI_PROVIDER, OPENAI_API_KEY, OPENROUTER_API_KEY,
    OPENAI_MODEL, OPENROUTER_MODEL,
    STORY_EXCERPTS_FILE, SCORED_LIBRARY_FILE,
    SCORING_BATCH_SIZE, MIN_TOTAL_SCORE_KEEP, SCORE_WEIGHTS,
)
from prompts import SCENE_SCORING_SYSTEM, SCENE_SCORING_USER
from utils import log, load_json, save_json, ProgressTracker, sync_retry, DATA_DIR

# ─── AI Client ────────────────────────────────────────────

class AIClient:
    """Unified OpenAI / OpenRouter client with retry logic."""

    def __init__(self):
        if AI_PROVIDER == "openrouter":
            if not OPENROUTER_API_KEY:
                raise ValueError("OPENROUTER_API_KEY not set. Check your .env file.")
            self.api_key = OPENROUTER_API_KEY
            self.base_url = "https://openrouter.ai/api/v1"
            self.model = OPENROUTER_MODEL
            self.extra_headers = {
                "HTTP-Referer": "https://reddoor.app",
                "X-Title": "REDDoor Content Intelligence",
            }
        else:
            if not OPENAI_API_KEY:
                raise ValueError("OPENAI_API_KEY not set. Check your .env file.")
            self.api_key = OPENAI_API_KEY
            self.base_url = "https://api.openai.com/v1"
            self.model = OPENAI_MODEL
            self.extra_headers = {}

        self.client = httpx.Client(
            timeout=httpx.Timeout(60.0),
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
                **self.extra_headers,
            },
        )

    @sync_retry(max_retries=4, backoff=10.0, exceptions=(httpx.HTTPError, json.JSONDecodeError, ValueError))
    def chat(self, system: str, user: str, temperature: float = 0.3) -> str:
        """Make a chat completion request. Returns raw response text."""
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": temperature,
            "max_tokens": 800,
            "response_format": {"type": "json_object"},
        }

        response = self.client.post(f"{self.base_url}/chat/completions", json=payload)

        if response.status_code == 429:
            retry_after = int(response.headers.get("Retry-After", 60))
            log.warning(f"[AI] Rate limited — sleeping {retry_after}s")
            time.sleep(retry_after)
            raise httpx.HTTPError("Rate limited")

        if response.status_code != 200:
            raise httpx.HTTPError(f"HTTP {response.status_code}: {response.text[:200]}")

        data = response.json()
        return data["choices"][0]["message"]["content"]

    def score_excerpt(self, excerpt: dict) -> Optional[dict]:
        """Score a single excerpt. Returns enriched dict or None if scoring fails."""
        story_title = excerpt.get("story_title", "Unknown")
        chapter_title = excerpt.get("chapter_title", "Unknown")
        text = excerpt.get("chapter_text", "")

        if not text or len(text) < 100:
            log.debug(f"[Scorer] Skipping too-short excerpt: {story_title} / {chapter_title}")
            return None

        user_prompt = SCENE_SCORING_USER.format(
            story_title=story_title,
            chapter_title=chapter_title,
            excerpt=text[:4000],  # Hard cap to control token usage
        )

        try:
            raw = self.chat(SCENE_SCORING_SYSTEM, user_prompt)
            scores = json.loads(raw)
        except (json.JSONDecodeError, KeyError) as e:
            log.warning(f"[Scorer] JSON parse failed for '{story_title}': {e}")
            return None
        except Exception as e:
            log.error(f"[Scorer] Scoring error for '{story_title}': {e}")
            return None

        # Calculate weighted total
        total = _compute_weighted_total(scores)
        scores["weighted_total"] = total

        return {**excerpt, "scores": scores}

    def close(self):
        self.client.close()


# ─── Weighted Total Calculator ────────────────────────────

def _compute_weighted_total(scores: dict) -> float:
    """
    Compute weighted score from individual dimensions.
    generic_score is inverted (lower generic = better).
    """
    total = 0.0
    for dim, weight in SCORE_WEIGHTS.items():
        val = scores.get(dim, 5)  # Default to 5 if missing
        if not isinstance(val, (int, float)):
            val = 5
        # Invert generic_score
        if dim == "generic_score":
            val = 10 - val
        total += val * weight

    return round(total, 2)


# ─── Batch Scorer ─────────────────────────────────────────

def score_batch(client: AIClient, batch: list[dict]) -> list[dict]:
    """Score a batch of excerpts. Returns only those that passed the quality threshold."""
    results = []
    for i, excerpt in enumerate(batch, 1):
        log.debug(f"[Scorer] Scoring {i}/{len(batch)}: {excerpt.get('story_title', '?')} / {excerpt.get('chapter_title', '?')}")
        scored = client.score_excerpt(excerpt)

        if scored is None:
            continue

        total = scored["scores"].get("weighted_total", 0)
        if total < MIN_TOTAL_SCORE_KEEP:
            log.debug(f"[Scorer] Below threshold ({total:.1f} < {MIN_TOTAL_SCORE_KEEP}): {scored['story_title']}")
            continue

        results.append(scored)

        # Brief pause between API calls to respect rate limits
        time.sleep(1.5)

    return results


# ─── Main Scorer Runner ───────────────────────────────────

def run_scorer():
    log.info("[Scorer] Loading story excerpts…")
    excerpts = load_json(STORY_EXCERPTS_FILE)

    if not excerpts:
        log.error("[Scorer] No excerpts found. Run scrape_story.py first.")
        return []

    # Resume: skip already-scored chapters
    existing_scored = load_json(SCORED_LIBRARY_FILE)
    already_scored_urls = {s.get("chapter_url") for s in existing_scored}

    pending = [e for e in excerpts if e.get("chapter_url") not in already_scored_urls]
    log.info(f"[Scorer] {len(excerpts)} total excerpts | {len(pending)} pending | {len(existing_scored)} already scored")

    if not pending:
        log.info("[Scorer] Nothing to score — all excerpts already processed.")
        return existing_scored

    client = AIClient()
    progress = ProgressTracker()
    all_scored = list(existing_scored)

    try:
        # Process in batches
        total_batches = (len(pending) + SCORING_BATCH_SIZE - 1) // SCORING_BATCH_SIZE

        for batch_num in range(0, len(pending), SCORING_BATCH_SIZE):
            batch = pending[batch_num:batch_num + SCORING_BATCH_SIZE]
            batch_idx = batch_num // SCORING_BATCH_SIZE + 1

            log.info(f"[Scorer] Batch {batch_idx}/{total_batches} ({len(batch)} excerpts)…")

            scored_batch = score_batch(client, batch)
            all_scored.extend(scored_batch)

            # Checkpoint after each batch
            save_json(all_scored, SCORED_LIBRARY_FILE)
            progress.set("total_scored", len(all_scored))
            progress.set("scored_batches", batch_idx)

            log.info(f"[Scorer] Batch {batch_idx} done: {len(scored_batch)}/{len(batch)} kept | Total: {len(all_scored)}")

    finally:
        client.close()

    # Final summary stats
    if all_scored:
        avg_score = sum(s["scores"].get("weighted_total", 0) for s in all_scored) / len(all_scored)
        top = sorted(all_scored, key=lambda s: s["scores"].get("weighted_total", 0), reverse=True)[:5]
        log.info(f"[Scorer] ✅ Complete. {len(all_scored)} high-quality excerpts kept.")
        log.info(f"[Scorer] Average score: {avg_score:.2f}")
        log.info("[Scorer] Top 5 stories:")
        for s in top:
            log.info(f"  → {s['story_title']} / {s['chapter_title']} — {s['scores'].get('weighted_total', 0):.1f}")

    save_json(all_scored, SCORED_LIBRARY_FILE)
    return all_scored


# ─── Entry Point ─────────────────────────────────────────

if __name__ == "__main__":
    run_scorer()
