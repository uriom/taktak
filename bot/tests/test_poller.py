from pathlib import Path

import pytest

from bot.config import Settings
from bot.db import Database
from bot.kufar import Ad
from bot.matcher import Matcher
from bot.poller import Poller


class FakeNotifier:
    def __init__(self) -> None:
        self.items: list[tuple[int, str, int]] = []

    async def enqueue(self, user_id: int, ad: Ad, filter_id: int) -> None:
        self.items.append((user_id, ad.ad_id, filter_id))


@pytest.fixture
async def db(tmp_path):
    database = Database(tmp_path / "test.db")
    await database.connect()
    yield database
    await database.close()


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        bot_token="123:test",
        admin_ids=(1,),
        db_path=Path(tmp_path / "test.db"),
        whitelist_only=True,
        poll_interval_ms=500,
        safety_interval_s=0,
        max_rps=4,
        tail_enabled=False,
        tail_interval_ms=400,
        http_timeout=5,
        max_filters_per_user=10,
        tg_rate_global=25,
        tg_rate_per_chat=1.0,
        log_level="INFO",
    )


def make_ad(**overrides) -> Ad:
    base = dict(
        ad_id="1101920187",
        subject="iPhone 13 Pro",
        price_byn=50000,
        price_text="500 р.",
        category_id="17010",
        region_id=7,
        city="Минск",
        list_time=None,
        url="https://www.kufar.by/item/1101920187",
        image_url="https://rms.kufar.by/v1/gallery/a.jpg",
        body="",
        is_company=False,
        condition="used",
        has_delivery=False,
    )
    base.update(overrides)
    return Ad(**base)


async def test_handle_dedupes_and_claims_once(db, settings):
    await db.ensure_user(10, None, 10)
    await db.ensure_user(11, None, 10)
    filter_one = await db.add_filter(
        10, category_id="17010", keywords="iphone", region_id=0,
        city="", price_min=0, price_max=0,
    )
    filter_two = await db.add_filter(
        11, category_id="17010", keywords="iphone", region_id=0,
        city="", price_min=0, price_max=0,
    )

    matcher = Matcher()
    matcher.rebuild(await db.active_filters())
    notifier = FakeNotifier()
    poller = Poller(client=None, db=db, matcher=matcher, notifier=notifier, settings=settings)

    ad = make_ad()
    await poller.handle(ad)
    await poller.handle(ad)  # повторно — не должно быть новых уведомлений

    assert sorted(notifier.items) == [
        (10, "1101920187", filter_one),
        (11, "1101920187", filter_two),
    ]
    assert poller.detected == 1
    assert poller.matched == 2
    assert await db.ad_count() == 1
