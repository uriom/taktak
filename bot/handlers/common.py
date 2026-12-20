"""Общие помощники для хендлеров."""

from __future__ import annotations

import html

from aiogram.types import User

from ..config import Settings
from ..db import Database
from ..kufar import CATEGORIES, REGIONS
from ..matcher import Matcher


async def refresh_filters(db: Database, matcher: Matcher) -> None:
    matcher.rebuild(await db.active_filters())


def is_admin(user: User | None, settings: Settings) -> bool:
    return bool(user and user.id in settings.admin_ids)


async def is_allowed(db: Database, user: User | None, settings: Settings) -> bool:
    if user is None:
        return False
    if user.id in settings.admin_ids:
        return True
    row = await db.get_user(user.id)
    if row is None:
        return not settings.whitelist_only
    return bool(row["allowed"]) and not bool(row["blocked"])


def category_name(category_id: str) -> str:
    return CATEGORIES.get(str(category_id), str(category_id) or "любая")


def region_name(region_id: int | None) -> str:
    if not region_id:
        return "вся Беларусь"
    return REGIONS.get(int(region_id), f"регион {region_id}")


def price_text(price_min: int, price_max: int) -> str:
    if price_min and price_max:
        return f"{price_min}–{price_max} р."
    if price_min:
        return f"от {price_min} р."
    if price_max:
        return f"до {price_max} р."
    return "любая"


def describe_filter(row) -> str:
    parts = [f"<b>{html.escape(category_name(str(row['category_id'])))}</b>"]
    if row["keywords"]:
        parts.append(f"🔎 {html.escape(str(row['keywords']))}")
    parts.append(f"📍 {html.escape(region_name(int(row['region_id'] or 0)))}")
    if row["city"]:
        parts.append(f"🏙 {html.escape(str(row['city']))}")
    parts.append(f"💰 {price_text(int(row['price_min'] or 0), int(row['price_max'] or 0))}")
    if row["condition"] == "new":
        parts.append("🆕 только новое")
    elif row["condition"] == "used":
        parts.append("♻️ только б/у")
    if row["delivery_only"]:
        parts.append("📦 с доставкой")
    parts.append("🖼 фото" if row["send_photos"] else "🚫 без фото")
    status = "✅ включён" if row["is_active"] else "⏸ пауза"
    parts.append(status)
    return " · ".join(parts)
