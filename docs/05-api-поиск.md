# 05. API поиска: параметры и поля

## Запрос

```
GET https://api.kufar.by/search-api/v2/search/rendered-paginated
```

| Параметр | Тип | Описание |
|---|---|---|
| `query` | string | Текст поиска |
| `cat` | int | Код категории (например, `1010` — квартиры) |
| `rgn` | int | Код региона |
| `area` | string | Код города/района |
| `prc` | string | Цена: `r:min,max` |
| `cur` | string | Валюта: `BYR`, `USD`, `EUR`, `RUB` |
| `size` | int | Размер страницы |
| `sort` | string | `lst.d` — по новизне; встречаются `prc.a` / `prc.d` для цены |
| `cursor` | string | Курсор следующей страницы |
| `cmp` | int | `0` — только частные, `1` — только компании (проверено: 439/48/487 при cnd=1) |
| `dle` | int | `1` — только с доставкой |
| `halv` | int | `1` — только с рассрочкой |
| `lang` | string | `ru` / `be` |

✅ Параметры подтверждены ссылками сайта (`?prc=r:…&sort=lst.d&cur=USD&size=30`,
`?dle=1&rgn=all`, `?query=…`) и открытыми клиентами.

## Пример ответа (сокращён, реальные данные)

```json
{
  "ads": [
    {
      "account_id": "O02bKKIMjSHbRIMZXhbd22A",
      "ad_id": 1101914377,
      "ad_link": "https://re.kufar.by/vi/1101914377",
      "list_id": 1101914377,
      "list_time": "2026-12-20T17:17:05Z",
      "message_id": "adid1101914377",
      "subject": "Аренда квартиры",
      "body_short": "С января месяца сдаётся 3х комнатная квартира с мебелью…",
      "category": "1010",
      "type": "let",
      "currency": "BYR",
      "price_byn": "70000",
      "price_usd": "23010",
      "company_ad": false,
      "is_mine": false,
      "phone_hidden": true,
      "paid_services": { "halva": false, "highlight": false, "polepos": false, "ribbons": null },
      "show_parameters": {
        "show_call": false,
        "show_chat": false,
        "show_import_link": false,
        "show_web_shop_link": false
      },
      "images": [
        { "id": "0000", "media_storage": "rms", "path": "adim1/7adabe73-….jpg", "yams_storage": false }
      ],
      "calculator": [
        { "currency": "USD", "price": "23010", "price_per_meter": null },
        { "currency": "EUR", "price": "21503", "price_per_meter": null },
        { "currency": "BYN", "price": "70000", "price_per_meter": null },
        { "currency": "RUB", "price": "1911419", "price_per_meter": null }
      ],
      "account_parameters": [
        { "pl": "Адрес", "p": "address", "v": "Жемчужная ул, 16, Могилёв, Могилёвская область" },
        { "pl": "Имя", "p": "name", "v": "продавец " }
      ],
      "ad_parameters": [
        { "pl": "Тип сделки", "vl": "Долгосрочная аренда", "p": "type", "v": "let", "pu": "typ" },
        { "pl": "Категория", "vl": "Квартиры", "p": "category", "v": 1010, "pu": "cat",
          "g": [{ "gi": 5, "gl": "Главные", "go": 5, "po": 1 }] },
        { "pl": "Комнат", "vl": "3", "p": "rooms", "v": "3", "pu": "rms" },
        { "pl": "Общая площадь, м²", "p": "size", "v": 68, "pu": "st" },
        { "pl": "Ремонт", "vl": "Косметический", "p": "flat_repair", "v": "1", "pu": "flrp" },
        { "pl": "Обустройство быта", "vl": ["Телевизор", "Мебель"], "p": "flat_improvement", "v": [2, 6], "pu": "fli" },
        { "pl": "Регион", "vl": "Могилевская область", "p": "region", "v": 4, "pu": "rgn" },
        { "pl": "Город / Район", "vl": "Могилев", "p": "area", "v": "13", "pu": "ar" },
        { "pl": "Координаты", "p": "coordinates", "v": [30.371186, 53.947929], "pu": "gbx" }
      ]
    }
  ],
  "page_type": "search_page",
  "pagination": { "…": "…" },
  "total": 6548811
}
```

## Поля объявления

| Поле | Тип | Что означает |
|---|---|---|
| `ad_id`, `list_id` | int | Номер объявления |
| `subject` | string | Заголовок (напр. «Аренда квартиры», «Apple 15») |
| `body_short` | string | Начало описания (обрезано) |
| `body` | string/null | Полное описание (часто `null` в выдаче) |
| `category` | string | Числовой код категории |
| `type` | string | `sell` / `let` / `buy` — тип сделки |
| `currency` | string | `BYR` |
| `price_byn`, `price_usd` | string | Цена в копейках |
| `price_byn` = `"0"` | — | Бесплатно/даром; в паре с `remuneration_type: "2"` — «Бесплатно». «Договорная» проверяйте отдельно (может быть 0 или отсутствовать) |
| `remuneration_type` | string | `1` — цена, `2` — бесплатно |
| `company_ad` | bool | Объявление компании |
| `is_mine` | bool | Принадлежит текущему пользователю |
| `phone_hidden` | bool | Телефон скрыт |
| `paid_services` | object | Купленные услуги: `halva`, `highlight`, `polepos`, `ribbons` |
| `show_parameters` | object | Что показывать: звонок, чат, импорт, веб-шоп |
| `images[]` | array | `{id, media_storage, path, yams_storage}` |
| `calculator[]` | array | Пересчёт цены по валютам |
| `account_id` | string | ID продавца |
| `account_parameters[]` | array | Имя, адрес продавца |
| `ad_parameters[]` | array | Характеристики объявления |
| `list_time` | ISO | Время публикации |
| `ad_link` | string | Ссылка на карточку |

## Структура `ad_parameters`

Каждый параметр:

```json
{
  "pl": "Ремонт",              // подпись (label)
  "vl": "Косметический",       // отображаемое значение (value label)
  "p": "flat_repair",          // код параметра
  "v": "1",                    // значение (строка/число/массив)
  "pu": "flrp",                // короткий код
  "g": [{ "gi": 11, "gl": "О квартире", "go": 11, "po": 1 }]  // группа и порядок
}
```

- `g` — группа параметра (`gi` — id, `gl` — название, `go` — порядок группы,
  `po` — порядок параметра внутри группы).
- Если `v` — массив, `vl` — массив подписей (мультивыбор: «Телевизор», «Мебель»).
- Набор параметров зависит от рубрики: для квартиры — комнаты, площадь, этаж,
  ремонт, обустройство; для телефона — производитель, модель, память, SIM.
- В карточке товара именно `ad_parameters` превращаются в блок «Характеристики». ✅

## Изображения

```
https://rms.kufar.by/v1/{variant}/{path}
```

| Variant | Размер/назначение |
|---|---|
| `list_thumbs_2x` | Превью 2x для карточек листинга |
| `prc_thumbs` | Миниатюры галереи |
| `gallery` | Полноразмерные фото |

`path` берётся из `images[].path` (`adim1/uuid.jpg`).

Альтернатива — YAMS:

```
https://yams.kufar.by/api/v1/kufar-ads/images/{id[0:2]}/{id}.jpg?rule=gallery
```

## Курсорная пагинация

Наблюдаемый объект пагинации:

```json
"pagination": {
  "pages": [
    { "label": "self", "num": 1, "token": null },
    { "label": "next", "num": 2, "token": "eyJ0IjoiYWJzIiwiZiI6dHJ1ZSwicCI6MiwicGl0IjoiMjk5NjMxODQifQ==" },
    { "label": "", "num": 3, "token": "eyJ0IjoiYWJzIiwiZiI6dHJ1ZSwicCI6MywicGl0IjoiMjk5NjMxODQifQ==" }
  ]
}
```

- `token` — base64 от JSON `{"t":"abs","f":true,"p":<страница>,"pit":"<id>""}`;
  передаётся как `cursor`.
- Номер страницы в URL — не часть API-контракта; на сайте он используется только
  для отображения.
- Большие `size` (до ~172) применяют для первичной загрузки; на сайте — по 30–43.

## Карточка по ID (лёгкий JSON)

Помимо HTML-страницы `/item/{id}` существует JSON-эндпоинт:

```
GET https://api.kufar.by/search-api/v2/item/{ad_id}/rendered?lang=ru
```

Возвращает `result` с `subject`, `body`, `price_byn`, `ad_parameters`, `images`,
`list_time`, `account_id`, `paid_services` и т.д. Объём — единицы килобайт вместо
сотен килобайт HTML. Это основной способ точечно проверять известные ID
(см. `19-мониторинг-и-сбор-данных.md`, раздел 8.1). На несуществующий или ещё не
опубликованный ID отвечает ошибкой/404 — отличать «нет» от «пока нет» нельзя.

## `list_time` — это не дата первой подачи

`list_time` обновляется при поднятии/переактивации. Старое объявление
(`ad_id` 198253271) в выдаче `lst.d` может иметь `list_time` «только что» и стоять
в топе. Поэтому:

- для «новых объявлений» ориентируйтесь на невиданный `ad_id`, а не на свежий
  `list_time`;
- для истории цен `list_time` — метка последнего изменения выдачи, а не создания.

## Порядок выдачи и платные позиции

Сортировка `lst.d` («по новизне») **не равна** сортировке по `ad_id`: оплаченные
услуги (`paid_services.highlight`, `polepos`, VIP) поднимают объявление выше,
поэтому первым в выдаче может стоять объявление с заметно меньшим `ad_id`.
При мониторинге «самых новых» ориентируйтесь на `list_time` и максимальный
`ad_id` по пачке, а не на первый элемент.

## Практические замечания

1. Цены — в копейках, делите на 100.
2. Пустые параметры вырезайте из запроса — иначе API может вернуть пустую выдачу.
3. Для «Договорной» `price_byn` может быть `"0"` или отсутствовать — проверяйте.
4. Локация: `region` (область) + `area` (город) в `ad_parameters`, а также
   `account_parameters.address` с полным адресом.
5. Для недвижимости ссылки ведут на `re.kufar.by/vi/{id}`, для остальных —
   `www.kufar.by/item/{id}`.
