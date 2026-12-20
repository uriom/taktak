"""Матчер: какие фильтры подходят под объявление. Работает в памяти, без SQL."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Iterable

from .kufar import Ad

_WS_RE = re.compile(r"\s+")
_PUNCT_RE = re.compile(r"[^\w\s]+", re.UNICODE)


def normalize(text: str) -> str:
    text = (text or "").casefold().replace("ё", "е")
    text = _PUNCT_RE.sub(" ", text)
    return _WS_RE.sub(" ", text).strip()


def tokenize(text: str) -> tuple[str, ...]:
    return tuple(token for token in normalize(text).split(" ") if len(token) > 1)


@dataclass(slots=True, frozen=True)
class Filter:
    id: int
    user_id: int
    category_id: str
    keywords: tuple[str, ...]
    region_id: int
    city: str
    price_min: int  # рубли
    price_max: int  # рубли
    condition: str  # all | new | used
    with_photo: bool  # только объявления с фото
    send_photos: bool  # присылать фото в уведомлении
    delivery_only: bool


def filter_from_row(row: Any) -> Filter:
    return Filter(
        id=int(row["id"]),
        user_id=int(row["user_id"]),
        category_id=str(row["category_id"] or ""),
        keywords=tokenize(str(row["keywords"] or "")),
        region_id=int(row["region_id"] or 0),
        city=normalize(str(row["city"] or "")),
        price_min=int(row["price_min"] or 0),
        price_max=int(row["price_max"] or 0),
        condition=str(row["condition"] or "all"),
        with_photo=bool(row["with_photo"]),
        send_photos=bool(row["send_photos"]),
        delivery_only=bool(row["delivery_only"]),
    )


class Matcher:
    def __init__(self) -> None:
        self._by_category: dict[str, list[Filter]] = {}
        self._any_category: list[Filter] = []
        self._filters: list[Filter] = []

    def rebuild(self, rows: Iterable[Any]) -> None:
        filters = [filter_from_row(row) for row in rows]
        by_category: dict[str, list[Filter]] = {}
        any_category: list[Filter] = []
        for item in filters:
            if item.category_id:
                by_category.setdefault(item.category_id, []).append(item)
            else:
                any_category.append(item)
        self._filters = filters
        self._by_category = by_category
        self._any_category = any_category

    @property
    def size(self) -> int:
        return len(self._filters)

    def match(self, ad: Ad) -> list[Filter]:
        candidates = self._by_category.get(ad.category_id, ())
        result = [item for item in candidates if self.matches(item, ad)]
        result.extend(item for item in self._any_category if self.matches(item, ad))
        return result

    @staticmethod
    def matches(item: Filter, ad: Ad) -> bool:
        if item.category_id and item.category_id != ad.category_id:
            return False
        if item.region_id and ad.region_id != item.region_id:
            return False
        if item.city:
            # В выдаче `area` — это район («Ленинский»), а не город. Поэтому
            # «Минск» должен совпадать и с районом, и с названием региона.
            city = normalize(ad.city)
            region = normalize(ad.region_name)
            if item.city not in city and item.city not in region:
                return False
        if item.with_photo and not ad.image_url:
            return False
        if item.delivery_only and not ad.has_delivery:
            return False
        if item.condition in {"new", "used"} and ad.condition != item.condition:
            return False

        if item.price_min or item.price_max:
            if ad.price_byn <= 0:
                return False
            price = ad.price_byn / 100.0
            if item.price_min and price < item.price_min:
                return False
            if item.price_max and price > item.price_max:
                return False

        if item.keywords:
            haystack = normalize(f"{ad.subject} {ad.body}")
            if not all(token in haystack for token in item.keywords):
                return False
        return True
