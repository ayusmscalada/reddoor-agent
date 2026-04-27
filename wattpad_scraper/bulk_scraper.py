"""
REDDoor Wattpad Intelligence Scraper — bulk_scraper.py
Production runner for large-scale data extraction without AI scoring.
"""

import asyncio
import os
import sys

# Ensure validation mode is OFF
os.environ["VALIDATION_MODE"] = "false"

from config import (
    DATA_DIR, DISCOVERED_STORIES_FILE, FILTERED_STORIES_FILE,
    STORY_EXCERPTS_FILE, TARGET_STORY_COUNT, TOP_N_STORIES
)
from discover import run_discovery
from filter_stories import run_filter
from scrape_story import run_scraper
from utils import log, load_json

async def run_bulk_pipeline():
    log.info("=========================================")
    log.info("🚀 STARTING BULK SCRAPER (PRODUCTION)")
    log.info(f"   Target Discovery: {TARGET_STORY_COUNT}")
    log.info(f"   Scrape Limit (Top N): {TOP_N_STORIES}")
    log.info("=========================================")

    # Phase 1: Discovery
    log.info("[Pipeline] Phase 1: Discovery...")
    discovered = await run_discovery()
    log.info(f"[Pipeline] Discovery complete. Found {len(discovered)} stories.")

    # Phase 2: Filtering
    log.info("[Pipeline] Phase 2: Filtering...")
    filtered = run_filter()
    log.info(f"[Pipeline] Filtering complete. {len(filtered)} stories passed.")

    if not filtered:
        log.error("[Pipeline] No stories passed the filter. Stopping.")
        return

    # Phase 3: Content Extraction
    log.info("[Pipeline] Phase 3: Content Extraction (Excerpts)...")
    excerpts = await run_scraper()
    
    # Final Summary
    log.info("=========================================")
    log.info("✅ BULK SCRAPING COMPLETE")
    log.info(f"   Stories Processed: {len(filtered)}")
    log.info(f"   Excerpts Extracted: {len(excerpts) if excerpts else 0}")
    log.info(f"   Output File: {STORY_EXCERPTS_FILE}")
    log.info("=========================================")

if __name__ == "__main__":
    try:
        asyncio.run(run_bulk_pipeline())
    except KeyboardInterrupt:
        log.info("\n[!] Stopped by user.")
    except Exception as e:
        log.error(f"[!] Critical Error: {e}")
        sys.exit(1)
