"""Точка входа: бот, опрос Kufar и отправка уведомлений."""

from __future__ import annotations

import asyncio
import fcntl
import logging
import signal
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path

import aiohttp
from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import BotCommand

from .config import Settings, load_settings
from .db import Database
from .handlers import admin, user
from .kufar import KufarClient
from .matcher import Matcher
from .notifier import Notifier
from .poller import Poller

logger = logging.getLogger(__name__)


def setup_logging(level: str) -> None:
    Path("logs").mkdir(exist_ok=True)
    logging.basicConfig(
        level=getattr(logging, level, logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
        handlers=[
            logging.StreamHandler(sys.stdout),
            RotatingFileHandler("logs/bot.log", maxBytes=2 * 1024 * 1024, backupCount=3),
        ],
    )
    logging.getLogger("aiogram.event").setLevel(logging.WARNING)


def acquire_lock(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    handle = path.open("w")
    try:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        handle.close()
        raise SystemExit("Another bot instance is already running")
    return handle


async def health_loop(db: Database, notifier: Notifier, poller: Poller) -> None:
    while True:
        await asyncio.sleep(60)
        logger.info(
            "health: sources=%s rate=%.2f rps cooldown=%.0fs requests=%s 429=%s "
            "detected=%s sent=%s queue=%s errors=%s",
            poller.source_count,
            poller.budget.rate,
            poller.budget.cooldown_left,
            poller.budget.stats.requests,
            poller.budget.stats.rate_limited,
            poller.detected,
            notifier.stats.sent,
            notifier.queue_size,
            notifier.stats.errors,
        )


async def run() -> None:
    settings = load_settings()
    setup_logging(settings.log_level)
    lock = acquire_lock(settings.db_path.with_suffix(".lock"))

    db = Database(settings.db_path)
    await db.connect()

    timeout = aiohttp.ClientTimeout(total=settings.http_timeout, connect=3)
    session = aiohttp.ClientSession(
        timeout=timeout,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
            "Accept": "application/json",
            "Accept-Language": "ru-RU,ru;q=0.9",
        },
    )
    client = KufarClient(session)
    matcher = Matcher()

    bot = Bot(token=settings.bot_token, default=DefaultBotProperties(parse_mode="HTML"))
    notifier = Notifier(bot, db, settings)
    poller = Poller(client, db, matcher, notifier, settings)

    await notifier.start()
    await poller.start()
    health = asyncio.create_task(health_loop(db, notifier, poller))

    dp = Dispatcher(storage=MemoryStorage())
    dp.include_router(admin.router)
    dp.include_router(user.router)

    async def on_startup() -> None:
        await bot.set_my_commands(
            [
                BotCommand(command="start", description="Меню"),
                BotCommand(command="filters", description="Мои подписки"),
                BotCommand(command="help", description="Помощь"),
                BotCommand(command="ping", description="Проверка"),
            ]
        )

    dp.startup.register(on_startup)

    try:
        await dp.start_polling(
            bot,
            db=db,
            settings=settings,
            matcher=matcher,
            notifier=notifier,
            poller=poller,
            client=client,
        )
    finally:
        health.cancel()
        await poller.stop()
        await notifier.stop()
        await session.close()
        await bot.session.close()
        await db.close()
        lock.close()


def main() -> None:
    try:
        asyncio.run(run())
    except (KeyboardInterrupt, SystemExit):
        pass
    except Exception:
        logging.exception("bot crashed")
        raise


if __name__ == "__main__":
    main()
