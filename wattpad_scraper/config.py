"""
REDDoor Wattpad Intelligence Scraper — config.py
All configuration in one place. Override via environment variables.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

# ─── Paths ────────────────────────────────────────────────
BASE_DIR = Path(__file__).parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)

DISCOVERED_STORIES_FILE = DATA_DIR / "discovered_stories.json"
FILTERED_STORIES_FILE   = DATA_DIR / "filtered_stories.json"
STORY_EXCERPTS_FILE     = DATA_DIR / "story_excerpts.json"
SCORED_LIBRARY_FILE     = DATA_DIR / "scored_library.json"
PROGRESS_FILE           = DATA_DIR / "progress.json"
LOG_FILE                = DATA_DIR / "scraper.log"

# ─── AI Provider ──────────────────────────────────────────
AI_PROVIDER = os.getenv("AI_PROVIDER", "openrouter")   # "openai" | "openrouter"
OPENAI_API_KEY       = os.getenv("OPENAI_API_KEY", "")
OPENROUTER_API_KEY   = os.getenv("OPENROUTER_API_KEY", "")
OPENAI_MODEL         = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OPENROUTER_MODEL     = os.getenv("OPENROUTER_MODEL", "openai/gpt-4o-mini")

# ─── Database ─────────────────────────────────────────────
DATABASE_URL    = os.getenv("DATABASE_URL", "")
SUPABASE_URL    = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY    = os.getenv("SUPABASE_KEY", "")

# ─── Scraping Behaviour ───────────────────────────────────
HEADLESS_MODE       = os.getenv("HEADLESS", "true").lower() == "true"
DEBUG_MODE          = os.getenv("DEBUG", "false").lower() == "true"
USE_PROXY           = os.getenv("USE_PROXY", "false").lower() == "true"
PROXY_URL           = os.getenv("PROXY_URL", "")          # e.g. "http://user:pass@host:port"

# Request pacing — be respectful, avoid bans
PAGE_LOAD_TIMEOUT_MS    = int(os.getenv("PAGE_TIMEOUT_MS", "60000"))
MIN_DELAY_SECONDS       = float(os.getenv("MIN_DELAY", "2.0"))
MAX_DELAY_SECONDS       = float(os.getenv("MAX_DELAY", "5.0"))
MAX_RETRIES             = int(os.getenv("MAX_RETRIES", "4"))
RETRY_BACKOFF_SECONDS   = float(os.getenv("RETRY_BACKOFF", "8.0"))

# ─── Discovery Settings ───────────────────────────────────
TARGET_STORY_COUNT      = int(os.getenv("TARGET_STORIES", "2000"))
MAX_STORIES_PER_QUERY   = int(os.getenv("MAX_PER_QUERY", "200"))
MAX_PAGES_PER_QUERY     = int(os.getenv("MAX_PAGES", "40"))

SEARCH_QUERIES = [
    "secret admirer romance",
    "slow burn romance",
    "forbidden romance",
    "romantic tension",
    "emotional seduction",
    "second chance romance",
    "obsession romance",
    "masked stranger romance",
    "stranger at the bar romance",
    "office romance tension",
    "reintroduction romance",
    "unrequited love slow burn",
    "enemies to lovers slow burn",
    "arranged marriage romance tension",
    "one night stand second chance",
    "bodyguard romance tension",
    "CEO romance slow burn",
    "dark romance emotional intensity",
    "soulmate romance anticipation",
    "childhood friends lovers tension",
    "fake dating tension",
    "grumpy x sunshine romance",
    "enemies with benefits slow burn",
    "forced proximity romance",
    "stolen glances romance",
    "lingering touches tension",
    "accidental touch romance",
    "slow burn pining",
    "mutual pining romance",
    "yearning romance",
    "secret crush tension",
    "brother's best friend romance",
    "best friend's brother romance",
    "rivals to lovers tension",
    "academic rivals romance",
    "workplace rivals slow burn",
    "forbidden attraction",
    "only one bed trope",
    "caught in the rain romance",
    "nurse back to health tension",
    "protective hero romance",
    "possessive hero tension",
    "jealousy romance",
    "slow dance tension",
    "first kiss anticipation",
    "almost kiss tension",
    "whispered secrets romance",
    "late night conversations tension",
    "hidden identity romance",
    "masked ball romance",
    "secret meeting tension",
    "forbidden meeting romance",
    "star crossed lovers tension",
    "soulmate bond romance",
    "destined to be together",
    "reincarnation romance",
    "time travel romance tension",
    "historical romance slow burn",
    "regency romance tension",
    "victorian romance longing",
    "highland romance tension",
    "pirate romance slow burn",
    "royalty x commoner romance",
    "prince x bodyguard tension",
    "princess x knight romance",
    "forbidden royalty romance",
    "arranged marriage pining",
    "marriage of convenience tension",
    "fake marriage slow burn",
    "runaway bride romance",
    "small town romance tension",
    "city girl small town boy",
    "billionaire romance longing",
    "mafia romance tension",
    "mafia princess x bodyguard",
    "enemies to lovers mafia",
    "dark obsession romance",
    "stalker romance tension",
    "secret observer romance",
    "love letters mystery",
    "anonymous notes romance",
    "online romance tension",
    "long distance longing",
    "reunited after years",
    "childhood sweetheart reunion",
    "first love second chance",
    "summer romance longing",
    "holiday romance tension",
    "snowed in romance",
    "cabin in the woods tension",
    "island romance slow burn",
    "travel romance tension",
    "accidental marriage romance",
    "forced marriage tension",
    "contract romance slow burn",
    "sugar daddy romance tension",
    "age gap romance longing",
    "taboo romance tension",
    "forbidden fruit romance",
    "secret affair tension",
    "clandestine meeting romance",
    "hidden love tension",
    "unspoken feelings romance",
    "slow burn realization",
    "denial of feelings tension",
    "fighting attraction romance",
    "irresistible tension",
    "magnetic pull romance",
    "electric chemistry tension",
    "seductive whispers romance",
    "teasing romance tension",
    "playful banter slow burn",
    "witty banter tension",
    "sarcastic lovers romance",
    "enemies with chemistry",
    "hate to love you tension",
    "love to hate you romance",
]

# ─── Quality Filter Thresholds ───────────────────────────
MIN_READS           = int(os.getenv("MIN_READS", "25000"))
MIN_VOTES           = int(os.getenv("MIN_VOTES", "500"))
MIN_WORD_COUNT_EST  = int(os.getenv("MIN_WORDS", "10000"))
TOP_N_STORIES       = int(os.getenv("TOP_STORIES", "2000"))

# ─── Content Extraction ───────────────────────────────────
MAX_CHAPTERS_PER_STORY      = int(os.getenv("MAX_CHAPTERS", "5"))
MAX_CHARS_PER_CHAPTER       = int(os.getenv("MAX_CHARS", "8000"))
HIGH_VALUE_CHAPTER_POSITIONS = [0, 1, 2]   # First 3 chapters always extracted
SCENE_TYPE_KEYWORDS = {
    "opening_hook":       ["first time", "noticed", "never thought", "the moment"],
    "tension_build":      ["couldn't help", "heart raced", "something shifted", "silence between"],
    "secret_admirer":     ["secret", "anonymous", "note", "without knowing", "from afar"],
    "reveal_scene":       ["finally", "all along", "realized", "it was you"],
    "slow_burn_peak":     ["almost", "nearly", "held back", "edge of"],
    "romantic_dialogue":  ["said nothing", "whispered", "eyes met", "you and I"],
    "retellable_moment":  ["never forget", "that night", "one moment", "remember this"],
}

# ─── AI Scoring ───────────────────────────────────────────
SCORING_BATCH_SIZE      = int(os.getenv("SCORE_BATCH", "5"))
MIN_TOTAL_SCORE_KEEP    = float(os.getenv("MIN_SCORE", "5.5"))   # 0–10 weighted total
SCORE_WEIGHTS = {
    "anticipation_score":       0.25,
    "emotional_depth":          0.25,
    "retellable_moment_score":  0.20,
    "seduction_score":          0.15,
    "dialogue_quality":         0.10,
    "generic_score":            0.05,   # INVERTED — lower generic = better
}

# ─── Storage ──────────────────────────────────────────────
DB_TABLE_STORIES    = "reddoor_stories"
DB_TABLE_CHAPTERS   = "reddoor_chapters"
DB_TABLE_SCORES     = "reddoor_scores"

# ─── User Agent Pool ─────────────────────────────────────
USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
]

WATTPAD_BASE_URL    = "https://www.wattpad.com"
WATTPAD_SEARCH_URL  = "https://www.wattpad.com/search/{query}?sortBy=hot&language=1&genre=Romance"

# ─── Validation Mode Overrides ────────────────────────────
VALIDATION_MODE = os.getenv("VALIDATION_MODE", "false").lower() == "true"
if VALIDATION_MODE:
    DATA_DIR = BASE_DIR / "data" / "validation"
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    DISCOVERED_STORIES_FILE = DATA_DIR / "discovered_stories.json"
    FILTERED_STORIES_FILE   = DATA_DIR / "filtered_stories.json"
    STORY_EXCERPTS_FILE     = DATA_DIR / "story_excerpts.json"
    SCORED_LIBRARY_FILE     = DATA_DIR / "scored_library.json"
    PROGRESS_FILE           = DATA_DIR / "progress.json"
    LOG_FILE                = DATA_DIR / "scraper.log"
    
    TARGET_STORY_COUNT      = 30
    MAX_STORIES_PER_QUERY   = 5
    MAX_PAGES_PER_QUERY     = 2
    TOP_N_STORIES           = 20
