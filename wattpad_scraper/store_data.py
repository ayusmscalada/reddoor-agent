"""
REDDoor Wattpad Intelligence Scraper — store_data.py
Phase 5: Storage — persist scored library to PostgreSQL/Supabase.

Handles schema creation, upserts, and retrieval-ready tagging.
"""

import json
import uuid
from typing import Optional

from config import (
    DATABASE_URL, SUPABASE_URL, SUPABASE_KEY,
    DB_TABLE_STORIES, DB_TABLE_CHAPTERS, DB_TABLE_SCORES,
    SCORED_LIBRARY_FILE,
)
from utils import log, load_json

# ─── Schema SQL ───────────────────────────────────────────

SCHEMA_SQL = """
-- REDDoor Romantic Tension Intelligence Library
-- PostgreSQL Schema — Compatible with Supabase

-- Enable pgvector extension for future vector search
-- CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS {stories_table} (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_url       TEXT UNIQUE NOT NULL,
    title           TEXT NOT NULL,
    author          TEXT,
    genre           TEXT DEFAULT 'Romance',
    tags            TEXT[],
    reads           BIGINT DEFAULT 0,
    votes           BIGINT DEFAULT 0,
    status          TEXT CHECK (status IN ('completed', 'ongoing', 'unknown')),
    quality_score   NUMERIC(5,2),
    source_query    TEXT,
    cover_image     TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS {chapters_table} (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id                UUID REFERENCES {stories_table}(id) ON DELETE CASCADE,
    chapter_url             TEXT UNIQUE NOT NULL,
    chapter_title           TEXT,
    chapter_position        INTEGER,
    chapter_text            TEXT NOT NULL,
    word_count              INTEGER,
    estimated_scene_type    TEXT,
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS {scores_table} (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter_id                  UUID REFERENCES {chapters_table}(id) ON DELETE CASCADE,
    anticipation_score          NUMERIC(4,2),
    seduction_score             NUMERIC(4,2),
    emotional_depth             NUMERIC(4,2),
    retellable_moment_score     NUMERIC(4,2),
    dialogue_quality            NUMERIC(4,2),
    generic_score               NUMERIC(4,2),
    weighted_total              NUMERIC(4,2),
    tension_type                TEXT,
    story_archetype             TEXT,
    emotional_markers           TEXT[],
    retellable_moment_candidates TEXT[],
    scene_quality_summary       TEXT,
    few_shot_usable             BOOLEAN DEFAULT FALSE,
    created_at                  TIMESTAMPTZ DEFAULT NOW()
);

-- Retrieval indexes
CREATE INDEX IF NOT EXISTS idx_scores_weighted_total
    ON {scores_table} (weighted_total DESC);
CREATE INDEX IF NOT EXISTS idx_scores_tension_type
    ON {scores_table} (tension_type);
CREATE INDEX IF NOT EXISTS idx_scores_archetype
    ON {scores_table} (story_archetype);
CREATE INDEX IF NOT EXISTS idx_scores_few_shot
    ON {scores_table} (few_shot_usable);
CREATE INDEX IF NOT EXISTS idx_chapters_scene_type
    ON {chapters_table} (estimated_scene_type);

-- Composite retrieval view: joins all tables for easy querying
CREATE OR REPLACE VIEW reddoor_library AS
    SELECT
        sc.id AS score_id,
        s.title AS story_title,
        s.author,
        s.tags,
        s.reads,
        s.votes,
        c.chapter_title,
        c.chapter_position,
        c.chapter_text,
        c.word_count,
        c.estimated_scene_type,
        sc.anticipation_score,
        sc.seduction_score,
        sc.emotional_depth,
        sc.retellable_moment_score,
        sc.dialogue_quality,
        sc.weighted_total,
        sc.tension_type,
        sc.story_archetype,
        sc.emotional_markers,
        sc.retellable_moment_candidates,
        sc.scene_quality_summary,
        sc.few_shot_usable
    FROM {scores_table} sc
    JOIN {chapters_table} c ON sc.chapter_id = c.id
    JOIN {stories_table} s ON c.story_id = s.id
    ORDER BY sc.weighted_total DESC;
""".format(
    stories_table=DB_TABLE_STORIES,
    chapters_table=DB_TABLE_CHAPTERS,
    scores_table=DB_TABLE_SCORES,
)


# ─── PostgreSQL Storage ───────────────────────────────────

class PostgreSQLStorage:
    """Direct PostgreSQL storage using psycopg2."""

    def __init__(self, database_url: str):
        try:
            import psycopg2
            import psycopg2.extras
            self.psycopg2 = psycopg2
            self.extras = psycopg2.extras
            self.conn = psycopg2.connect(database_url)
            self.conn.autocommit = False
            log.info("[Storage] Connected to PostgreSQL.")
        except ImportError:
            raise ImportError("psycopg2 not installed. Run: pip install psycopg2-binary")

    def initialize_schema(self):
        """Create tables if they don't exist."""
        with self.conn.cursor() as cur:
            cur.execute(SCHEMA_SQL)
        self.conn.commit()
        log.info("[Storage] Schema initialized.")

    def upsert_story(self, record: dict) -> str:
        """Insert or update a story. Returns story UUID."""
        with self.conn.cursor() as cur:
            cur.execute(
                f"""
                INSERT INTO {DB_TABLE_STORIES}
                    (story_url, title, author, genre, tags, reads, votes, status, quality_score, source_query, cover_image)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (story_url) DO UPDATE SET
                    reads         = EXCLUDED.reads,
                    votes         = EXCLUDED.votes,
                    quality_score = EXCLUDED.quality_score
                RETURNING id
                """,
                (
                    record["story_url"],
                    record["story_title"],
                    record.get("story_author", ""),
                    "Romance",
                    record.get("story_tags", []),
                    record.get("story_reads", 0),
                    record.get("story_votes", 0),
                    "unknown",
                    record.get("story_quality_score", 0),
                    record.get("source_query", ""),
                    "",
                ),
            )
            row = cur.fetchone()
            return str(row[0]) if row else ""

    def upsert_chapter(self, record: dict, story_id: str) -> str:
        """Insert or update a chapter. Returns chapter UUID."""
        with self.conn.cursor() as cur:
            cur.execute(
                f"""
                INSERT INTO {DB_TABLE_CHAPTERS}
                    (story_id, chapter_url, chapter_title, chapter_position, chapter_text, word_count, estimated_scene_type)
                VALUES (%s::uuid, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (chapter_url) DO UPDATE SET
                    chapter_text        = EXCLUDED.chapter_text,
                    estimated_scene_type = EXCLUDED.estimated_scene_type
                RETURNING id
                """,
                (
                    story_id,
                    record["chapter_url"],
                    record.get("chapter_title", ""),
                    record.get("chapter_position", 0),
                    record.get("chapter_text", ""),
                    record.get("word_count", 0),
                    record.get("estimated_scene_type", "general_romantic"),
                ),
            )
            row = cur.fetchone()
            return str(row[0]) if row else ""

    def upsert_scores(self, scores: dict, chapter_id: str):
        """Insert or update AI scores for a chapter."""
        with self.conn.cursor() as cur:
            cur.execute(
                f"""
                INSERT INTO {DB_TABLE_SCORES}
                    (chapter_id, anticipation_score, seduction_score, emotional_depth,
                     retellable_moment_score, dialogue_quality, generic_score, weighted_total,
                     tension_type, story_archetype, emotional_markers, retellable_moment_candidates,
                     scene_quality_summary, few_shot_usable)
                VALUES (%s::uuid, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT DO NOTHING
                """,
                (
                    chapter_id,
                    scores.get("anticipation_score", 0),
                    scores.get("seduction_score", 0),
                    scores.get("emotional_depth", 0),
                    scores.get("retellable_moment_score", 0),
                    scores.get("dialogue_quality", 0),
                    scores.get("generic_score", 0),
                    scores.get("weighted_total", 0),
                    scores.get("tension_type", ""),
                    scores.get("story_archetype", ""),
                    scores.get("emotional_markers", []),
                    scores.get("retellable_moment_candidates", []),
                    scores.get("scene_quality_summary", ""),
                    bool(scores.get("few_shot_usable", False)),
                ),
            )

    def store_all(self, records: list[dict]):
        """Store all scored records transactionally."""
        total = len(records)
        log.info(f"[Storage] Storing {total} records to PostgreSQL…")

        for i, record in enumerate(records, 1):
            try:
                story_id = self.upsert_story(record)
                chapter_id = self.upsert_chapter(record, story_id)
                self.upsert_scores(record.get("scores", {}), chapter_id)
                self.conn.commit()

                if i % 50 == 0:
                    log.info(f"[Storage] Progress: {i}/{total} records stored")

            except Exception as e:
                self.conn.rollback()
                log.error(f"[Storage] Error storing record {i} ('{record.get('story_title', '?')}'): {e}")

        log.info(f"[Storage] ✅ Complete. {total} records processed.")

    def close(self):
        self.conn.close()
        log.info("[Storage] PostgreSQL connection closed.")


# ─── Supabase Storage ─────────────────────────────────────

class SupabaseStorage:
    """Supabase REST API storage using the supabase-py client."""

    def __init__(self, url: str, key: str):
        try:
            from supabase import create_client
            self.supabase = create_client(url, key)
            log.info("[Storage] Connected to Supabase.")
        except ImportError:
            raise ImportError("supabase not installed. Run: pip install supabase")

    def store_all(self, records: list[dict]):
        """Upsert all records via Supabase client."""
        total = len(records)
        log.info(f"[Storage] Storing {total} records to Supabase…")

        for i, record in enumerate(records, 1):
            try:
                # Upsert story
                story_row = {
                    "story_url": record["story_url"],
                    "title": record.get("story_title", ""),
                    "author": record.get("story_author", ""),
                    "tags": record.get("story_tags", []),
                    "reads": record.get("story_reads", 0),
                    "votes": record.get("story_votes", 0),
                    "quality_score": record.get("story_quality_score", 0),
                }
                story_resp = self.supabase.table(DB_TABLE_STORIES).upsert(
                    story_row, on_conflict="story_url"
                ).execute()
                story_id = story_resp.data[0]["id"] if story_resp.data else None

                if not story_id:
                    continue

                # Upsert chapter
                chapter_row = {
                    "story_id": story_id,
                    "chapter_url": record["chapter_url"],
                    "chapter_title": record.get("chapter_title", ""),
                    "chapter_position": record.get("chapter_position", 0),
                    "chapter_text": record.get("chapter_text", ""),
                    "word_count": record.get("word_count", 0),
                    "estimated_scene_type": record.get("estimated_scene_type", "general_romantic"),
                }
                chapter_resp = self.supabase.table(DB_TABLE_CHAPTERS).upsert(
                    chapter_row, on_conflict="chapter_url"
                ).execute()
                chapter_id = chapter_resp.data[0]["id"] if chapter_resp.data else None

                if not chapter_id:
                    continue

                # Upsert scores
                scores = record.get("scores", {})
                score_row = {
                    "chapter_id": chapter_id,
                    "anticipation_score": scores.get("anticipation_score", 0),
                    "seduction_score": scores.get("seduction_score", 0),
                    "emotional_depth": scores.get("emotional_depth", 0),
                    "retellable_moment_score": scores.get("retellable_moment_score", 0),
                    "dialogue_quality": scores.get("dialogue_quality", 0),
                    "generic_score": scores.get("generic_score", 0),
                    "weighted_total": scores.get("weighted_total", 0),
                    "tension_type": scores.get("tension_type", ""),
                    "story_archetype": scores.get("story_archetype", ""),
                    "emotional_markers": scores.get("emotional_markers", []),
                    "retellable_moment_candidates": scores.get("retellable_moment_candidates", []),
                    "scene_quality_summary": scores.get("scene_quality_summary", ""),
                    "few_shot_usable": bool(scores.get("few_shot_usable", False)),
                }
                self.supabase.table(DB_TABLE_SCORES).insert(score_row).execute()

                if i % 50 == 0:
                    log.info(f"[Storage] Progress: {i}/{total}")

            except Exception as e:
                log.error(f"[Storage] Supabase error on record {i}: {e}")

        log.info(f"[Storage] ✅ Supabase storage complete.")


# ─── JSON Export (no DB fallback) ────────────────────────

def export_retrieval_json(records: list[dict], output_path) -> None:
    """
    Export a retrieval-ready JSON structure for use without a database.
    Groups entries by tension_type and story_archetype for easy AI prompt lookup.
    """
    from pathlib import Path
    output_path = Path(output_path)

    # Grouped by tension type
    by_tension: dict[str, list] = {}
    by_archetype: dict[str, list] = {}
    few_shot_pool: list = []

    for record in records:
        scores = record.get("scores", {})
        tension = scores.get("tension_type", "general_romantic")
        archetype = scores.get("story_archetype", "unknown")

        entry = {
            "story_title": record.get("story_title", ""),
            "chapter_title": record.get("chapter_title", ""),
            "chapter_text": record.get("chapter_text", ""),
            "estimated_scene_type": record.get("estimated_scene_type", ""),
            "weighted_total": scores.get("weighted_total", 0),
            "tension_type": tension,
            "story_archetype": archetype,
            "emotional_markers": scores.get("emotional_markers", []),
            "retellable_moment_candidates": scores.get("retellable_moment_candidates", []),
            "few_shot_usable": scores.get("few_shot_usable", False),
        }

        by_tension.setdefault(tension, []).append(entry)
        by_archetype.setdefault(archetype, []).append(entry)
        if scores.get("few_shot_usable"):
            few_shot_pool.append(entry)

    output = {
        "total_records": len(records),
        "few_shot_pool_size": len(few_shot_pool),
        "by_tension_type": by_tension,
        "by_archetype": by_archetype,
        "few_shot_pool": sorted(few_shot_pool, key=lambda x: x["weighted_total"], reverse=True),
    }

    output_path.write_text(
        json.dumps(output, indent=2, ensure_ascii=False),
        encoding="utf-8"
    )
    log.info(f"[Storage] Retrieval JSON exported: {output_path.name} ({len(records)} records, {len(few_shot_pool)} few-shot)")


# ─── Main Storage Runner ──────────────────────────────────

def run_storage():
    log.info("[Storage] Loading scored library…")
    records = load_json(SCORED_LIBRARY_FILE)

    if not records:
        log.error("[Storage] No scored records found. Run score_content.py first.")
        return

    log.info(f"[Storage] {len(records)} scored records to store.")

    # Always export retrieval JSON (no DB dependency)
    from config import DATA_DIR
    export_retrieval_json(records, DATA_DIR / "retrieval_library.json")

    # Database storage (optional)
    if DATABASE_URL:
        log.info("[Storage] DATABASE_URL detected — storing to PostgreSQL…")
        db = PostgreSQLStorage(DATABASE_URL)
        db.initialize_schema()
        db.store_all(records)
        db.close()

    elif SUPABASE_URL and SUPABASE_KEY:
        log.info("[Storage] Supabase config detected — storing to Supabase…")
        sb = SupabaseStorage(SUPABASE_URL, SUPABASE_KEY)
        sb.store_all(records)

    else:
        log.info("[Storage] No database configured — retrieval_library.json is your output.")
        log.info("[Storage] To use a DB, set DATABASE_URL or SUPABASE_URL + SUPABASE_KEY in .env")

    log.info("[Storage] ✅ Phase 5 complete.")


# ─── Schema Print Helper ──────────────────────────────────

def print_schema():
    """Print the SQL schema for manual database setup."""
    print(SCHEMA_SQL)


# ─── Entry Point ─────────────────────────────────────────

if __name__ == "__main__":
    import sys
    if "--print-schema" in sys.argv:
        print_schema()
    else:
        run_storage()
