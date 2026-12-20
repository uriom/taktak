# Kufar notifier bot

Бот присылает новые объявления Kufar по фильтрам. Переписан с нуля вместо
`uriom/rtyurer`: вместо HTML-страниц и полного перебора БД — публичный JSON API,
дельта по `ad_id`, очередь отправки и метрики.

## Быстрый старт

```bash
cd /path/to/taktak
python3 -m venv .venv
.venv/bin/pip install -r bot/requirements.txt

cp bot/.env.example bot/.env
# впишите BOT_TOKEN и ADMIN_IDS

.venv/bin/python -m bot
```

База создаётся сама в `bot/data/kufar.db`. Логи — в `logs/bot.log` и stdout.

## Переменные окружения

| Переменная | По умолчанию | Смысл |
|---|---|---|
| `BOT_TOKEN` | — | токен от @BotFather |
| `ADMIN_IDS` | пусто | id админов через запятую |
| `WHITELIST_ONLY` | `1` | пускать только тех, кого добавил админ |
| `DB_PATH` | `bot/data/kufar.db` | путь к SQLite |
| `POLL_INTERVAL_MS` | `500` | интервал опроса одного источника |
| `SAFETY_INTERVAL_S` | `5` | страховочный опрос широкой страницей (`0` — выкл.) |
| `MAX_RPS` | `4` | общий лимит запросов к API |
| `TAIL_ENABLED` | `0` | хвост по ID (второй канал) |
| `TAIL_INTERVAL_MS` | `400` | шаг хвоста |
| `HTTP_TIMEOUT` | `6` | таймаут запроса, с |
| `MAX_FILTERS_PER_USER` | `10` | лимит подписок по умолчанию |
| `TG_RATE_GLOBAL` | `25` | сообщений в секунду на всех |
| `TG_RATE_PER_CHAT` | `1.0` | секунд между сообщениями в один чат |
| `LOG_LEVEL` | `INFO` | уровень логов |

## Команды

Пользователь:

- `/start` — меню;
- `/filters` — мои подписки (пауза/удаление);
- `/cancel` — прервать мастер;
- `/help`, `/ping`.

Админ:

- `/admin` — панель: статистика, пользователи, источники, здоровье;
- `/allow <id>`, `/deny <id>` — белый список;
- `/limit <id> <n>` — лимит подписок;
- `/stats` — сводка.

## Как достигается низкая задержка

1. **Горячий опрос** узкого запроса (`cat` + `rgn`, `size=5`, `sort=lst.d`) каждые
   `POLL_INTERVAL_MS`. Новые `ad_id` сравниваются с памятью и БД.
2. **Страховочный опрос** `size=50` раз в `SAFETY_INTERVAL_S` — ловит всплески.
3. **Дельта, а не сканы**: матчатся только новые объявления; в БД не выполняется
   `SELECT` по всем объявлениям на каждый цикл.
4. **Текст сразу**, фото — отдельным сообщением и отдельным воркером.
5. **Очередь и лимитеры** на отправку: 25/с глобально, 1/с в чат.
6. **Опциональный хвост по ID** (`TAIL_ENABLED=1`): проверяет `head+1` через
   `search-api/v2/item/{id}/rendered`, 404 откладывает на 30 с. Это второй,
   независимый от выдачи канал.

Источники не задаются вручную: бот сам держит по одному опросу на каждую пару
«категория + регион», которая нужна активным фильтрам. Админ может поставить
любой источник на паузу.

## Структура

```
bot/
  main.py        запуск, graceful shutdown, health-лог
  config.py      настройки из env
  db.py          SQLite: users, filters, sources, ads, seen, meta
  kufar.py       клиент API, разбор объявлений, категории и регионы
  matcher.py     компиляция фильтров и матчинг в памяти
  poller.py      опрос источников, страховка, хвост по ID
  notifier.py    очередь, лимиты, текст + фото
  handlers/      пользовательские и админские сценарии
  deploy/        systemd-юнит
  tests/         pytest
```

## Тесты

```bash
cd bot
../.venv/bin/python -m pytest -q
```

## Деплой

```bash
sudo useradd -r -s /usr/sbin/nologin kufar
sudo rsync -a ./ /opt/kufar-bot/
sudo -u kufar python3 -m venv /opt/kufar-bot/.venv
sudo -u kufar /opt/kufar-bot/.venv/bin/pip install -r /opt/kufar-bot/bot/requirements.txt
sudo cp bot/deploy/kufar-bot.service /etc/systemd/system/
sudo systemctl enable --now kufar-bot
```

Юнит ограничивает память 256 МБ; на VPS 1 ГБ бот с SQLite живёт спокойно.

## Границы

- Модерация Kufar закрыта: объявление видно только после публикации, «поймать
  раньше» нельзя.
- `list_time` обновляется при поднятии — старые объявления могут выглядеть новыми,
  поэтому дедуп идёт по `ad_id`, а не по времени.
- Частый опрос — риск 429/бана; `MAX_RPS` и интервалы лучше не задирать без
  замеров. `robots.txt` и правила площадки ограничивают автоматизированный сбор.
- Бот не хранит чужие объявления дольше 14 дней и не перепубликует их.
