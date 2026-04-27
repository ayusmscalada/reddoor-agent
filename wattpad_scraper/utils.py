"""
REDDoor Wattpad Intelligence Scraper — utils.py
Shared utilities: logging, retry, rate limiting, deduplication, text normalization, progress.
"""

import asyncio
import functools
import hashlib
import json
import logging
import random
import re
import time
import unicodedata
from pathlib import Path
from typing import Any, Callable, Optional, Set

from config import (
    DATA_DIR, LOG_FILE, MAX_RETRIES, MIN_DELAY_SECONDS,
    MAX_DELAY_SECONDS, RETRY_BACKOFF_SECONDS, PROGRESS_FILE, DEBUG_MODE,
)

# ─── Logger Setup ─────────────────────────────────────────

def setup_logger(name: str = "reddoor_scraper") -> logging.Logger:
    logger = logging.getLogger(name)
    if logger.handlers:
        return logger  # Already configured

    logger.setLevel(logging.DEBUG if DEBUG_MODE else logging.INFO)
    fmt = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(name)s — %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    )

    # Console handler
    ch = logging.StreamHandler()
    ch.setLevel(logging.DEBUG if DEBUG_MODE else logging.INFO)
    ch.setFormatter(fmt)
    logger.addHandler(ch)

    # File handler — always debug level in file
    fh = logging.FileHandler(LOG_FILE, encoding="utf-8")
    fh.setLevel(logging.DEBUG)
    fh.setFormatter(fmt)
    logger.addHandler(fh)

    return logger

log = setup_logger()

# ─── Rate Limiter ─────────────────────────────────────────

class RateLimiter:
    """Token bucket rate limiter with jitter to avoid detection patterns."""

    def __init__(
        self,
        min_delay: float = MIN_DELAY_SECONDS,
        max_delay: float = MAX_DELAY_SECONDS,
    ):
        self.min_delay = min_delay
        self.max_delay = max_delay
        self._last_call = 0.0

    async def wait(self):
        elapsed = time.monotonic() - self._last_call
        delay = random.uniform(self.min_delay, self.max_delay)
        if elapsed < delay:
            await asyncio.sleep(delay - elapsed)
        self._last_call = time.monotonic()

    def wait_sync(self):
        elapsed = time.monotonic() - self._last_call
        delay = random.uniform(self.min_delay, self.max_delay)
        if elapsed < delay:
            time.sleep(delay - elapsed)
        self._last_call = time.monotonic()


# Shared global rate limiter
rate_limiter = RateLimiter()

# ─── Retry Decorator ──────────────────────────────────────

def async_retry(
    max_retries: int = MAX_RETRIES,
    backoff: float = RETRY_BACKOFF_SECONDS,
    exceptions: tuple = (Exception,),
):
    """Decorator: retry async function with exponential backoff + jitter."""
    def decorator(fn: Callable):
        @functools.wraps(fn)
        async def wrapper(*args, **kwargs):
            for attempt in range(1, max_retries + 1):
                try:
                    return await fn(*args, **kwargs)
                except exceptions as e:
                    if attempt == max_retries:
                        log.error(f"[Retry] Exhausted {max_retries} attempts for {fn.__name__}: {e}")
                        raise
                    wait = backoff * (2 ** (attempt - 1)) + random.uniform(0, 2)
                    log.warning(f"[Retry] Attempt {attempt}/{max_retries} failed ({e}). Retrying in {wait:.1f}s…")
                    await asyncio.sleep(wait)
        return wrapper
    return decorator


def sync_retry(
    max_retries: int = MAX_RETRIES,
    backoff: float = RETRY_BACKOFF_SECONDS,
    exceptions: tuple = (Exception,),
):
    """Synchronous version of retry decorator."""
    def decorator(fn: Callable):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            for attempt in range(1, max_retries + 1):
                try:
                    return fn(*args, **kwargs)
                except exceptions as e:
                    if attempt == max_retries:
                        log.error(f"[Retry] Exhausted {max_retries} attempts for {fn.__name__}: {e}")
                        raise
                    wait = backoff * (2 ** (attempt - 1)) + random.uniform(0, 2)
                    log.warning(f"[Retry] Attempt {attempt}/{max_retries} failed ({e}). Retrying in {wait:.1f}s…")
                    time.sleep(wait)
        return wrapper
    return decorator

# ─── Deduplication ────────────────────────────────────────

class DeduplicationTracker:
    """Fast in-memory + disk-backed deduplication using URL hashes."""

    def __init__(self, persist_path: Optional[Path] = None):
        self._seen: Set[str] = set()
        self._path = persist_path

        if persist_path and persist_path.exists():
            try:
                data = json.loads(persist_path.read_text(encoding="utf-8"))
                self._seen = set(data.get("seen_hashes", []))
                log.info(f"[Dedup] Loaded {len(self._seen)} known hashes from {persist_path.name}")
            except Exception as e:
                log.warning(f"[Dedup] Could not load persisted hashes: {e}")

    def _hash(self, value: str) -> str:
        return hashlib.sha256(value.strip().lower().encode()).hexdigest()[:16]

    def is_seen(self, value: str) -> bool:
        return self._hash(value) in self._seen

    def mark_seen(self, value: str):
        self._seen.add(self._hash(value))

    def flush(self):
        if self._path:
            self._path.write_text(
                json.dumps({"seen_hashes": list(self._seen)}, indent=2),
                encoding="utf-8"
            )
            log.debug(f"[Dedup] Flushed {len(self._seen)} hashes to disk.")

    def __len__(self):
        return len(self._seen)

# ─── Progress Tracker ─────────────────────────────────────

class ProgressTracker:
    """Resume-safe progress tracking. Persists state to disk after each update."""

    def __init__(self, path: Path = PROGRESS_FILE):
        self._path = path
        self._state: dict = {}
        if path.exists():
            try:
                self._state = json.loads(path.read_text(encoding="utf-8"))
                log.info(f"[Progress] Resumed from existing progress file.")
            except Exception:
                self._state = {}

    def get(self, key: str, default: Any = None) -> Any:
        return self._state.get(key, default)

    def set(self, key: str, value: Any):
        self._state[key] = value
        self._flush()

    def increment(self, key: str, by: int = 1) -> int:
        self._state[key] = self._state.get(key, 0) + by
        self._flush()
        return self._state[key]

    def _flush(self):
        self._path.write_text(
            json.dumps(self._state, indent=2, default=str),
            encoding="utf-8"
        )

    def __repr__(self):
        return f"ProgressTracker({self._state})"

# ─── Text Normalization ───────────────────────────────────

def normalize_text(text: str) -> str:
    """
    Clean and normalize raw scraped text.
    - Normalize unicode
    - Remove excessive whitespace
    - Strip ads/Wattpad injections
    - Preserve intentional line breaks for dialogue
    """
    if not text:
        return ""

    # Unicode normalization
    text = unicodedata.normalize("NFKC", text)

    # Remove common Wattpad ad / injection patterns
    ad_patterns = [
        r"You are reading the story above.*?$",
        r"Vote and comment.*?$",
        r"This story has not been edited.*?$",
        r"Follow the author.*?$",
        r"\[Wattpad Ad\].*?$",
        r"━+",  # Dividers
        r"~+",
        r"\*\*\*",
        r"---+",
        r"A/N:.*?(\n|$)",       # Author's notes
        r"AN:.*?(\n|$)",
        r"Author'?s? Note:.*?(\n|$)",
    ]
    for pattern in ad_patterns:
        text = re.sub(pattern, "", text, flags=re.IGNORECASE | re.MULTILINE)

    # Collapse excessive blank lines (keep max 2 consecutive)
    text = re.sub(r"\n{3,}", "\n\n", text)

    # Remove leading/trailing whitespace per line
    lines = [line.strip() for line in text.splitlines()]
    text = "\n".join(lines)

    # Final strip
    return text.strip()


def truncate_text(text: str, max_chars: int) -> str:
    """Truncate to max_chars at a sentence boundary where possible."""
    if len(text) <= max_chars:
        return text
    truncated = text[:max_chars]
    # Try to end at a sentence boundary
    last_period = max(truncated.rfind(". "), truncated.rfind(".\n"))
    if last_period > max_chars * 0.8:  # Only use boundary if reasonably close to end
        return truncated[:last_period + 1].strip()
    return truncated.strip() + "…"


def parse_count(raw: str) -> int:
    """Parse '2.3M', '145K', '12,345' into integer."""
    if not raw:
        return 0
    raw = raw.strip().lower().replace(",", "")
    try:
        if "m" in raw:
            return int(float(raw.replace("m", "")) * 1_000_000)
        elif "k" in raw:
            return int(float(raw.replace("k", "")) * 1_000)
        else:
            return int(float(raw))
    except (ValueError, TypeError):
        return 0

# ─── JSON I/O Helpers ─────────────────────────────────────

def load_json(path: Path) -> Any:
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        log.error(f"[IO] Failed to load {path}: {e}")
        return []


def save_json(data: Any, path: Path, indent: int = 2):
    try:
        path.write_text(json.dumps(data, indent=indent, ensure_ascii=False, default=str), encoding="utf-8")
        log.debug(f"[IO] Saved {len(data) if isinstance(data, list) else 1} records to {path.name}")
    except Exception as e:
        log.error(f"[IO] Failed to save to {path}: {e}")


def append_json_records(records: list, path: Path):
    """Append records to an existing JSON array file (safe incremental writes)."""
    existing = load_json(path)
    if not isinstance(existing, list):
        existing = []
    existing.extend(records)
    save_json(existing, path)

# ─── Random User Agent ───────────────────────────────────

def random_user_agent() -> str:
    from config import USER_AGENTS
    return random.choice(USER_AGENTS)


# ─── Estimate word count from text ───────────────────────

def estimate_word_count(text: str) -> int:
    return len(text.split())


# ─── Scene type classifier (deterministic keyword match) ─

def classify_scene_type(text: str, title: str = "") -> str:
    """Quick deterministic classification before sending to AI."""
    from config import SCENE_TYPE_KEYWORDS
    text_lower = (text + " " + title).lower()
    scores: dict[str, int] = {}
    for scene_type, keywords in SCENE_TYPE_KEYWORDS.items():
        scores[scene_type] = sum(1 for kw in keywords if kw in text_lower)
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "general_romantic"
