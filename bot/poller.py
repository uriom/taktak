"""Опрос Kufar одним адаптивным потоком.

Схема:

1. Активные фильтры задают набор источников «категория + регион».
2. Планировщик в каждый момент выбирает источник, которому раньше всех «пора»,
   и делает **один** запрос.
3. Темп задаёт AdaptiveBudget: он медленно разгоняется, пока нет 429, и сразу
   сбавляет при лимите или 403. Поэтому бот не долбит площадку пачкой
   параллельных запросов и сам находит безопасную скорость.
4. Интервал каждого источника адаптивный: есть новые объявления — ускоряемся,
   пусто — замедляемся. Это даёт быструю реакцию там, где жизнь, и тишину там,
   где ничего не происходит.
"""

from __future__ import annotations

import asyncio
import logging
import random
import time
from collections import OrderedDict
from dataclasses import dataclass

from .budget import AdaptiveBudget
from .config import Settings
from .db import Database
from .kufar import Ad, KufarClient, KufarError, KufarForbidden, KufarRateLimited
from .matcher import Matcher
from .notifier import Notifier

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class SourceState:
    row_id: int
    category_id: str
    region_id: int
    interval: float
    next_at: float = 0.0
    etag: str | None = None
    last_error: str | None = None
    polls: int = 0
    hits: int = 0


class Poller:
    def __init__(
        self,
        client: KufarClient,
        db: Database,
        matcher: Matcher,
        notifier: Notifier,
        settings: Settings,
        budget: AdaptiveBudget | None = None,
    ) -> None:
        self._client = client
        self._db = db
        self._matcher = matcher
        self._notifier = notifier
        self._settings = settings
        self._budget = budget or AdaptiveBudget(
            min_rate=settings.min_rps,
            start_rate=settings.start_rps,
            max_rate=settings.max_rps,
            cooldown_s=settings.cooldown_s,
            forbidden_cooldown_s=settings.forbidden_cooldown_s,
            increase_every_s=settings.rate_increase_s,
        )
        self._states: dict[tuple[str, int], SourceState] = {}
        self._tasks: list[asyncio.Task[None]] = []
        self._running = False
        self._seen: OrderedDict[str, None] = OrderedDict()
        self._seen_max = 100_000

        self.detected = 0
        self.matched = 0
        self.last_ad_at: float = 0.0

    # ---------- lifecycle ----------

    async def start(self) -> None:
        self._running = True
        await self.refresh_filters()
        await self.refresh_sources()
        self._tasks.append(asyncio.create_task(self._scheduler(), name="scheduler"))
        self._tasks.append(asyncio.create_task(self._refresh_loop(), name="refresh"))
        self._tasks.append(asyncio.create_task(self._cleanup_loop(), name="cleanup"))
        if self._settings.tail_enabled:
            self._tasks.append(asyncio.create_task(self._tail_loop(), name="tail"))
        logger.info(
            "poller started: %s source(s), rate=%.2f rps, tail=%s",
            len(self._states),
            self._budget.rate,
            self._settings.tail_enabled,
        )

    async def stop(self) -> None:
        self._running = False
        for task in self._tasks:
            task.cancel()
        await asyncio.gather(*self._tasks, return_exceptions=True)

    @property
    def running(self) -> bool:
        return self._running

    @property
    def budget(self) -> AdaptiveBudget:
        return self._budget

    @property
    def source_count(self) -> int:
        return len(self._states)

    # ---------- filters / sources ----------

    async def refresh_filters(self) -> None:
        self._matcher.rebuild(await self._db.active_filters())

    async def refresh_sources(self) -> None:
        filters = await self._db.active_filters()
        for row in filters:
            await self._db.ensure_source(str(row["category_id"] or ""), int(row["region_id"] or 0))

        rows = await self._db.sources(active_only=True)
        desired = {(str(row["category_id"]), int(row["region_id"])): row for row in rows}

        for key in list(self._states):
            if key not in desired:
                self._states.pop(key, None)

        initial = self._settings.poll_interval_ms / 1000.0
        for key, row in desired.items():
            state = self._states.get(key)
            if state is None:
                self._states[key] = SourceState(
                    row_id=int(row["id"]),
                    category_id=key[0],
                    region_id=key[1],
                    interval=initial,
                )
            else:
                state.row_id = int(row["id"])

    async def _refresh_loop(self) -> None:
        while self._running:
            await asyncio.sleep(15)
            try:
                await self.refresh_filters()
                await self.refresh_sources()
            except Exception:
                logger.exception("refresh failed")

    # ---------- scheduler ----------

    async def _scheduler(self) -> None:
        while self._running:
            if not self._states:
                await asyncio.sleep(0.5)
                continue

            now = time.monotonic()
            due = [state for state in self._states.values() if state.next_at <= now]
            if not due:
                wait = min(state.next_at for state in self._states.values()) - now
                await asyncio.sleep(min(max(wait, 0.01), 0.5))
                continue

            state = min(due, key=lambda item: item.next_at)
            await self._budget.acquire()
            if not self._running:
                return
            try:
                await self._poll_once(state)
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("poll failed for %s/%s", state.category_id, state.region_id)

    async def _poll_once(self, state: SourceState) -> None:
        started = time.monotonic()
        try:
            result = await self._client.search(
                state.category_id,
                state.region_id,
                size=10,
                etag=state.etag,
            )
        except KufarRateLimited as exc:
            self._budget.on_rate_limited(exc.retry_after)
            state.interval = min(self._max_interval, max(self._min_interval, state.interval * 2))
            state.last_error = "429"
            state.next_at = time.monotonic() + state.interval
            await self._mark_source(state)
            return
        except KufarForbidden as exc:
            self._budget.on_forbidden()
            state.last_error = "403"
            state.interval = min(self._max_interval, state.interval * 2)
            state.next_at = time.monotonic() + self._settings.forbidden_cooldown_s
            await self._mark_source(state)
            logger.error("forbidden for %s/%s: %s", state.category_id, state.region_id, exc)
            return
        except KufarError as exc:
            state.last_error = str(exc)[:120]
            state.interval = min(self._max_interval, state.interval * 1.5)
            state.next_at = time.monotonic() + state.interval
            await self._mark_source(state)
            return

        self._budget.on_success()
        state.polls += 1
        state.last_error = None

        if result.not_modified:
            state.interval = min(self._max_interval, state.interval * 1.2)
        else:
            state.etag = result.etag or None
            new_ads = 0
            for ad in result.ads:
                if await self.handle(ad):
                    new_ads += 1
            if new_ads:
                state.hits += 1
                state.interval = max(self._min_interval, state.interval * 0.7)
            else:
                state.interval = min(self._max_interval, state.interval * 1.25)

        jitter = random.uniform(0, state.interval * 0.15)
        state.next_at = max(time.monotonic(), started) + state.interval + jitter
        await self._mark_source(state)

    @property
    def _min_interval(self) -> float:
        return self._settings.min_interval_ms / 1000.0

    @property
    def _max_interval(self) -> float:
        return self._settings.max_interval_ms / 1000.0

    async def _mark_source(self, state: SourceState) -> None:
        try:
            await self._db.mark_source_polled(state.row_id, state.last_error)
        except Exception:
            logger.debug("failed to save poll state", exc_info=True)

    # ---------- tail (optional) ----------

    async def _tail_loop(self) -> None:
        """Второй канал: проверяем head+1 через лёгкий JSON. Делит бюджет с опросом."""
        head = await self._init_head()
        if head is None:
            logger.warning("tail: cannot determine head")
            return
        retry_at: dict[int, float] = {}
        interval = self._settings.tail_interval_ms / 1000.0

        while self._running:
            await self._budget.acquire()
            candidate = head + 1
            try:
                ad = await self._client.item(str(candidate))
                if ad is not None:
                    await self.handle(ad)
                else:
                    retry_at[candidate] = time.monotonic() + 30
                head = candidate
                if candidate % 20 == 0:
                    await self._db.meta_set("tail_head", str(head))
            except KufarRateLimited as exc:
                self._budget.on_rate_limited(exc.retry_after)
            except KufarForbidden:
                self._budget.on_forbidden()
            except KufarError:
                logger.debug("tail probe %s failed", candidate, exc_info=True)

            now = time.monotonic()
            for pending in [ad_id for ad_id, when in retry_at.items() if when <= now]:
                await self._budget.acquire()
                try:
                    ad = await self._client.item(str(pending))
                    if ad is not None:
                        await self.handle(ad)
                    retry_at.pop(pending, None)
                except KufarRateLimited as exc:
                    self._budget.on_rate_limited(exc.retry_after)
                except KufarError:
                    retry_at[pending] = now + 30

            await asyncio.sleep(interval)

    async def _init_head(self) -> int | None:
        stored = await self._db.meta_get("tail_head")
        if stored and stored.isdigit():
            return int(stored)
        try:
            result = await self._client.search("", 0, size=1)
        except KufarError:
            return None
        if not result.ads:
            return None
        head = int(result.ads[0].ad_id)
        await self._db.meta_set("tail_head", str(head))
        return head

    # ---------- processing ----------

    async def handle(self, ad: Ad) -> bool:
        """Обработать объявление. True — если оно новое для бота."""
        if ad.ad_id in self._seen:
            return False
        self._seen[ad.ad_id] = None
        if len(self._seen) > self._seen_max:
            self._seen.popitem(last=False)

        self.detected += 1
        self.last_ad_at = time.time()

        try:
            await self._db.save_ad(ad)
        except Exception:
            logger.exception("failed to save ad %s", ad.ad_id)

        try:
            matched = self._matcher.match(ad)
        except Exception:
            logger.exception("matcher failed for %s", ad.ad_id)
            return True

        for item in matched:
            if await self._db.claim(item.user_id, ad.ad_id, item.id):
                self.matched += 1
                await self._notifier.enqueue(item.user_id, ad, item.id)
        return True

    # ---------- maintenance ----------

    async def _cleanup_loop(self) -> None:
        while self._running:
            await asyncio.sleep(6 * 3600)
            try:
                await self._db.cleanup()
            except Exception:
                logger.exception("cleanup failed")
