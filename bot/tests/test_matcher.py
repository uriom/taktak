from bot.kufar import Ad
from bot.matcher import Filter, Matcher, normalize, tokenize


def ad(**overrides) -> Ad:
    base = dict(
        ad_id="1",
        subject="iPhone 13 Pro 128GB",
        price_byn=50000,
        price_text="500 р.",
        category_id="17010",
        region_id=7,
        city="Минск",
        list_time=None,
        url="https://www.kufar.by/item/1",
        image_url="https://rms.kufar.by/v1/gallery/a.jpg",
        body="Телефон в хорошем состоянии",
        is_company=False,
        condition="used",
        has_delivery=False,
    )
    base.update(overrides)
    return Ad(**base)


def make_filter(**overrides) -> Filter:
    base = dict(
        id=1,
        user_id=100,
        category_id="17010",
        keywords=(),
        region_id=0,
        city="",
        price_min=0,
        price_max=0,
        condition="all",
        with_photo=False,
        send_photos=True,
        delivery_only=False,
    )
    base.update(overrides)
    return Filter(**base)


def test_normalize_and_tokenize():
    assert normalize("iPhone, Ёлка!") == "iphone елка"
    assert tokenize("iPhone 13") == ("iphone", "13")


def test_matches_keywords_and_price():
    item = make_filter(keywords=("iphone", "13"), price_max=1000)
    assert Matcher.matches(item, ad())


def test_price_rejects_free_ads_when_range_set():
    item = make_filter(price_min=100)
    assert not Matcher.matches(item, ad(price_byn=0))


def test_region_and_city():
    item = make_filter(region_id=7, city="минск")
    assert Matcher.matches(item, ad())
    assert not Matcher.matches(item, ad(region_id=6, city="Витебск"))


def test_condition_and_photo():
    assert Matcher.matches(make_filter(condition="used"), ad(condition="used"))
    assert not Matcher.matches(make_filter(condition="new"), ad(condition="used"))
    assert not Matcher.matches(make_filter(with_photo=True), ad(image_url=""))


def test_category_index():
    matcher = Matcher()
    matcher.rebuild(
        [
            {"id": 1, "user_id": 1, "category_id": "17010", "keywords": "", "region_id": 0,
             "city": "", "price_min": 0, "price_max": 0, "condition": "all",
             "with_photo": 0, "send_photos": 1, "delivery_only": 0},
            {"id": 2, "user_id": 2, "category_id": "1010", "keywords": "", "region_id": 0,
             "city": "", "price_min": 0, "price_max": 0, "condition": "all",
             "with_photo": 0, "send_photos": 1, "delivery_only": 0},
            {"id": 3, "user_id": 3, "category_id": "", "keywords": "iphone", "region_id": 0,
             "city": "", "price_min": 0, "price_max": 0, "condition": "all",
             "with_photo": 0, "send_photos": 1, "delivery_only": 0},
        ]
    )
    matched = matcher.match(ad())
    assert {item.id for item in matched} == {1, 3}


def test_city_matches_region_or_district():
    # В выдаче area — район («Ленинский»), а пользователь пишет «Минск».
    item = make_filter(city="минск", region_id=7)
    assert Matcher.matches(item, ad(city="Ленинский", region_id=7))

    item = make_filter(city="бобруйск", region_id=0)
    assert Matcher.matches(item, ad(city="Бобруйск", region_id=2))
    assert not Matcher.matches(item, ad(city="Минск", region_id=7))
