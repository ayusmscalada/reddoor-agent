"""
REDDoor Wattpad Intelligence Scraper — filter_stories.py
Phase 2: Quality filtering — reject low-value stories before expensive scraping.

Uses a scoring heuristic. No AI calls — fast, deterministic.
"""

import re
from typing import Optional

from config import (
    DISCOVERED_STORIES_FILE, FILTERED_STORIES_FILE,
    MIN_READS, MIN_VOTES, MIN_WORD_COUNT_EST, TOP_N_STORIES,
)
from utils import log, load_json, save_json, parse_count

# ─── Reject Pattern Lists ─────────────────────────────────

# Stories with these in title are likely low-quality erotica spam
TITLE_REJECT_PATTERNS = [
    r"\bsmut\b", r"\bslut\b", r"\bwh[o0]re\b", r"\bh[o0]rny\b",
    r"\bxxx\b", r"\bporn\b", r"\berotic\b.*\bstori",
    r"\bsex\b.*\bstr[ao]ng[e3]r\b", r"\bcasual sex\b", r"\bone night\b.*\bstand\b.*\bonly\b",
]

# Poor description signals
DESCRIPTION_REJECT_PATTERNS = [
    r"no plot", r"just smut", r"pure smut", r"only sex", r"no story",
    r"\bfanfic(tion)?\b.*\bone direction\b",
    r"\bfanfic(tion)?\b.*\bbieber\b",
    r"this is my first (story|book|attempt)",
    r"english is not my (first|native) language",  # Not a quality rejection alone, but combined
    r"all rights reserved.*do not copy",
    r"completed in \d+ days",
]

# Tags that strongly suggest quality romance
QUALITY_GENRE_TAGS = {
    "slow burn", "slow-burn", "slowburn",
    "secret admirer", "forbidden love", "forbidden romance",
    "enemies to lovers", "second chance", "emotional", "tension",
    "romance", "romantic", "obsession", "dark romance",
    "office romance", "unrequited", "arranged marriage",
    "billionaire romance", "forced proximity",
}

# Tags that strongly suggest low-quality
REJECT_GENRE_TAGS = {
    "one direction", "justin bieber", "harry styles imagines",
    "pure smut", "just smut", "no plot", "fluff only",
    "one shot collection", "imagines",
}

# ─── Quality Scorer ───────────────────────────────────────

def compute_quality_score(story: dict) -> tuple[float, list[str]]:
    """
    Returns (quality_score: float 0-100, reject_reasons: list[str]).
    reject_reasons is non-empty if story should be hard-rejected.
    """
    score = 0.0
    reject_reasons = []

    title = (story.get("title") or "").lower()
    description = (story.get("description") or "").lower()
    tags = [t.lower() for t in (story.get("tags") or [])]
    tags_str = " ".join(tags)

    reads = story.get("reads", 0)
    if not isinstance(reads, int):
        reads = parse_count(str(reads))

    votes = story.get("votes", 0)
    if not isinstance(votes, int):
        votes = parse_count(str(votes))

    status = (story.get("status") or "").lower()

    # ── Hard Rejection Checks ─────────────────────────────

    # 1. Title contains low-quality patterns
    for pattern in TITLE_REJECT_PATTERNS:
        if re.search(pattern, title, re.IGNORECASE):
            reject_reasons.append(f"title_pattern: {pattern}")
            break

    # 2. Description contains explicit low-quality signals
    for pattern in DESCRIPTION_REJECT_PATTERNS:
        if re.search(pattern, description, re.IGNORECASE):
            # Only hard reject if multiple flags hit
            reject_reasons.append(f"desc_pattern: {pattern}")
            break

    # 3. Fanfiction with celebrity names → low value for REDDoor
    celeb_patterns = ["one direction", "harry styles", "niall horan", "bts", "blackpink"]
    for celeb in celeb_patterns:
        if celeb in tags_str or celeb in description:
            reject_reasons.append(f"celebrity_fanfiction: {celeb}")
            break

    # 4. Reject tags
    for reject_tag in REJECT_GENRE_TAGS:
        if reject_tag in tags_str:
            reject_reasons.append(f"reject_tag: {reject_tag}")
            break

    # 5. Too few reads / votes
    if reads > 0 and reads < MIN_READS:
        reject_reasons.append(f"low_reads: {reads} < {MIN_READS}")
    if votes > 0 and votes < MIN_VOTES:
        reject_reasons.append(f"low_votes: {votes} < {MIN_VOTES}")

    # 6. Empty or very short description (likely a junk entry)
    if len(description) < 50:
        reject_reasons.append("description_too_short")

    if reject_reasons:
        return 0.0, reject_reasons

    # ── Positive Scoring (max 100 pts) ────────────────────

    # Reads score (max 30pts)
    if reads >= 5_000_000:
        score += 30
    elif reads >= 1_000_000:
        score += 25
    elif reads >= 500_000:
        score += 20
    elif reads >= 100_000:
        score += 14
    elif reads >= 50_000:
        score += 8
    else:
        score += 3

    # Votes score (max 20pts)
    if votes >= 100_000:
        score += 20
    elif votes >= 50_000:
        score += 16
    elif votes >= 10_000:
        score += 12
    elif votes >= 5_000:
        score += 8
    elif votes >= 1_000:
        score += 4
    else:
        score += 1

    # Status (max 10pts)
    if status == "completed":
        score += 10
    elif status == "ongoing":
        score += 5

    # Description quality (max 20pts)
    desc_len = len(description)
    if desc_len >= 400:
        score += 20
    elif desc_len >= 200:
        score += 15
    elif desc_len >= 100:
        score += 8
    else:
        score += 2

    # Description emotional vocabulary (max 10pts)
    emotional_words = [
        "tension", "desire", "forbidden", "secret", "yearning", "ache",
        "magnetic", "pull", "breathless", "unspoken", "dangerous",
        "unexpected", "slow burn", "stolen", "glance", "silence",
    ]
    em_count = sum(1 for w in emotional_words if w in description)
    score += min(10, em_count * 2)

    # Tag relevance (max 10pts)
    quality_tag_hits = sum(1 for qt in QUALITY_GENRE_TAGS if qt in tags_str)
    score += min(10, quality_tag_hits * 3)

    return round(score, 2), []


# ─── Main Filter Runner ───────────────────────────────────

def run_filter():
    log.info("[Filter] Loading discovered stories…")
    stories = load_json(DISCOVERED_STORIES_FILE)

    if not stories:
        log.error("[Filter] No discovered stories found. Run discover.py first.")
        return []

    log.info(f"[Filter] Evaluating {len(stories)} candidates…")

    scored = []
    hard_rejected = 0
    soft_rejected = 0

    for story in stories:
        quality_score, reject_reasons = compute_quality_score(story)

        if reject_reasons:
            hard_rejected += 1
            log.debug(f"[Filter] REJECT '{story.get('title', '?')}': {reject_reasons}")
            continue

        story["quality_score"] = quality_score
        scored.append(story)

    log.info(f"[Filter] Hard rejected: {hard_rejected} | Passed: {len(scored)}")

    # Sort by quality score descending
    scored.sort(key=lambda s: s.get("quality_score", 0), reverse=True)

    # Take top N
    final = scored[:TOP_N_STORIES]
    soft_rejected = len(scored) - len(final)

    log.info(f"[Filter] Soft rejected (below top {TOP_N_STORIES}): {soft_rejected}")
    log.info(f"[Filter] Final selection: {len(final)} stories")

    if final:
        log.info(f"[Filter] Score range: {final[-1]['quality_score']} – {final[0]['quality_score']}")

    save_json(final, FILTERED_STORIES_FILE)
    log.info(f"[Filter] ✅ Complete. {len(final)} stories saved to {FILTERED_STORIES_FILE.name}")
    return final


# ─── Entry Point ─────────────────────────────────────────

if __name__ == "__main__":
    run_filter()
