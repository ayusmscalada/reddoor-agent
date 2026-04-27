"""
REDDoor Wattpad Intelligence Scraper — discover.py
Phase 1: Search and discover candidate stories from Wattpad.

Runs 20 targeted search queries, paginates results, and collects
story metadata into discovered_stories.json.
"""

import asyncio
import json
import sys
from typing import Optional
from urllib.parse import quote_plus

from bs4 import BeautifulSoup
from playwright.async_api import (
    Browser, BrowserContext, Page, Playwright,
    async_playwright, TimeoutError as PlaywrightTimeout,
)

from config import (
    WATTPAD_BASE_URL, WATTPAD_SEARCH_URL,
    HEADLESS_MODE, USE_PROXY, PROXY_URL,
    PAGE_LOAD_TIMEOUT_MS, TARGET_STORY_COUNT,
    MAX_STORIES_PER_QUERY, MAX_PAGES_PER_QUERY,
    DISCOVERED_STORIES_FILE, USER_AGENTS,
)
from utils import (
    log, rate_limiter, DeduplicationTracker, ProgressTracker,
    parse_count, save_json, load_json, random_user_agent, async_retry,
    DATA_DIR,
)

# ─── Browser Factory ──────────────────────────────────────

async def create_browser(playwright: Playwright) -> tuple[Browser, BrowserContext]:
    launch_args = {
        "headless": HEADLESS_MODE,
        "args": [
            "--no-sandbox",
            "--disable-blink-features=AutomationControlled",
            "--disable-dev-shm-usage",
        ],
    }
    if USE_PROXY and PROXY_URL:
        launch_args["proxy"] = {"server": PROXY_URL}

    browser = await playwright.chromium.launch(**launch_args)
    context = await browser.new_context(
        user_agent=random_user_agent(),
        viewport={"width": 1440, "height": 900},
        locale="en-US",
        timezone_id="America/New_York",
        extra_http_headers={
            "Accept-Language": "en-US,en;q=0.9",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
            "DNT": "1",
        },
    )
    # Stealth: mask webdriver property
    await context.add_init_script("""
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        window.chrome = { runtime: {} };
    """)
    return browser, context


# ─── Story Extractor ─────────────────────────────────────

def extract_story_cards(html: str, query: str) -> list[dict]:
    """Parse story cards from a Wattpad search results page."""
    soup = BeautifulSoup(html, "html.parser")
    stories = []

    # Wattpad's search results use multiple possible selectors depending on page variant
    # Primary: story-card components, fallback: list items
    card_selectors = [
        "a.story-card",
        "div[class*='story-card']",
        "li[class*='story-item']",
        "div[class*='search-result']",
        "article",
    ]

    cards = []
    for sel in card_selectors:
        cards = soup.select(sel)
        if cards:
            break

    if not cards:
        # Last fallback: find all anchor tags pointing to /story/ paths
        log.debug(f"[Discover] No card containers found — using anchor fallback")
        anchors = soup.select("a[href*='/story/']")
        seen_hrefs = set()
        for a in anchors:
            href = a.get("href", "")
            if href and href not in seen_hrefs:
                seen_hrefs.add(href)
                stories.append({
                    "title": a.get_text(strip=True) or "Unknown",
                    "story_url": href if href.startswith("http") else WATTPAD_BASE_URL + href,
                    "author": "",
                    "tags": [],
                    "genre": "Romance",
                    "reads": 0,
                    "votes": 0,
                    "description": "",
                    "cover_image": "",
                    "story_length_estimate": "unknown",
                    "status": "unknown",
                    "source_query": query,
                })
        return stories

    for card in cards:
        try:
            story = _parse_card(card, query)
            if story:
                stories.append(story)
        except Exception as e:
            log.debug(f"[Discover] Card parse error: {e}")

    return stories


def _parse_card(card, query: str) -> Optional[dict]:
    """Extract structured data from a single story card element."""

    # Title + URL
    title_el = (
        card.select_one(".title") or
        card.select_one("a[class*='story-title']") or
        card.select_one("h3 a") or
        card.select_one("h2 a") or
        card.select_one("a[href*='/story/']")
    )
    if not title_el:
        return None

    title = title_el.get_text(strip=True)
    raw_url = title_el.get("href", "") or card.get("href", "")
    if not raw_url:
        return None
    story_url = raw_url if raw_url.startswith("http") else WATTPAD_BASE_URL + raw_url

    # Author
    author_el = (
        card.select_one("a[class*='author']") or
        card.select_one("[class*='username']") or
        card.select_one("span[class*='author']")
    )
    author = author_el.get_text(strip=True) if author_el else ""

    # Reads & votes
    stats_list = card.select(".story-info ul li")
    reads_raw = votes_raw = ""
    if stats_list and len(stats_list) >= 2:
        reads_raw = stats_list[0].get_text(strip=True)
        votes_raw = stats_list[1].get_text(strip=True)
    else:
        stats = card.select("[class*='stats'] span, [class*='read-count'], [class*='vote-count']")
        for stat in stats:
            text = stat.get_text(strip=True)
            aria = stat.get("aria-label", "").lower()
            if "read" in aria or "read" in text.lower():
                reads_raw = text
            elif "vote" in aria or "vote" in text.lower():
                votes_raw = text

    # Also try data attributes
    reads_attr = card.get("data-reads") or card.select_one("[data-reads]")
    if reads_attr and not reads_raw:
        reads_raw = str(reads_attr) if isinstance(reads_attr, str) else reads_attr.get("data-reads", "")

    # Description
    desc_el = (
        card.select_one("[class*='description']") or
        card.select_one("[class*='blurb']") or
        card.select_one("p")
    )
    description = desc_el.get_text(strip=True) if desc_el else ""

    # Tags
    tag_els = card.select("[class*='tag'], [class*='genre']")
    tags = [t.get_text(strip=True) for t in tag_els if t.get_text(strip=True)]

    # Cover image
    img_el = card.select_one("img[src], img[data-src]")
    cover_image = ""
    if img_el:
        cover_image = img_el.get("src") or img_el.get("data-src") or ""

    # Status
    status_el = card.select_one("[class*='status'], [class*='completed'], [class*='ongoing']")
    status = "unknown"
    if status_el:
        st = status_el.get_text(strip=True).lower()
        if "complet" in st:
            status = "completed"
        elif "ongoing" in st or "in progress" in st:
            status = "ongoing"

    return {
        "title": title,
        "story_url": story_url,
        "author": author,
        "tags": tags,
        "genre": "Romance",
        "reads": parse_count(reads_raw),
        "votes": parse_count(votes_raw),
        "description": description,
        "cover_image": cover_image,
        "story_length_estimate": "unknown",
        "status": status,
        "source_query": query,
    }


# ─── Single Search Query ──────────────────────────────────

@async_retry(max_retries=3)
async def search_query(
    page: Page,
    query: str,
    dedup: DeduplicationTracker,
    max_stories: int = MAX_STORIES_PER_QUERY,
) -> list[dict]:
    """Run one search query and collect up to max_stories results across pages."""
    collected = []
    page_num = 0

    log.info(f"[Discover] Starting query: '{query}' (target: {max_stories})")

    while len(collected) < max_stories and page_num < MAX_PAGES_PER_QUERY:
        encoded = quote_plus(query)
        url = f"https://www.wattpad.com/search/{encoded}?sortBy=hot&language=1&genre=Romance"
        if page_num > 0:
            url += f"&page={page_num + 1}"

        await rate_limiter.wait()

        try:
            await page.goto(url, timeout=PAGE_LOAD_TIMEOUT_MS, wait_until="domcontentloaded")
            await asyncio.sleep(5)  # Extra wait for JS rendering

            # Try to wait for actual content
            try:
                await page.wait_for_selector(
                    "a.story-card, a[href*='/story/'], div[class*='story-card'], li[class*='story-item']",
                    timeout=15000,
                )
            except PlaywrightTimeout:
                log.debug(f"[Discover] Selector wait timed out on page {page_num+1} — continuing anyway")

            html = await page.content()
            stories = extract_story_cards(html, query)

            if not stories:
                log.info(f"[Discover] No results on page {page_num+1} for '{query}' — stopping")
                break

            new_count = 0
            for story in stories:
                if dedup.is_seen(story["story_url"]):
                    continue
                dedup.mark_seen(story["story_url"])
                collected.append(story)
                new_count += 1

            log.info(f"[Discover] Query '{query}' page {page_num+1}: +{new_count} new ({len(collected)} total)")

            if new_count == 0:
                log.info(f"[Discover] All results on page {page_num+1} already seen — stopping query")
                break

            page_num += 1

        except PlaywrightTimeout as e:
            log.warning(f"[Discover] Timeout on page {page_num+1} for '{query}': {e}")
            break
        except Exception as e:
            log.error(f"[Discover] Unexpected error on '{query}' page {page_num+1}: {e}")
            break

    log.info(f"[Discover] Query '{query}' complete: {len(collected)} unique stories")
    return collected


# ─── Main Discovery Runner ────────────────────────────────

async def run_discovery():
    from config import SEARCH_QUERIES

    # Resume support — load previously discovered stories
    existing = load_json(DISCOVERED_STORIES_FILE)
    dedup = DeduplicationTracker(DATA_DIR / "dedup_discover.json")
    for s in existing:
        dedup.mark_seen(s["story_url"])

    progress = ProgressTracker()
    completed_queries = set(progress.get("completed_queries", []))

    log.info(f"[Discover] Starting. Already have {len(existing)} stories, {len(completed_queries)} queries done.")

    all_stories = list(existing)

    async with async_playwright() as pw:
        browser, context = await create_browser(pw)
        page = await context.new_page()

        try:
            for query in SEARCH_QUERIES:
                if len(all_stories) >= TARGET_STORY_COUNT:
                    log.info(f"[Discover] Target of {TARGET_STORY_COUNT} reached — stopping.")
                    break

                if query in completed_queries:
                    log.info(f"[Discover] Skipping already-completed query: '{query}'")
                    continue

                stories = await search_query(page, query, dedup)
                all_stories.extend(stories)
                dedup.flush()

                # Checkpoint save after each query
                save_json(all_stories, DISCOVERED_STORIES_FILE)

                completed_queries.add(query)
                progress.set("completed_queries", list(completed_queries))
                progress.set("total_discovered", len(all_stories))

                log.info(f"[Discover] Total so far: {len(all_stories)} stories")

        finally:
            await context.close()
            await browser.close()

    save_json(all_stories, DISCOVERED_STORIES_FILE)
    log.info(f"[Discover] ✅ Complete. {len(all_stories)} stories saved to {DISCOVERED_STORIES_FILE.name}")
    return all_stories


# ─── Entry Point ─────────────────────────────────────────

if __name__ == "__main__":
    asyncio.run(run_discovery())
