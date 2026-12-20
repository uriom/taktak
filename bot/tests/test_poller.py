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
        poll_interval_ms=1000,
        min_interval_ms=400,
        max_interval_ms=5000,
        start_rps=1.0,
        min_rps=0.5,
        max_rps=3.0,
        cooldown_s=60,
        forbidden_cooldown_s=900,
        rate_increase_s=600,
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


class FakeClient:
    def __init__(self, ads=None, error=None) -> None:
        self.ads = ads or []
        self.error = error
        self.calls = 0

    async def search(self, category_id, region_id=0, *, size=10, etag=None):
        from bot.kufar import SearchResult

        self.calls += 1
        if self.error is not None:
            raise self.error
        return SearchResult(self.ads)


async def test_interval_speeds_up_on_new_ads_and_slows_when_empty(db, settings):
    from bot.kufar import SearchResult
    from bot.poller import SourceState

    matcher = Matcher()
    matcher.rebuild([])
    poller = Poller(
        client=FakeClient([make_ad()]), db=db, matcher=matcher,
        notifier=FakeNotifier(), settings=settings,
    )
    state = SourceState(row_id=1, category_id="17010", region_id=0, interval=1.0)

    await poller._poll_once(state)
    assert state.interval == pytest.approx(0.7)
    assert state.hits == 1

    poller._client = FakeClient([])
    await poller._poll_once(state)
    assert state.interval == pytest.approx(0.875)

    assert isinstance(SearchResult([]), SearchResult)


async def test_rate_limit_slows_source_and_budget(db, settings):
    from bot.kufar import KufarRateLimited
    from bot.poller import SourceState

    poller = Poller(
        client=FakeClient(error=KufarRateLimited(120)),
        db=db, matcher=Matcher(), notifier=FakeNotifier(), settings=settings,
    )
    state = SourceState(row_id=1, category_id="17010", region_id=0, interval=1.0)

    await poller._poll_once(state)
    assert state.last_error == "429"
    assert state.interval == pytest.approx(2.0)
    assert poller.budget.rate == 0.5
    assert poller.budget.cooldown_left > 0
