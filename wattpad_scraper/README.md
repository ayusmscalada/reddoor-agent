# REDDoor Romantic Tension Intelligence Engine
## Wattpad Content Intelligence Scraper — v1.0

> This is not a generic scraper.
>
> This is a **romantic tension intelligence system** that collects, filters, scores, and structures high-quality emotional writing from Wattpad to power the REDDoor AI experience engine.

---

## What This Does

This system runs a 5-phase pipeline to build a **retrieval-ready emotional writing library**:

```
Phase 1 → discover.py       Finds 2000+ story candidates across 20 targeted search queries
Phase 2 → filter_stories.py Rejects junk, scores quality, keeps top 500
Phase 3 → scrape_story.py   Extracts high-value excerpts (opening hooks, tension peaks, reveal scenes)
Phase 4 → score_content.py  AI scores each excerpt across 6 emotional dimensions
Phase 5 → store_data.py     Stores to PostgreSQL / Supabase / JSON retrieval library
```

**Target output**: 1,000–2,000 high-quality romantic tension excerpts, scored and retrieval-indexed.

---

## What It Optimizes For

```
✅ Anticipation patterns         → scenes where something is clearly coming
✅ Slow-burn tension structure   → implication, delay, restraint
✅ Secret admirer dynamics       → one-sided awareness, hidden desire
✅ Retellable emotional moments  → scenes people describe to others
✅ Desire-building dialogue      → subtext-heavy, what's NOT said
✅ Emotional seduction pacing    → the space between words
✅ Reintroduction dynamics       → second-chance, identity-reveal tension

❌ Explicit graphic content      → scored against, not collected
❌ Low-quality erotica spam      → hard-rejected in Phase 2
❌ Celebrity fanfiction          → filtered out
❌ Engagement-farmed junk        → filtered by reads + votes threshold
```

---

## Setup

### 1. Python Environment

```bash
cd wattpad_scraper
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
playwright install chromium
```

### 2. Environment Variables

```bash
cp .env.example .env
```

Open `.env` and fill in:

```env
# Required: at least one AI provider
AI_PROVIDER=openrouter
OPENROUTER_API_KEY=sk-or-v1-your-key-here

# Optional: database (skip for JSON-only output)
DATABASE_URL=postgresql://user:pass@localhost:5432/reddoor
# OR
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-key
```

### 3. (Optional) Database Setup

**PostgreSQL:**
```bash
# Print the schema
python store_data.py --print-schema

# Apply to your DB
python store_data.py --print-schema | psql $DATABASE_URL
```

**Supabase:**
Run the schema output in the Supabase SQL editor. The schema creates:
- `reddoor_stories` — story metadata
- `reddoor_chapters` — extracted excerpts
- `reddoor_scores` — AI emotional scores
- `reddoor_library` — composite retrieval view

---

## Running the Pipeline

### Recommended Workflow (full run)

```bash
# Phase 1: Discovery (30–90 min depending on rate limits)
python discover.py

# Phase 2: Filter (fast, < 1 min)
python filter_stories.py

# Phase 3: Content scraping (1–4 hours)
python scrape_story.py

# Phase 4: AI scoring (1–3 hours, depends on model + batch size)
python score_content.py

# Phase 5: Storage
python store_data.py
```

### Quick Test Run (5 stories only)

To test the pipeline without a full run, temporarily set in `.env`:
```env
TARGET_STORIES=50
TOP_STORIES=10
MAX_CHAPTERS=2
SCORE_BATCH=2
MIN_READS=1000
MIN_VOTES=100
```

---

## Output Files

All outputs are written to the `data/` folder:

| File | Phase | Description |
|---|---|---|
| `discovered_stories.json` | 1 | Raw discovery: 1000–2000 story candidates |
| `filtered_stories.json` | 2 | Quality-filtered: top 500 by heuristic score |
| `story_excerpts.json` | 3 | Extracted chapter excerpts with scene classification |
| `scored_library.json` | 4 | AI-scored excerpts — full score objects |
| `retrieval_library.json` | 5 | Retrieval-indexed JSON grouped by tension_type + archetype |
| `scraper.log` | all | Full debug log |
| `progress.json` | all | Resume state — delete to restart from scratch |

---

## Scored Entry Format

Each entry in `scored_library.json`:

```json
{
  "story_title": "The Space Between Us",
  "chapter_title": "Chapter 3 — First Glance",
  "chapter_url": "https://www.wattpad.com/...",
  "chapter_text": "...",
  "chapter_position": 2,
  "estimated_scene_type": "tension_build",
  "story_reads": 2300000,
  "story_votes": 87000,
  "story_quality_score": 82.5,
  "scores": {
    "anticipation_score": 8,
    "seduction_score": 7,
    "emotional_depth": 9,
    "retellable_moment_score": 8,
    "dialogue_quality": 7,
    "generic_score": 3,
    "weighted_total": 7.8,
    "tension_type": "slow_burn",
    "story_archetype": "forbidden_chemistry",
    "emotional_markers": ["the silence lasted too long", "she didn't look away"],
    "retellable_moment_candidates": ["the moment she finally said his name"],
    "scene_quality_summary": "Strong anticipation through restraint. Dialogue carries subtext. Not resolved — reader is pulled forward.",
    "few_shot_usable": true
  }
}
```

---

## Retrieval Library Structure

`retrieval_library.json` is organized for direct AI prompt injection:

```json
{
  "total_records": 1247,
  "few_shot_pool_size": 312,
  "by_tension_type": {
    "slow_burn": [ ... ],
    "secret_admirer": [ ... ],
    "forbidden": [ ... ]
  },
  "by_archetype": {
    "unrequited_secret": [ ... ],
    "forbidden_chemistry": [ ... ]
  },
  "few_shot_pool": [ ... ]
}
```

---

## Configuration Reference

| Variable | Default | Description |
|---|---|---|
| `AI_PROVIDER` | `openrouter` | `openrouter` or `openai` |
| `OPENROUTER_MODEL` | `openai/gpt-4o-mini` | Any OpenRouter model slug |
| `TARGET_STORIES` | `2000` | Discovery target count |
| `TOP_STORIES` | `500` | How many survive Phase 2 |
| `MAX_CHAPTERS` | `5` | Chapters extracted per story |
| `MAX_CHARS` | `8000` | Max characters per excerpt |
| `MIN_READS` | `50000` | Minimum reads to pass filter |
| `MIN_VOTES` | `1000` | Minimum votes to pass filter |
| `SCORE_BATCH` | `5` | Excerpts per AI scoring batch |
| `MIN_SCORE` | `5.5` | Minimum weighted score to keep (0–10) |
| `MIN_DELAY` | `2.0` | Min seconds between requests |
| `MAX_DELAY` | `5.0` | Max seconds between requests |
| `HEADLESS` | `true` | Run browser headlessly |
| `DEBUG` | `false` | Verbose logging |
| `USE_PROXY` | `false` | Enable proxy routing |
| `PROXY_URL` | — | Proxy server URL |

---

## Resume Support

Every phase supports **resume**. If a run is interrupted:
- Discovery resumes from completed queries
- Scraping skips already-processed stories
- Scoring skips already-scored excerpts

To restart a phase from scratch, delete the relevant output file and the corresponding dedup file in `data/`.

---

## Proxy Recommendations

For large runs (1000+ stories), use a residential proxy pool to avoid IP-level blocking:
- [Bright Data](https://brightdata.com) — residential proxies
- [Oxylabs](https://oxylabs.io) — residential/datacenter

Set in `.env`:
```env
USE_PROXY=true
PROXY_URL=http://user:pass@proxy-host:port
```

---

## AI Model Recommendations

| Use Case | Recommended Model |
|---|---|
| Development / testing | `openai/gpt-4o-mini` (OpenRouter) |
| Production quality | `openai/gpt-4o` |
| Cost-sensitive production | `google/gemini-flash-1.5` |
| Offline fallback | Not supported — scoring requires API |

> ⚠️ Free-tier models will hit rate limits quickly. Use a funded key.

---

## Troubleshooting

**"No stories found" in discovery:**
- Wattpad may have changed its page structure — set `DEBUG=true` and check `scraper.log`
- Set `HEADLESS=false` to watch the browser and see what's being loaded

**Timeout errors during scraping:**
- Increase `PAGE_TIMEOUT_MS=45000` in `.env`
- Add a proxy to avoid connection resets

**AI scoring returns JSON parse errors:**
- This is usually a model formatting issue — the prompts enforce `json_object` mode
- Switch to `openai/gpt-4o-mini` if using a less reliable model

**Database connection refused:**
- Verify `DATABASE_URL` is correct
- Ensure PostgreSQL is running and the user has CREATE TABLE permissions
- Skip DB entirely — `retrieval_library.json` is fully functional without it

---

## Architecture Notes

- **Playwright over Selenium**: required for Wattpad's JS-rendered content
- **BeautifulSoup**: post-render HTML parsing (faster than Playwright for extraction)
- **Async Playwright**: discovery and scraping run async for efficiency
- **Synchronous scoring**: deliberate — prevents API hammering, easier to debug
- **Token optimization**: excerpts are capped at 4000 chars before AI call
- **No full-book dumps**: only 2–5 high-value chapters per story are extracted
