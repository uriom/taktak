"""Клиент публичного API Kufar и разбор объявлений."""

from __future__ import annotations

import asyncio
import logging
import random
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import aiohttp

logger = logging.getLogger(__name__)

SEARCH_URL = "https://api.kufar.by/search-api/v2/search/rendered-paginated"
ITEM_URL = "https://api.kufar.by/search-api/v2/item/{ad_id}/rendered"
IMAGE_URL = "https://rms.kufar.by/v1/gallery/{path}"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

# Проверенные числовые коды категорий (подкатегории Kufar).
CATEGORIES: dict[str, str] = {
    "1010": "Квартиры",
    "17010": "Мобильные телефоны",
    "5040": "Игры и приставки",
    "8080": "Женская одежда",
    "19010": "Мужская одежда",
    "12150": "Детская одежда",
    "4060": "Охота и рыбалка",
    "7020": "Продукты питания",
    "14090": "Ворота, заборы",
}

REGIONS: dict[int, str] = {
    1: "Брестская обл.",
    2: "Гомельская обл.",
    3: "Гродненская обл.",
    4: "Могилёвская обл.",
    5: "Минская обл.",
    6: "Витебская обл.",
    7: "Минск",
}

CONDITIONS: dict[str, str] = {"all": "любое", "new": "новое", "used": "б/у"}


class KufarError(RuntimeError):
    """API ответил ошибкой."""


class KufarRateLimited(KufarError):
    """429: площадка просит сбавить темп."""

    def __init__(self, retry_after: float = 0.0) -> None:
        super().__init__(f"rate limited (retry_after={retry_after:.0f}s)")
        self.retry_after = retry_after


class KufarForbidden(KufarError):
    """401/403: доступ закрыт, нужен длинный кулдаун."""


@dataclass(slots=True)
class Ad:
    ad_id: str
    subject: str
    price_byn: int
    price_text: str
    category_id: str
    region_id: int | None
    city: str
    list_time: datetime | None
    url: str
    image_url: str | None
    body: str
    is_company: bool
    condition: str
    has_delivery: bool
    raw: dict[str, Any] | None = None

    @property
    def list_time_iso(self) -> str | None:
        return self.list_time.isoformat(timespec="seconds") if self.list_time else None

    @property
    def region_name(self) -> str:
        return REGIONS.get(self.region_id or 0, "")


def _param(params: dict[str, dict[str, Any]], key: str) -> dict[str, Any]:
    return params.get(key) or {}


def parse_ad(raw: dict[str, Any]) -> Ad | None:
    ad_id = str(raw.get("ad_id") or "").strip()
    if not ad_id:
        return None

    params = {
        str(p.get("p")): p
        for p in (raw.get("ad_parameters") or [])
        if isinstance(p, dict) and p.get("p")
    }
    category = str(raw.get("category") or _param(params, "category").get("v") or "")
    region_raw = _param(params, "region").get("v")
    try:
        region_id = int(region_raw) if region_raw not in (None, "") else None
    except (TypeError, ValueError):
        region_id = None

    city = str(_param(params, "area").get("vl") or "").strip()
    try:
        price_byn = int(raw.get("price_byn") or 0)
    except (TypeError, ValueError):
        price_byn = 0

    remuneration = str(_param(params, "remuneration_type").get("v") or raw.get("remuneration_type") or "")
    if price_byn > 0:
        rubles, kopecks = divmod(price_byn, 100)
        price_text = f"{rubles:,}".replace(",", " ")
        if kopecks:
            price_text += f",{kopecks:02d}"
        price_text += " р."
    elif remuneration == "2":
        price_text = "Бесплатно"
    else:
        price_text = "Договорная"

    condition_raw = str(_param(params, "condition").get("v") or "")
    condition = {"1": "used", "2": "new"}.get(condition_raw, "")

    images = raw.get("images") or []
    image_url = None
    if images and isinstance(images[0], dict) and images[0].get("path"):
        image_url = IMAGE_URL.format(path=images[0]["path"])

    list_time = None
    list_time_raw = raw.get("list_time")
    if isinstance(list_time_raw, str):
        try:
            list_time = datetime.fromisoformat(list_time_raw.replace("Z", "+00:00"))
        except ValueError:
            list_time = None

    delivery = bool(_param(params, "delivery_enabled").get("v"))

    return Ad(
        ad_id=ad_id,
        subject=str(raw.get("subject") or "").strip(),
        price_byn=price_byn,
        price_text=price_text,
        category_id=category,
        region_id=region_id,
        city=city,
        list_time=list_time,
        url=str(raw.get("ad_link") or f"https://www.kufar.by/item/{ad_id}"),
        image_url=image_url,
        body=str(raw.get("body_short") or raw.get("body") or ""),
        is_company=bool(raw.get("company_ad")),
        condition=condition,
        has_delivery=delivery,
        raw=raw,
    )


@dataclass(slots=True)
class SearchResult:
    ads: list[Ad]
    cursor: str | None = None
    etag: str | None = None
    not_modified: bool = False


class KufarClient:
    """Тонкий клиент без собственных пауз: темп задаёт AdaptiveBudget."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        self._session = session

    async def search(
        self,
        category_id: str,
        region_id: int = 0,
        *,
        size: int = 10,
        cursor: str | None = None,
        etag: str | None = None,
    ) -> SearchResult:
        params: dict[str, str] = {
            "size": str(size),
            "sort": "lst.d",
            "lang": "ru",
        }
        if category_id:
            params["cat"] = category_id
        if region_id:
            params["rgn"] = str(region_id)
        if cursor:
            params["cursor"] = cursor

        headers = {"If-None-Match": etag} if etag else None
        data, new_etag, status = await self._request(SEARCH_URL, params, headers=headers)
        if status == 304:
            return SearchResult([], cursor, etag, not_modified=True)

        ads: list[Ad] = []
        for item in (data or {}).get("ads") or []:
            ad = parse_ad(item)
            if ad is not None:
                ads.append(ad)
        return SearchResult(ads, _next_cursor(data or {}), new_etag)

    async def item(self, ad_id: str) -> Ad | None:
        """Карточка по ID (лёгкий JSON). None, если объявления нет/ещё нет."""
        data, _, _ = await self._request(
            ITEM_URL.format(ad_id=ad_id), {"lang": "ru"}, allow_404=True
        )
        if not isinstance(data, dict):
            return None
        result = data.get("result")
        return parse_ad(result) if isinstance(result, dict) else None

    async def _request(
        self,
        url: str,
        params: dict[str, str],
        *,
        headers: dict[str, str] | None = None,
        allow_404: bool = False,
    ) -> tuple[dict[str, Any] | None, str | None, int]:
        last_error: Exception | None = None
        for attempt in range(2):
            try:
                async with self._session.get(url, params=params, headers=headers) as response:
                    status = response.status
                    if status == 304:
                        return None, None, 304
                    if status == 404 and allow_404:
                        return None, None, 404
                    if status == 429:
                        raise KufarRateLimited(_retry_after(response.headers))
                    if status in (401, 403):
                        raise KufarForbidden(f"HTTP {status} for {url}")
                    if status >= 500:
                        last_error = KufarError(f"HTTP {status} for {url}")
                        await asyncio.sleep(0.3)
                        continue
                    if status != 200:
                        raise KufarError(f"HTTP {status} for {url}")
                    etag = response.headers.get("ETag")
                    return await response.json(content_type=None), etag, 200
            except (aiohttp.ClientError, asyncio.TimeoutError) as exc:
                last_error = exc
                await asyncio.sleep(0.3)
        raise KufarError(f"request failed: {url}: {last_error}")


def _retry_after(headers: Any) -> float:
    raw = headers.get("Retry-After", "")
    try:
        return min(max(float(raw), 0.0), 300.0)
    except (TypeError, ValueError):
        return 0.0


def _next_cursor(data: dict[str, Any]) -> str | None:
    pagination = data.get("pagination") or {}
    for page in pagination.get("pages") or []:
        if page.get("label") == "next" and page.get("token"):
            return str(page["token"])
    return None


def format_age(ad: Ad) -> str:
    """Возраст объявления для логов/метрик."""
    if not ad.list_time:
        return "?"
    delta = datetime.now(timezone.utc) - ad.list_time
    return f"{delta.total_seconds():.0f}s"
