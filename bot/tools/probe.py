"""Пробник темпа: сколько ошибок даёт опрос Kufar на заданной частоте.

Запуск:

    python bot/tools/probe.py --url "<ссылка на выдачу>" --seconds 120

Скрипт:

1. разбирает человеческий URL выдачи (`/l/r~minsk/igry-i-pristavki/...`) в
   параметры API;
2. проверяет, какие фильтры API реально понимает (варианты `cnd`, `ar`);
3. гоняет опрос с интервалом `--min`…`--max` секунд и считает статусы,
   задержки и ошибки;
4. печатает сводку и заголовки кэша (`ETag`, `Age`, `CF-Cache-Status`).

Ничего не пишет на диск и не требует токенов.
"""

from __future__ import annotations

import argparse
import asyncio
import random
import statistics
import time
from collections import Counter
from urllib.parse import parse_qs, urlparse

import aiohttp

API = "https://api.kufar.by/search-api/v2/search/rendered-paginated"

CATEGORY_SLUGS = {
    "igry-i-pristavki": "5040",
    "mobilnye-telefony": "17010",
    "noutbuki": "17020",
    "planshety": "17030",
    "televizory": "15010",
    "zhenskij-garderob": "8080",
    "muzhskoj-garderob": "19010",
    "kvartiry": "1010",
}

REGION_SLUGS = {
    "minsk": 7,
    "minskaya-obl": 5,
    "brestskaya-obl": 1,
    "gomelskaya-obl": 2,
    "grodnenskaya-obl": 3,
    "mogilevskaya-obl": 4,
    "vitebskaya-obl": 6,
}

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json",
    "Accept-Language": "ru-RU,ru;q=0.9",
}

WATCH_HEADERS = ("server", "etag", "age", "cache-control", "cf-cache-status", "retry-after")


def parse_listing_url(url: str) -> dict[str, str]:
    parsed = urlparse(url)
    params: dict[str, str] = {"sort": "lst.d", "lang": "ru", "size": "10"}

    for segment in parsed.path.split("/"):
        if segment.startswith("r~"):
            slug = segment[2:]
            if slug in REGION_SLUGS:
                params["rgn"] = str(REGION_SLUGS[slug])
        elif segment.startswith("q~"):
            params["query"] = segment[2:]
        elif segment in CATEGORY_SLUGS:
            params["cat"] = CATEGORY_SLUGS[segment]
        elif segment == "bez-posrednikov":
            # «Без посредников» на сайте = только частные объявления.
            params["cmp"] = "0"

    query = parse_qs(parsed.query)
    if "ar" in query:
        params["ar"] = query["ar"][0]
    if "cnd" in query:
        params["cnd"] = query["cnd"][0]
    if "cmp" in query:
        params["cmp"] = query["cmp"][0]
    if "sort" in query:
        params["sort"] = query["sort"][0]
    return params


async def fetch(session: aiohttp.ClientSession, params: dict[str, str]) -> tuple[int, dict | str, float, dict]:
    started = time.perf_counter()
    try:
        async with session.get(API, params=params, timeout=aiohttp.ClientTimeout(total=10)) as response:
            elapsed = (time.perf_counter() - started) * 1000
            headers = {key: response.headers.get(key) for key in WATCH_HEADERS if response.headers.get(key)}
            if response.status == 200 and "json" in (response.headers.get("content-type") or ""):
                return response.status, await response.json(content_type=None), elapsed, headers
            body = await response.text()
            return response.status, body[:300], elapsed, headers
    except Exception as exc:  # noqa: BLE001
        elapsed = (time.perf_counter() - started) * 1000
        return 0, f"{type(exc).__name__}: {exc}", elapsed, {}


def summarize_payload(payload: dict | str) -> str:
    if not isinstance(payload, dict):
        return "non-json"
    ads = payload.get("ads") or []
    if not ads:
        return f"total={payload.get('total')} ads=0"
    first = ads[0]
    return f"total={payload.get('total')} ads={len(ads)} top={first.get('ad_id')} «{first.get('subject')}»"


async def check_variants(session: aiohttp.ClientSession, base: dict[str, str]) -> dict[str, str]:
    variants: dict[str, dict[str, str]] = {"base": dict(base)}
    if "cnd" in base:
        variants["cnd"] = dict(base)
    if "ar" in base:
        variants["ar"] = {key: value for key, value in base.items() if key != "cnd"}
        variants["cnd+ar"] = dict(base)

    print("== проверка параметров")
    best = dict(base)
    best_score = -1
    for name, params in variants.items():
        status, payload, elapsed, headers = await fetch(session, params)
        summary = summarize_payload(payload)
        total = int(payload.get("total") or 0) if isinstance(payload, dict) else 0
        print(f"{name:8s} status={status} {summary} {elapsed:.0f} ms {headers}")
        score = (1 if total > 0 else 0) * 10 + len(params)
        if score > best_score:
            best_score = score
            best = dict(params)
        await asyncio.sleep(1.0)
    print("выбран набор:", best)
    return best


async def loop(session: aiohttp.ClientSession, params: dict[str, str], seconds: float, low: float, high: float) -> None:
    print(f"== опрос {seconds:.0f} c, интервал {low}–{high} c")
    statuses: Counter[int] = Counter()
    latencies: list[float] = []
    errors: list[str] = []
    seen: set[str] = set()
    new_ids: list[str] = []
    page_changes = 0
    last_ids: set[str] | None = None
    started = time.monotonic()
    index = 0

    while time.monotonic() - started < seconds:
        index += 1
        status, payload, elapsed, headers = await fetch(session, params)
        statuses[status] += 1
        latencies.append(elapsed)

        ids: list[str] = []
        top = "?"
        if isinstance(payload, dict):
            ads = payload.get("ads") or []
            ids = [str(ad.get("ad_id")) for ad in ads if ad.get("ad_id")]
            top = ids[0] if ids else "—"
            current = set(ids)
            if last_ids is not None and current != last_ids:
                page_changes += 1
            last_ids = current
            fresh = [ad_id for ad_id in ids if ad_id not in seen]
            new_ids.extend(fresh)
            seen.update(ids)
        else:
            fresh = []
            errors.append(f"#{index} status={status} {str(payload)[:120]}")

        if index % 10 == 1 or fresh or status != 200:
            print(
                f"#{index:<3d} t={time.monotonic() - started:6.1f}s status={status:<3d} "
                f"{elapsed:5.0f} ms top={top} new={len(fresh)} {headers if status != 200 else ''}"
            )

        pause = random.uniform(low, high)
        await asyncio.sleep(max(0.0, pause - elapsed / 1000))

    print("\n== итог")
    print("запросов:", index)
    print("статусы:", dict(statuses))
    if latencies:
        print(
            f"задержка: p50={statistics.median(latencies):.0f} ms, "
            f"max={max(latencies):.0f} ms"
        )
    print(f"уникальных объявлений в выдаче за прогон: {len(seen)}")
    print(f"новых объявлений после первого запроса: {len(new_ids)}")
    print(f"смен страницы (набор ad_id изменился): {page_changes}")
    if errors:
        print("ошибки:")
        for line in errors[:20]:
            print("  ", line)
    ok = statuses.get(200, 0)
    if index:
        print(f"доля успешных: {ok / index:.1%}")
        print(f"средний интервал: {seconds / index:.2f} c")


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True)
    parser.add_argument("--seconds", type=float, default=120)
    parser.add_argument("--min", dest="low", type=float, default=1.0)
    parser.add_argument("--max", dest="high", type=float, default=2.0)
    parser.add_argument("--size", default=None)
    args = parser.parse_args()

    params = parse_listing_url(args.url)
    if args.size:
        params["size"] = args.size
    print("URL:", args.url)
    print("параметры API:", params)

    async with aiohttp.ClientSession(headers=HEADERS) as session:
        chosen = await check_variants(session, params)
        await loop(session, chosen, args.seconds, args.low, args.high)


if __name__ == "__main__":
    asyncio.run(main())
