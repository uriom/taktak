import asyncio
from pathlib import Path

import pytest

from bot.config import Settings
from bot.db import Database
from bot.kufar import Ad, SearchResult
from bot.matcher import Matcher
from bot.notifier import Notifier
from bot.poller import Poller


class FakeBot:
    def __init__(self) -> None:
        self.messages: list[tuple[int, str]] = []
        self.photos: list[tuple[int, str]] = []

    async def send_message(self, chat_id: int, text: str, **kwargs) -> None:
        self.messages.append((chat_id, text))

    async def send_photo(self, chat_id: int, photo: str, **kwargs) -> None:
        self.photos.append((chat_id, photo))


class FakeClient:
    def __init__(self, ads: list[Ad]) -> None:
        self.ads = ads

    async def search(self, category_id, region_id=0, *, size=10, etag=None):
        return SearchResult(self.ads)


@pytest.fixture
async def db(tmp_path):
    database = Database(tmp_path / "flow.db")
    await database.connect()
    yield database
    await database.close()


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        bot_token="1:test",
        admin_ids=(1,),
        db_path=Path(tmp_path / "flow.db"),
        whitelist_only=True,
        poll_interval_ms=1000,
        start_rps=10.0,
        min_rps=0.5,
        max_rps=10.0,
        cooldown_s=60,
        forbidden_cooldown_s=900,
        rate_increase_s=600,
        tail_enabled=False,
        tail_interval_ms=400,
        http_timeout=5,
        max_filters_per_user=10,
        tg_rate_global=100,
        tg_rate_per_chat=0.0,
        log_level="INFO",
    )


def make_ad(ad_id: str, *, image: str | None) -> Ad:
    return Ad(
        ad_id=ad_id,
        subject=f"PlayStation {ad_id}",
        price_byn=100000,
        price_text="1 000 р.",
        category_id="5040",
        region_id=7,
        city="Ленинский",
        list_time=None,
        url=f"https://www.kufar.by/item/{ad_id}",
        image_url=image,
        body="",
        is_company=False,
        condition="used",
        has_delivery=False,
    )


async def _drain(notifier: Notifier, timeout: float = 2.0) -> None:
    await asyncio.sleep(0.05)
    for _ in range(int(timeout / 0.05)):
        if notifier.queue_size == 0:
            return
        await asyncio.sleep(0.05)


async def test_ad_with_filter_reaches_user(db, settings):
    await db.ensure_user(10, None, 10)
    await db.add_filter(
        10,
        category_id="5040",
        keywords="playstation",
        region_id=7,
        city="Минск",
        price_min=0,
        price_max=0,
    )
    matcher = Matcher()
    matcher.rebuild(await db.active_filters())

    bot = FakeBot()
    notifier = Notifier(bot, db, settings)
    await notifier.start()
    try:
        ads = [make_ad("1", image="https://rms.kufar.by/v1/gallery/a.jpg"), make_ad("2", image=None)]
        poller = Poller(FakeClient(ads), db, matcher, notifier, settings)
        await poller.refresh_sources()
        state = next(iter(poller._states.values()))
        await poller._poll_once(state)
        await _drain(notifier)
    finally:
        await notifier.stop()

    assert poller.detected == 2
    assert poller.matched == 2
    assert len(bot.messages) == 2
    assert {chat for chat, _ in bot.messages} == {10}
    # фото только у объявления с картинкой
    assert len(bot.photos) == 1


async def test_send_photos_false_disables_photo(db, settings):
    await db.ensure_user(11, None, 10)
    await db.add_filter(
        11,
        category_id="5040",
        keywords="",
        region_id=0,
        city="",
        price_min=0,
        price_max=0,
        send_photos=False,
    )
    matcher = Matcher()
    matcher.rebuild(await db.active_filters())

    bot = FakeBot()
    notifier = Notifier(bot, db, settings)
    await notifier.start()
    try:
        poller = Poller(
            FakeClient([make_ad("3", image="https://rms.kufar.by/v1/gallery/b.jpg")]),
            db,
            matcher,
            notifier,
            settings,
        )
        await poller.refresh_sources()
        await poller._poll_once(next(iter(poller._states.values())))
        await _drain(notifier)
    finally:
        await notifier.stop()

    assert len(bot.messages) == 1
    assert bot.photos == []
