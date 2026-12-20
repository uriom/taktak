"""Опрос Kufar: горячий опрос источников + (опционально) хвост по ID."""

from __future__ import annotations

import asyncio
import logging
import random
import time
from collections import OrderedDict

from .config import Settings
from .db import Database
from .kufar import Ad, KufarClient, KufarError
from .matcher import Matcher
from .notifier import Notifier

logger = logging.getLogger(__name__)


class Poller:
    def __init__(
        self,
        client: KufarClient,
        db: Database,
        matcher: Matcher,
        notifier: Notifier,
        settings: Settings,
    ) -> None:
        self._client = client
        self._db = db
        self._matcher = matcher
        self._notifier = notifier
        self._settings = settings
        self._tasks: list[asyncio.Task[None]] = []
        self._source_tasks: dict[tuple[str, int], asyncio.Task[None]] = {}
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
        if self._settings.tail_enabled:
            self._spawn(self._tail_loop())
        self._spawn(self._safety_loop())
        self._spawn(self._refresh_loop())
        self._spawn(self._cleanup_loop())
        logger.info(
            "poller started: %s source(s), tail=%s",
            len(self._source_tasks),
            self._settings.tail_enabled,
        )

    async def stop(self) -> None:
        self._running = False
        for task in [*self._tasks, *self._source_tasks.values()]:
            task.cancel()
        await asyncio.gather(*self._tasks, *self._source_tasks.values(), return_exceptions=True)

    @property
    def running(self) -> bool:
        return self._running

    def _spawn(self, coro) -> None:
        self._tasks.append(asyncio.create_task(coro))

    # ---------- filters ----------

    async def refresh_filters(self) -> None:
        rows = await self._db.active_filters()
        self._matcher.rebuild(rows)
        logger.info("filters reloaded: %s", self._matcher.size)

    async def refresh_sources(self) -> None:
        """Держим ровно те источники, которые нужны активным фильтрам."""
        filters = await self._db.active_filters()
        for row in filters:
            await self._db.ensure_source(str(row["category_id"] or ""), int(row["region_id"] or 0))

        rows = await self._db.sources(active_only=True)
        desired = {
            (str(row["category_id"]), int(row["region_id"])): row for row in rows
        }

        for key, task in list(self._source_tasks.items()):
            if key not in desired or task.done():
                task.cancel()
                self._source_tasks.pop(key, None)

        for key, row in desired.items():
            if key in self._source_tasks:
                continue
            task = asyncio.create_task(
                self._poll_source(int(row["id"]), key[0], key[1]), name=f"poll:{key[0]}/{key[1]}"
            )
            self._source_tasks[key] = task

    async def _refresh_loop(self) -> None:
        while self._running:
            await asyncio.sleep(15)
            try:
                await self.refresh_filters()
                await self.refresh_sources()
            except Exception:
                logger.exception("refresh failed")

    # ---------- ingestion ----------

    async def _poll_source(self, source_id: int, category_id: str, region_id: int) -> None:
        interval = self._settings.poll_interval_ms / 1000.0
        while self._running:
            started = time.monotonic()
            error: str | None = None
            try:
                ads, _ = await self._client.search(category_id, region_id, size=5)
                for ad in ads:
                    await self.handle(ad)
            except KufarError as exc:
                error = str(exc)
                logger.warning("poll %s/%s failed: %s", category_id, region_id, exc)
            except Exception as exc:  # noqa: BLE001
                error = str(exc)
                logger.exception("poll crashed for %s/%s", category_id, region_id)

            try:
                await self._db.mark_source_polled(source_id, error)
            except Exception:
                logger.exception("failed to save poll state")

            elapsed = time.monotonic() - started
            delay = max(0.0, interval - elapsed) + random.uniform(0, interval * 0.15)
            await asyncio.sleep(delay)

    async def _safety_loop(self) -> None:
        period = self._settings.safety_interval_s
        if period <= 0:
            return
        while self._running:
            await asyncio.sleep(period)
            try:
                for source in await self._db.sources(active_only=True):
                    ads, _ = await self._client.search(
                        str(source["category_id"]), int(source["region_id"]), size=50
                    )
                    for ad in ads:
                        await self.handle(ad)
            except Exception:
                logger.warning("safety poll failed", exc_info=True)

    async def _tail_loop(self) -> None:
        """Хвост по ID: проверяем head+1, 404 откладываем на повтор."""
        head = await self._init_head()
        if head is None:
            logger.warning("tail disabled: cannot determine head")
            return
        retry_at: dict[int, float] = {}
        interval = self._settings.tail_interval_ms / 1000.0
        while self._running:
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
            except Exception:
                logger.warning("tail probe %s failed", candidate, exc_info=True)

            for pending in [ad_id for ad_id, when in retry_at.items() if when <= time.monotonic()]:
                try:
                    ad = await self._client.item(str(pending))
                    if ad is not None:
                        await self.handle(ad)
                    retry_at.pop(pending, None)
                except Exception:
                    retry_at[pending] = time.monotonic() + 30

            await asyncio.sleep(interval)

    async def _init_head(self) -> int | None:
        stored = await self._db.meta_get("tail_head")
        if stored and stored.isdigit():
            return int(stored)
        try:
            ads, _ = await self._client.search("", 0, size=1)
        except KufarError:
            return None
        if not ads:
            return None
        head = int(ads[0].ad_id)
        await self._db.meta_set("tail_head", str(head))
        return head

    # ---------- processing ----------

    async def handle(self, ad: Ad) -> None:
        if ad.ad_id in self._seen:
            return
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
            return

        for item in matched:
            if await self._db.claim(item.user_id, ad.ad_id, item.id):
                self.matched += 1
                await self._notifier.enqueue(item.user_id, ad, item.id)

    # ---------- maintenance ----------

    async def _cleanup_loop(self) -> None:
        while self._running:
            await asyncio.sleep(6 * 3600)
            try:
                await self._db.cleanup()
            except Exception:
                logger.exception("cleanup failed")
