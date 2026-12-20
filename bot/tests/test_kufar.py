from bot.kufar import parse_ad


SAMPLE = {
    "ad_id": 1101920187,
    "ad_link": "https://www.kufar.by/item/1101920187",
    "subject": "Айфон 13 про (ОБМЕН)",
    "price_byn": "0",
    "category": "17010",
    "company_ad": False,
    "list_time": "2026-12-20T18:21:41Z",
    "ad_parameters": [
        {"p": "category", "v": 17010, "vl": "Мобильные телефоны"},
        {"p": "region", "v": 7, "vl": "Минск"},
        {"p": "area", "v": "27", "vl": "Ленинский"},
        {"p": "remuneration_type", "v": "1", "vl": "Цена"},
        {"p": "condition", "v": "1", "vl": "Б/у"},
        {"p": "delivery_enabled", "v": True},
    ],
    "images": [{"path": "adim1/abc.jpg"}],
}


def test_parse_basic_fields():
    ad = parse_ad(SAMPLE)
    assert ad is not None
    assert ad.ad_id == "1101920187"
    assert ad.subject == "Айфон 13 про (ОБМЕН)"
    assert ad.price_byn == 0
    assert ad.price_text == "Договорная"
    assert ad.category_id == "17010"
    assert ad.region_id == 7
    assert ad.city == "Ленинский"
    assert ad.condition == "used"
    assert ad.has_delivery is True
    assert ad.image_url.endswith("adim1/abc.jpg")
    assert ad.list_time_iso == "2026-12-20T18:21:41+00:00"


def test_price_formatting():
    ad = parse_ad({**SAMPLE, "price_byn": "1234500"})
    assert ad is not None
    assert ad.price_byn == 1234500
    assert ad.price_text == "12 345 р."


def test_price_with_kopecks():
    ad = parse_ad({**SAMPLE, "price_byn": "3999"})
    assert ad is not None
    assert ad.price_text == "39,99 р."


def test_free_price():
    raw = {
        **SAMPLE,
        "price_byn": "0",
        "ad_parameters": [
            {"p": "region", "v": 7},
            {"p": "remuneration_type", "v": "2"},
        ],
    }
    ad = parse_ad(raw)
    assert ad is not None
    assert ad.price_text == "Бесплатно"


def test_missing_id_returns_none():
    assert parse_ad({"subject": "без id"}) is None
