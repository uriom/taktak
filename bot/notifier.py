"""Отправка уведомлений: текст сразу, фото — вторым сообщением."""

from __future__ import annotations

import asyncio
import html
import logging
import time
from dataclasses import dataclass, field

from aiogram import Bot
from aiogram.exceptions import TelegramBadRequest, TelegramForbiddenError, TelegramRetryAfter
from aiogram.types import LinkPreviewOptions

from .config import Settings
from .db import Database
from .kufar import Ad

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class Stats:
    sent: int = 0
    photos: int = 0
    errors: int = 0
    unclaimed: int = 0
    last_error: str = ""


@dataclass(slots=True)
class Item:
    user_id: int
    ad: Ad
    filter_id: int
    send_photos: bool = True
    attempts: int = 0


class Notifier:
    def __init__(self, bot: Bot, db: Database, settings: Settings) -> None:
        self._bot = bot
        self._db = db
        self._settings = settings
        self._queue: asyncio.Queue[Item] = asyncio.Queue(maxsize=1000)
        self._photo_queue: asyncio.Queue[Item] = asyncio.Queue(maxsize=1000)
        self._workers: list[asyncio.Task[None]] = []
        self._next_chat_at: dict[int, float] = {}
        self._global_lock = asyncio.Lock()
        self._next_global_at = 0.0
        self.stats = Stats()

    async def start(self, workers: int = 3, photo_workers: int = 2) -> None:
        for index in range(workers):
            self._workers.append(asyncio.create_task(self._worker(index), name=f"notify-{index}"))
        for index in range(photo_workers):
            self._workers.append(
                asyncio.create_task(self._photo_worker(index), name=f"photo-{index}")
            )

    async def stop(self) -> None:
        for task in self._workers:
            task.cancel()
        await asyncio.gather(*self._workers, return_exceptions=True)

    @property
    def queue_size(self) -> int:
        return self._queue.qsize()

    async def enqueue(
        self, user_id: int, ad: Ad, filter_id: int, send_photos: bool = True
    ) -> None:
        try:
            self._queue.put_nowait(Item(user_id, ad, filter_id, send_photos))
        except asyncio.QueueFull:
            logger.warning("Notify queue is full, dropping ad %s for %s", ad.ad_id, user_id)

    async def _worker(self, index: int) -> None:
        while True:
            item = await self._queue.get()
            try:
                await self._send_text(item)
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("notify worker %s failed", index)
            finally:
                self._queue.task_done()

    async def _photo_worker(self, index: int) -> None:
        while True:
            item = await self._photo_queue.get()
            try:
                if item.ad.image_url:
                    await self._respect_limits(item.user_id)
                    await self._bot.send_photo(chat_id=item.user_id, photo=item.ad.image_url)
                    self.stats.photos += 1
            except TelegramRetryAfter as exc:
                await asyncio.sleep(exc.retry_after)
            except (TelegramForbiddenError, TelegramBadRequest):
                pass
            except Exception:
                logger.debug("photo failed for %s", item.ad.ad_id, exc_info=True)
            finally:
                self._photo_queue.task_done()

    async def _respect_limits(self, user_id: int) -> None:
        async with self._global_lock:
            now = time.monotonic()
            if now < self._next_global_at:
                await asyncio.sleep(self._next_global_at - now)
                now = time.monotonic()
            self._next_global_at = now + 1.0 / max(self._settings.tg_rate_global, 1)

        per_chat = self._settings.tg_rate_per_chat
        if per_chat > 0:
            now = time.monotonic()
            next_at = self._next_chat_at.get(user_id, 0.0)
            if now < next_at:
                await asyncio.sleep(next_at - now)
            self._next_chat_at[user_id] = time.monotonic() + per_chat

    async def _send_text(self, item: Item) -> None:
        await self._respect_limits(item.user_id)
        text = render(item.ad)
        try:
            await self._bot.send_message(
                chat_id=item.user_id,
                text=text,
                link_preview_options=LinkPreviewOptions(is_disabled=True),
            )
        except TelegramRetryAfter as exc:
            await asyncio.sleep(exc.retry_after)
            await self._bot.send_message(
                chat_id=item.user_id,
                text=text,
                link_preview_options=LinkPreviewOptions(is_disabled=True),
            )
        except TelegramForbiddenError:
            self.stats.errors += 1
            self.stats.last_error = "user blocked the bot"
            await self._db.unclaim(item.user_id, item.ad.ad_id)
            self.stats.unclaimed += 1
            logger.info("user %s blocked the bot", item.user_id)
            return
        except TelegramBadRequest as exc:
            self.stats.errors += 1
            self.stats.last_error = exc.message
            logger.warning("send failed for %s: %s", item.ad.ad_id, exc.message)
            await self._db.unclaim(item.user_id, item.ad.ad_id)
            self.stats.unclaimed += 1
            return
        except Exception as exc:  # сеть и прочее
            self.stats.errors += 1
            self.stats.last_error = str(exc)
            if item.attempts < 2:
                item.attempts += 1
                await asyncio.sleep(2 * item.attempts)
                try:
                    self._queue.put_nowait(item)
                except asyncio.QueueFull:
                    await self._db.unclaim(item.user_id, item.ad.ad_id)
                    self.stats.unclaimed += 1
            else:
                await self._db.unclaim(item.user_id, item.ad.ad_id)
                self.stats.unclaimed += 1
            return

        self.stats.sent += 1
        if item.send_photos and item.ad.image_url:
            try:
                self._photo_queue.put_nowait(item)
            except asyncio.QueueFull:
                pass


def render(ad: Ad) -> str:
    parts = [f"🏷 <b>{html.escape(ad.subject or 'Без названия')}</b>"]
    parts.append(f"💰 {html.escape(ad.price_text)}")
    location = ", ".join(part for part in (ad.region_name, ad.city) if part)
    if location:
        parts.append(f"📍 {html.escape(location)}")
    if ad.is_company:
        parts.append("🏢 Компания")
    parts.append(f'🔗 <a href="{html.escape(ad.url)}">Открыть на Kufar</a>')
    return "\n".join(parts)
