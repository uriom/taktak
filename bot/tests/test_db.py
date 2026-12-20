import pytest

from bot.db import Database


@pytest.fixture
async def db(tmp_path):
    database = Database(tmp_path / "test.db")
    await database.connect()
    yield database
    await database.close()


async def test_user_and_filter_crud(db):
    await db.ensure_user(42, "tester", 5)
    assert (await db.get_user(42))["filter_limit"] == 5

    filter_id = await db.add_filter(
        42,
        category_id="17010",
        keywords="iphone",
        region_id=7,
        city="Минск",
        price_min=100,
        price_max=500,
    )
    assert await db.filter_count(42) == 1

    row = await db.get_filter(filter_id)
    assert row is not None and row["keywords"] == "iphone"
    assert await db.toggle_filter(filter_id) is False
    assert await db.active_filters() == []

    await db.delete_filter(filter_id)
    assert await db.filter_count(42) == 0


async def test_claim_is_unique_per_user_and_ad(db):
    await db.ensure_user(1, None, 10)
    await db.ensure_user(2, None, 10)

    assert await db.claim(1, "100", 1) is True
    assert await db.claim(1, "100", 2) is False
    assert await db.claim(2, "100", 1) is True

    await db.unclaim(1, "100")
    assert await db.claim(1, "100", 3) is True


async def test_sources_are_unique(db):
    await db.ensure_source("17010", 7)
    await db.ensure_source("17010", 7)
    await db.ensure_source("1010", 0)
    sources = await db.sources()
    assert len(sources) == 2

    source_id = sources[0]["id"]
    assert await db.toggle_source(source_id) is False
    assert len(await db.sources(active_only=True)) == 1


async def test_meta_roundtrip(db):
    assert await db.meta_get("tail_head") is None
    await db.meta_set("tail_head", "1101920187")
    assert await db.meta_get("tail_head") == "1101920187"
    await db.meta_set("tail_head", "1101920188")
    assert await db.meta_get("tail_head") == "1101920188"


async def test_migration_adds_send_photos(tmp_path):
    import sqlite3

    from bot.db import Database

    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.execute(
        "CREATE TABLE filters (id INTEGER PRIMARY KEY, user_id INTEGER, category_id TEXT,"
        " keywords TEXT, region_id INTEGER, city TEXT, price_min INTEGER, price_max INTEGER,"
        " condition TEXT, with_photo INTEGER, delivery_only INTEGER, is_active INTEGER)"
    )
    conn.commit()
    conn.close()

    database = Database(path)
    await database.connect()
    try:
        cursor = await database.db.execute("PRAGMA table_info(filters)")
        columns = {row["name"] for row in await cursor.fetchall()}
        assert "send_photos" in columns
    finally:
        await database.close()
