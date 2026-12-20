"""SQLite-хранилище: пользователи, фильтры, источники, дедуп отправок."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

import aiosqlite

logger = logging.getLogger(__name__)

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY,
    username      TEXT,
    allowed       INTEGER NOT NULL DEFAULT 1,
    blocked       INTEGER NOT NULL DEFAULT 0,
    filter_limit  INTEGER NOT NULL DEFAULT 10,
    created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS filters (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL,
    category_id   TEXT    NOT NULL DEFAULT '',
    keywords      TEXT    NOT NULL DEFAULT '',
    region_id     INTEGER NOT NULL DEFAULT 0,
    city          TEXT    NOT NULL DEFAULT '',
    price_min     INTEGER NOT NULL DEFAULT 0,
    price_max     INTEGER NOT NULL DEFAULT 0,
    condition     TEXT    NOT NULL DEFAULT 'all',
    with_photo    INTEGER NOT NULL DEFAULT 0,
    send_photos   INTEGER NOT NULL DEFAULT 1,
    delivery_only INTEGER NOT NULL DEFAULT 0,
    is_active     INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT    NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sources (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id    TEXT    NOT NULL,
    region_id      INTEGER NOT NULL DEFAULT 0,
    is_active      INTEGER NOT NULL DEFAULT 1,
    last_polled_at TEXT,
    last_error     TEXT,
    UNIQUE(category_id, region_id)
);

CREATE TABLE IF NOT EXISTS ads (
    ad_id         TEXT PRIMARY KEY,
    category_id   TEXT,
    region_id     INTEGER,
    city          TEXT,
    subject       TEXT,
    price_byn     INTEGER,
    list_time     TEXT,
    first_seen_at TEXT NOT NULL,
    payload       TEXT
);

CREATE TABLE IF NOT EXISTS seen (
    user_id    INTEGER NOT NULL,
    ad_id      TEXT    NOT NULL,
    filter_id  INTEGER NOT NULL,
    sent_at    TEXT    NOT NULL,
    PRIMARY KEY (user_id, ad_id)
);

CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
);

CREATE INDEX IF NOT EXISTS idx_filters_active ON filters(is_active, category_id);
CREATE INDEX IF NOT EXISTS idx_ads_seen ON ads(first_seen_at);
CREATE INDEX IF NOT EXISTS idx_sources_active ON sources(is_active);
"""


def utcnow() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class Database:
    def __init__(self, path: Path) -> None:
        self.path = path
        self._db: aiosqlite.Connection | None = None

    @property
    def db(self) -> aiosqlite.Connection:
        if self._db is None:
            raise RuntimeError("Database is not connected")
        return self._db

    async def connect(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._db = await aiosqlite.connect(self.path)
        self._db.row_factory = aiosqlite.Row
        await self._db.execute("PRAGMA journal_mode=WAL")
        await self._db.execute("PRAGMA synchronous=NORMAL")
        await self._db.execute("PRAGMA busy_timeout=3000")
        await self._db.executescript(SCHEMA)
        await self._migrate()
        await self._db.commit()

    async def _migrate(self) -> None:
        """Догоняем схему для баз, созданных прошлыми версиями."""
        cursor = await self.db.execute("PRAGMA table_info(filters)")
        columns = {row["name"] for row in await cursor.fetchall()}
        await cursor.close()
        if "send_photos" not in columns:
            await self.db.execute(
                "ALTER TABLE filters ADD COLUMN send_photos INTEGER NOT NULL DEFAULT 1"
            )
            # Раньше фильтр «только с фото» был включён по умолчанию и молча
            # отбрасывал объявления без картинки. Выключаем для старых строк.
            await self.db.execute("UPDATE filters SET with_photo = 0")
            logger.info("migration: filters.send_photos added, with_photo reset")

    async def close(self) -> None:
        if self._db is not None:
            await self._db.close()
            self._db = None

    async def _execute(self, sql: str, params: Iterable[Any] = ()) -> aiosqlite.Cursor:
        cursor = await self.db.execute(sql, tuple(params))
        return cursor

    async def _fetchone(self, sql: str, params: Iterable[Any] = ()) -> aiosqlite.Row | None:
        cursor = await self._execute(sql, params)
        try:
            return await cursor.fetchone()
        finally:
            await cursor.close()

    async def _fetchall(self, sql: str, params: Iterable[Any] = ()) -> list[aiosqlite.Row]:
        cursor = await self._execute(sql, params)
        try:
            return list(await cursor.fetchall())
        finally:
            await cursor.close()

    # ---------- users ----------

    async def ensure_user(self, user_id: int, username: str | None, default_limit: int) -> None:
        await self.db.execute(
            """
            INSERT INTO users (id, username, created_at, filter_limit)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET username = excluded.username
            """,
            (user_id, username, utcnow(), default_limit),
        )
        await self.db.commit()

    async def get_user(self, user_id: int) -> aiosqlite.Row | None:
        return await self._fetchone("SELECT * FROM users WHERE id = ?", (user_id,))

    async def set_blocked(self, user_id: int, blocked: bool) -> None:
        await self.db.execute("UPDATE users SET blocked = ? WHERE id = ?", (int(blocked), user_id))
        await self.db.commit()

    async def set_allowed(self, user_id: int, allowed: bool) -> None:
        await self.db.execute("UPDATE users SET allowed = ? WHERE id = ?", (int(allowed), user_id))
        await self.db.commit()

    async def set_filter_limit(self, user_id: int, limit: int) -> None:
        await self.db.execute("UPDATE users SET filter_limit = ? WHERE id = ?", (limit, user_id))
        await self.db.commit()

    async def all_users(self, limit: int = 50) -> list[aiosqlite.Row]:
        return await self._fetchall("SELECT * FROM users ORDER BY id LIMIT ?", (limit,))

    async def user_count(self) -> int:
        row = await self._fetchone("SELECT COUNT(*) AS c FROM users")
        return int(row["c"]) if row else 0

    # ---------- filters ----------

    async def filter_count(self, user_id: int | None = None) -> int:
        if user_id is None:
            row = await self._fetchone("SELECT COUNT(*) AS c FROM filters")
        else:
            row = await self._fetchone("SELECT COUNT(*) AS c FROM filters WHERE user_id = ?", (user_id,))
        return int(row["c"]) if row else 0

    async def add_filter(
        self,
        user_id: int,
        *,
        category_id: str,
        keywords: str,
        region_id: int,
        city: str,
        price_min: int,
        price_max: int,
        condition: str = "all",
        with_photo: bool = False,
        send_photos: bool = True,
        delivery_only: bool = False,
    ) -> int:
        cursor = await self.db.execute(
            """
            INSERT INTO filters (user_id, category_id, keywords, region_id, city,
                                 price_min, price_max, condition, with_photo,
                                 send_photos, delivery_only, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                category_id,
                keywords,
                region_id,
                city,
                price_min,
                price_max,
                condition,
                int(with_photo),
                int(send_photos),
                int(delivery_only),
                utcnow(),
            ),
        )
        await self.db.commit()
        return int(cursor.lastrowid)

    async def user_filters(self, user_id: int) -> list[aiosqlite.Row]:
        return await self._fetchall(
            "SELECT * FROM filters WHERE user_id = ? ORDER BY id", (user_id,)
        )

    async def get_filter(self, filter_id: int) -> aiosqlite.Row | None:
        return await self._fetchone("SELECT * FROM filters WHERE id = ?", (filter_id,))

    async def active_filters(self) -> list[aiosqlite.Row]:
        return await self._fetchall("SELECT * FROM filters WHERE is_active = 1 ORDER BY id")

    async def toggle_filter(self, filter_id: int) -> bool:
        await self.db.execute(
            "UPDATE filters SET is_active = 1 - is_active WHERE id = ?", (filter_id,)
        )
        await self.db.commit()
        row = await self.get_filter(filter_id)
        return bool(row and row["is_active"])

    async def delete_filter(self, filter_id: int) -> None:
        await self.db.execute("DELETE FROM filters WHERE id = ?", (filter_id,))
        await self.db.commit()

    # ---------- sources ----------

    async def seed_sources(self, defaults: Iterable[tuple[str, int]]) -> None:
        await self.db.executemany(
            "INSERT OR IGNORE INTO sources (category_id, region_id) VALUES (?, ?)",
            [(str(cat), int(rgn)) for cat, rgn in defaults],
        )
        await self.db.commit()

    async def ensure_source(self, category_id: str, region_id: int) -> None:
        await self.db.execute(
            "INSERT OR IGNORE INTO sources (category_id, region_id) VALUES (?, ?)",
            (str(category_id), int(region_id)),
        )
        await self.db.commit()

    async def sources(self, active_only: bool = False) -> list[aiosqlite.Row]:
        if active_only:
            return await self._fetchall(
                "SELECT * FROM sources WHERE is_active = 1 ORDER BY id"
            )
        return await self._fetchall("SELECT * FROM sources ORDER BY id")

    async def toggle_source(self, source_id: int) -> bool:
        await self.db.execute(
            "UPDATE sources SET is_active = 1 - is_active WHERE id = ?", (source_id,)
        )
        await self.db.commit()
        row = await self._fetchone("SELECT is_active FROM sources WHERE id = ?", (source_id,))
        return bool(row and row["is_active"])

    async def delete_source(self, source_id: int) -> None:
        await self.db.execute("DELETE FROM sources WHERE id = ?", (source_id,))
        await self.db.commit()

    async def mark_source_polled(self, source_id: int, error: str | None = None) -> None:
        await self.db.execute(
            "UPDATE sources SET last_polled_at = ?, last_error = ? WHERE id = ?",
            (utcnow(), error, source_id),
        )
        await self.db.commit()

    # ---------- ads / dedupe ----------

    async def save_ad(self, ad: Any, payload: str | None = None) -> None:
        await self.db.execute(
            """
            INSERT INTO ads (ad_id, category_id, region_id, city, subject,
                             price_byn, list_time, first_seen_at, payload)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(ad_id) DO UPDATE SET
                price_byn = excluded.price_byn,
                list_time = excluded.list_time,
                payload = COALESCE(excluded.payload, ads.payload)
            """,
            (
                ad.ad_id,
                ad.category_id,
                ad.region_id,
                ad.city,
                ad.subject,
                ad.price_byn,
                ad.list_time_iso,
                utcnow(),
                payload,
            ),
        )
        await self.db.commit()

    async def last_ads(self, limit: int = 10) -> list[aiosqlite.Row]:
        return await self._fetchall(
            "SELECT * FROM ads ORDER BY first_seen_at DESC LIMIT ?", (limit,)
        )

    async def ad_count(self) -> int:
        row = await self._fetchone("SELECT COUNT(*) AS c FROM ads")
        return int(row["c"]) if row else 0

    async def claim(self, user_id: int, ad_id: str, filter_id: int) -> bool:
        """Атомарно занять пару (пользователь, объявление). True — если впервые."""
        cursor = await self.db.execute(
            "INSERT OR IGNORE INTO seen (user_id, ad_id, filter_id, sent_at) VALUES (?, ?, ?, ?)",
            (user_id, ad_id, filter_id, utcnow()),
        )
        await self.db.commit()
        return cursor.rowcount > 0

    async def unclaim(self, user_id: int, ad_id: str) -> None:
        await self.db.execute("DELETE FROM seen WHERE user_id = ? AND ad_id = ?", (user_id, ad_id))
        await self.db.commit()

    # ---------- meta ----------

    async def meta_get(self, key: str) -> str | None:
        row = await self._fetchone("SELECT value FROM meta WHERE key = ?", (key,))
        return str(row["value"]) if row else None

    async def meta_set(self, key: str, value: str) -> None:
        await self.db.execute(
            "INSERT INTO meta (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )
        await self.db.commit()

    async def cleanup(self, ads_ttl_days: int = 14, seen_ttl_days: int = 60) -> None:
        await self.db.execute(
            "DELETE FROM ads WHERE first_seen_at < datetime('now', ?)",
            (f"-{ads_ttl_days} days",),
        )
        await self.db.execute(
            "DELETE FROM seen WHERE sent_at < datetime('now', ?)",
            (f"-{seen_ttl_days} days",),
        )
        await self.db.commit()
        logger.info("cleanup done")
