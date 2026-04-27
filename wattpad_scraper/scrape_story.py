"""
REDDoor Wattpad Intelligence Scraper — scrape_story.py
Phase 3: Content extraction — extract high-value chapter excerpts from filtered stories.

Does NOT blindly dump entire books.
Extracts: opening chapters, tension peaks, reveal scenes, romantic dialogue moments.
"""

import asyncio
import re
from typing import Optional
from urllib.parse import urljoin

from bs4 import BeautifulSoup
from playwright.async_api import (
    Browser, BrowserContext, Page, Playwright,
    async_playwright, TimeoutError as PlaywrightTimeout,
)

from config import (
    WATTPAD_BASE_URL, FILTERED_STORIES_FILE, STORY_EXCERPTS_FILE,
    HEADLESS_MODE, USE_PROXY, PROXY_URL, PAGE_LOAD_TIMEOUT_MS,
    MAX_CHAPTERS_PER_STORY, MAX_CHARS_PER_CHAPTER,
    HIGH_VALUE_CHAPTER_POSITIONS,
)
from utils import (
    log, rate_limiter, DeduplicationTracker, ProgressTracker,
    normalize_text, truncate_text, classify_scene_type,
    load_json, save_json, append_json_records, random_user_agent,
    async_retry, estimate_word_count, DATA_DIR,
)
from discover import create_browser


# ─── Chapter Link Extractor ───────────────────────────────

async def get_chapter_links(page: Page, story_url: str) -> list[dict]:
    """
    Navigate to a story's table of contents and extract chapter links.
    Returns list of {chapter_title, chapter_url, chapter_position}.
    """
    await rate_limiter.wait()

    # Wattpad story pages have a table of contents
    toc_url = story_url if story_url.endswith("/") else story_url + "/"

    try:
        await page.goto(toc_url, timeout=PAGE_LOAD_TIMEOUT_MS, wait_until="networkidle")
        await asyncio.sleep(2)

        # Click the "Parts" tab to reveal the chapter list
        try:
            parts_tab = page.locator("button#tab-parts, [data-key='tab-parts']")
            if await parts_tab.count() > 0:
                await parts_tab.first.click()
                await asyncio.sleep(1.5)
                # Wait for links to appear
                await page.wait_for_selector("a._6qDMB, a[href*='/story/']", timeout=5000)
        except Exception as e:
            log.debug(f"[Scraper] Failed to click Parts tab or wait for chapters: {e}")

        # Try to expand full chapter list if paginated
        try:
            load_more = page.locator("button[class*='load-more'], a[class*='more-chapters'], button:has-text('Show more')")
            if await load_more.count() > 0:
                await load_more.first.click()
                await asyncio.sleep(1)
        except Exception:
            pass

        html = await page.content()
    except PlaywrightTimeout:
        log.warning(f"[Scraper] Timeout loading story page: {story_url}")
        return []

    soup = BeautifulSoup(html, "html.parser")

    # Chapter links can appear in various containers
    chapter_links = []

    # Primary: ordered list of chapters
    chapter_selectors = [
        "a._6qDMB",
        "ol[class*='story-parts'] li a",
        "ul[class*='story-parts'] li a",
        "div[class*='chapters'] a[href*='/']",
        "a[class*='chapter-row']",
        "[data-part-number] a",
    ]

    anchors = []
    for sel in chapter_selectors:
        anchors = soup.select(sel)
        if anchors:
            break

    if not anchors:
        # Fallback: find any /chapter/ or numeric path links within the story
        story_id = _extract_story_id(story_url)
        if story_id:
            anchors = [a for a in soup.select("a[href]")
                       if story_id in a.get("href", "") and a.get("href") != story_url]

    for idx, anchor in enumerate(anchors):
        href = anchor.get("href", "")
        if not href:
            continue
        if not href.startswith("http"):
            href = WATTPAD_BASE_URL + href

        title_text = anchor.get_text(strip=True) or f"Chapter {idx + 1}"

        chapter_links.append({
            "chapter_title": title_text,
            "chapter_url": href,
            "chapter_position": idx,
        })

    log.debug(f"[Scraper] Found {len(chapter_links)} chapters for {story_url}")
    return chapter_links


def _extract_story_id(url: str) -> Optional[str]:
    """Extract numeric story ID from a Wattpad story URL."""
    match = re.search(r"/story/(\d+)", url)
    return match.group(1) if match else None


# ─── Chapter Content Extractor ────────────────────────────

@async_retry(max_retries=3)
async def extract_chapter(page: Page, chapter: dict, story_title: str) -> Optional[dict]:
    """
    Scrape a single chapter page and return structured excerpt data.
    """
    await rate_limiter.wait()

    try:
        await page.goto(chapter["chapter_url"], timeout=PAGE_LOAD_TIMEOUT_MS, wait_until="domcontentloaded")
        await asyncio.sleep(2.5)

        # Scroll to trigger lazy-loaded content
        await page.evaluate("window.scrollTo(0, document.body.scrollHeight / 3)")
        await asyncio.sleep(1)

        html = await page.content()
    except PlaywrightTimeout:
        log.warning(f"[Scraper] Timeout: {chapter['chapter_url']}")
        return None
    except Exception as e:
        log.error(f"[Scraper] Error loading chapter {chapter['chapter_url']}: {e}")
        return None

    soup = BeautifulSoup(html, "html.parser")

    # Extract chapter text — Wattpad wraps content in a pre tag or paragraph container
    content_selectors = [
        "pre._1-Z8G",
        "pre[class*='content']",
        "div[class*='page-content']",
        "div[class*='chapter-content']",
        "div[class*='story-content']",
        "[data-key='content']",
        "div.panel-reading",
    ]

    raw_text = ""
    for sel in content_selectors:
        el = soup.select_one(sel)
        if el:
            raw_text = el.get_text(separator="\n")
            break

    if not raw_text:
        # Broad fallback: grab all paragraph text in main content area
        main = soup.select_one("main, article, [role='main']")
        if main:
            paras = main.select("p")
            raw_text = "\n\n".join(p.get_text(strip=True) for p in paras if len(p.get_text(strip=True)) > 20)

    if not raw_text or len(raw_text.strip()) < 200:
        log.debug(f"[Scraper] Insufficient content at {chapter['chapter_url']}")
        return None

    # Normalize and truncate
    cleaned = normalize_text(raw_text)
    excerpt = truncate_text(cleaned, MAX_CHARS_PER_CHAPTER)

    word_count = estimate_word_count(cleaned)
    scene_type = classify_scene_type(cleaned, chapter.get("chapter_title", ""))

    return {
        "story_title": story_title,
        "chapter_title": chapter["chapter_title"],
        "chapter_url": chapter["chapter_url"],
        "chapter_text": excerpt,
        "chapter_position": chapter["chapter_position"],
        "word_count": word_count,
        "estimated_scene_type": scene_type,
    }


# ─── Story Processor ──────────────────────────────────────

def _select_target_chapters(chapters: list[dict]) -> list[dict]:
    """
    Intelligent chapter selection — don't scrape everything.
    Always take first 2-3 chapters (opening hook) + sample from later chapters.
    """
    if not chapters:
        return []

    selected = []
    total = len(chapters)

    # Always grab opening chapters (hook and tension setup)
    for pos in HIGH_VALUE_CHAPTER_POSITIONS:
        if pos < total:
            selected.append(chapters[pos])

    # If story is long enough, add a mid-point chapter (likely tension peak)
    if total >= 10:
        mid = chapters[total // 2]
        if mid not in selected:
            selected.append(mid)

    # Add a chapter from the 70-80% mark (often a reveal or emotional peak)
    late_pos = int(total * 0.75)
    if late_pos < total and chapters[late_pos] not in selected:
        selected.append(chapters[late_pos])

    # Cap total at MAX_CHAPTERS_PER_STORY
    return selected[:MAX_CHAPTERS_PER_STORY]


async def process_story(page: Page, story: dict, dedup: DeduplicationTracker) -> list[dict]:
    """Process one story: get chapters, select targets, extract excerpts."""
    story_url = story["story_url"]
    story_title = story.get("title", "Unknown")

    log.info(f"[Scraper] Processing: '{story_title}'")

    chapters = await get_chapter_links(page, story_url)
    if not chapters:
        log.warning(f"[Scraper] No chapters found for '{story_title}'")
        return []

    targets = _select_target_chapters(chapters)
    log.debug(f"[Scraper] Selected {len(targets)}/{len(chapters)} chapters for '{story_title}'")

    excerpts = []
    for chapter in targets:
        if dedup.is_seen(chapter["chapter_url"]):
            log.debug(f"[Scraper] Already scraped: {chapter['chapter_url']}")
            continue

        result = await extract_chapter(page, chapter, story_title)
        if result:
            # Enrich with story-level metadata
            result["story_url"] = story_url
            result["story_author"] = story.get("author", "")
            result["story_tags"] = story.get("tags", [])
            result["story_reads"] = story.get("reads", 0)
            result["story_votes"] = story.get("votes", 0)
            result["story_quality_score"] = story.get("quality_score", 0)
            excerpts.append(result)
            dedup.mark_seen(chapter["chapter_url"])

    log.info(f"[Scraper] '{story_title}': extracted {len(excerpts)} excerpts")
    return excerpts


# ─── Main Scraper Runner ──────────────────────────────────

async def run_scraper():
    log.info("[Scraper] Loading filtered stories…")
    stories = load_json(FILTERED_STORIES_FILE)

    if not stories:
        log.error("[Scraper] No filtered stories found. Run filter_stories.py first.")
        return

    # Resume support
    existing_excerpts = load_json(STORY_EXCERPTS_FILE)
    dedup = DeduplicationTracker(DATA_DIR / "dedup_scraper.json")
    for exc in existing_excerpts:
        dedup.mark_seen(exc.get("chapter_url", ""))

    progress = ProgressTracker()
    scraped_urls = set(progress.get("scraped_story_urls", []))

    # Filter to only unprocessed stories
    pending = [s for s in stories if s["story_url"] not in scraped_urls]
    log.info(f"[Scraper] {len(stories)} total stories | {len(pending)} pending | {len(existing_excerpts)} existing excerpts")

    all_excerpts = list(existing_excerpts)
    
    # Concurrency control
    CONCURRENCY_LIMIT = 3  # Start conservative to avoid bans
    sem = asyncio.Semaphore(CONCURRENCY_LIMIT)

    async with async_playwright() as pw:
        browser, context = await create_browser(pw)
        
        async def scrape_with_sem(story, idx):
            async with sem:
                # Each worker gets its own page to avoid state conflicts
                page = await context.new_page()
                try:
                    log.info(f"[Scraper] Story {idx}/{len(pending)}: {story.get('title', '?')}")
                    excerpts = await process_story(page, story, dedup)
                    if excerpts:
                        all_excerpts.extend(excerpts)
                        # Periodic save to avoid data loss
                        append_json_records(excerpts, STORY_EXCERPTS_FILE)
                    
                    scraped_urls.add(story["story_url"])
                    progress.set("scraped_story_urls", list(scraped_urls))
                    progress.set("total_excerpts", len(all_excerpts))
                    dedup.flush()
                except Exception as e:
                    log.error(f"[Scraper] Failed processing '{story.get('title', '?')}': {e}")
                finally:
                    await page.close()

        try:
            tasks = [scrape_with_sem(story, i) for i, story in enumerate(pending, 1)]
            await asyncio.gather(*tasks)
        finally:
            await context.close()
            await browser.close()

    log.info(f"[Scraper] ✅ Complete. {len(all_excerpts)} total excerpts in {STORY_EXCERPTS_FILE.name}")
    return all_excerpts


# ─── Entry Point ─────────────────────────────────────────

if __name__ == "__main__":
    asyncio.run(run_scraper())
