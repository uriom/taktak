"""Админка: статистика, пользователи, источники, диагностика."""

from __future__ import annotations

import html
import time

from aiogram import F, Router
from aiogram.filters import Command, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from ..config import Settings
from ..db import Database
from ..kufar import CATEGORIES, REGIONS, KufarClient, KufarError
from ..notifier import Notifier
from ..poller import Poller
from .common import category_name, is_admin

router = Router(name="admin")


class AddSource(StatesGroup):
    category = State()
    region = State()


def admin_menu() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="📊 Статистика", callback_data="admin:stats"),
                InlineKeyboardButton(text="👥 Пользователи", callback_data="admin:users"),
            ],
            [
                InlineKeyboardButton(text="📡 Источники", callback_data="admin:sources"),
                InlineKeyboardButton(text="🔍 Диагностика", callback_data="admin:diag"),
            ],
        ]
    )


@router.message(Command("admin"))
async def cmd_admin(message: Message, settings: Settings) -> None:
    if not is_admin(message.from_user, settings):
        return
    await message.answer("<b>Админка</b>", reply_markup=admin_menu())


@router.message(Command("stats"))
async def cmd_stats(
    message: Message, settings: Settings, db: Database, notifier: Notifier, poller: Poller
) -> None:
    if not is_admin(message.from_user, settings):
        return
    await send_stats(message, db, notifier, poller)


@router.callback_query(F.data == "admin:stats")
async def cb_stats(
    callback: CallbackQuery, settings: Settings, db: Database, notifier: Notifier, poller: Poller
) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await callback.answer()
    await send_stats(callback.message, db, notifier, poller)


async def send_stats(message: Message, db: Database, notifier: Notifier, poller: Poller) -> None:
    users = await db.user_count()
    filters = await db.filter_count()
    ads = await db.ad_count()
    sources = len(await db.sources(active_only=True))
    stats = notifier.stats
    text = (
        "<b>Статистика</b>\n\n"
        f"Пользователей: {users}\n"
        f"Подписок: {filters} (в матчере: {poller.matcher_size})\n"
        f"Объявлений в БД: {ads}\n"
        f"Активных источников: {sources}\n"
        f"Поймано объявлений: {poller.detected}\n"
        f"Совпадений: {poller.matched}\n"
        f"Отправлено: {stats.sent}\n"
        f"Фото: {stats.photos}\n"
        f"Ошибок: {stats.errors}\n"
        f"Очередь: {notifier.queue_size}\n\n"
        f"<b>Темп</b>\n"
        f"Скорость: {poller.budget.rate:.2f} rps\n"
        f"Запросов: {poller.budget.stats.requests}\n"
        f"429: {poller.budget.stats.rate_limited}, 403: {poller.budget.stats.forbidden}\n"
        f"Пауза: {poller.budget.cooldown_left:.0f} с"
    )
    if stats.last_error:
        text += f"\nПоследняя ошибка: <code>{html.escape(stats.last_error[:200])}</code>"
    await message.answer(text, reply_markup=admin_menu())


@router.callback_query(F.data == "admin:diag")
async def cb_diag(
    callback: CallbackQuery,
    settings: Settings,
    db: Database,
    poller: Poller,
    notifier: Notifier,
) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await callback.answer()

    lines = ["<b>Диагностика</b>"]
    lines.append(
        f"Источников: {poller.source_count} (активных в БД: "
        f"{len(await db.sources(active_only=True))})"
    )
    lines.append(f"Фильтров в матчере: {poller.matcher_size}")
    lines.append(f"Скорость: {poller.budget.rate:.2f} rps, пауза {poller.budget.cooldown_left:.0f} с")
    idle = int(time.time() - poller.last_ad_at) if poller.last_ad_at else None
    lines.append(f"Последнее объявление: {'—' if idle is None else f'{idle} с назад'}")
    lines.append(f"Очередь отправки: {notifier.queue_size}, отправлено: {notifier.stats.sent}")

    sources = await db.sources(active_only=True)
    if sources:
        lines.append("\n<b>Источники</b>")
        for row in sources[:10]:
            name = category_name(str(row["category_id"]))
            region = REGIONS.get(int(row["region_id"] or 0), "вся Беларусь")
            lines.append(
                f"• {html.escape(name)} / {html.escape(region)}: "
                f"{row['last_polled_at'] or '—'}"
                + (f" ⚠️ {html.escape(str(row['last_error'])[:60])}" if row["last_error"] else "")
            )

    ads = await db.last_ads(5)
    if ads:
        lines.append("\n<b>Последние объявления</b>")
        for row in ads:
            lines.append(
                f"• {html.escape(str(row['subject'])[:50])} — "
                f"{int(row['price_byn'] or 0) // 100} р."
            )

    lines.append("\nЛоги: <code>logs/bot.log</code>")
    await callback.message.answer("\n".join(lines), reply_markup=admin_menu())


@router.callback_query(F.data == "admin:users")
async def cb_users(callback: CallbackQuery, settings: Settings, db: Database) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await callback.answer()
    users = await db.all_users(30)
    if not users:
        await callback.message.answer("Пользователей нет.", reply_markup=admin_menu())
        return
    for row in users:
        status = "🚫" if row["blocked"] else ("✅" if row["allowed"] else "⛔")
        username = f"@{row['username']}" if row["username"] else "—"
        filters = await db.filter_count(int(row["id"]))
        text = (
            f"{status} <code>{row['id']}</code> {html.escape(username)}\n"
            f"лимит: {row['filter_limit']}, подписок: {filters}"
        )
        keyboard = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text="Разблокировать" if row["blocked"] else "Заблокировать",
                        callback_data=f"ab:{row['id']}",
                    ),
                    InlineKeyboardButton(text="Фильтры", callback_data=f"auf:{row['id']}"),
                ]
            ]
        )
        await callback.message.answer(text, reply_markup=keyboard)


@router.callback_query(F.data.startswith("ab:"))
async def cb_block(callback: CallbackQuery, settings: Settings, db: Database) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    user_id = int(callback.data.split(":", 1)[1])
    row = await db.get_user(user_id)
    if row is None:
        await callback.answer("Нет такого", show_alert=True)
        return
    await db.set_blocked(user_id, not bool(row["blocked"]))
    await callback.answer("Готово")
    await callback.message.answer("Статус обновлён.", reply_markup=admin_menu())


@router.callback_query(F.data.startswith("auf:"))
async def cb_user_filters(callback: CallbackQuery, settings: Settings, db: Database) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    user_id = int(callback.data.split(":", 1)[1])
    filters = await db.user_filters(user_id)
    if not filters:
        await callback.answer("Фильтров нет", show_alert=True)
        return
    await callback.answer()
    lines = [f"<b>Фильтры {user_id}</b>"]
    for row in filters:
        lines.append(
            f"#{row['id']} {html.escape(category_name(str(row['category_id'])))}"
            f" · {html.escape(str(row['keywords'])[:30] or '—')}"
            f" · {'вкл' if row['is_active'] else 'пауза'}"
        )
    await callback.message.answer("\n".join(lines))
    await callback.message.answer(
        "Удалить все фильтры пользователя?",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="Удалить все", callback_data=f"aufdel:{user_id}")]
            ]
        ),
    )


@router.callback_query(F.data.startswith("aufdel:"))
async def cb_user_filters_delete(
    callback: CallbackQuery, settings: Settings, db: Database
) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    user_id = int(callback.data.split(":", 1)[1])
    for row in await db.user_filters(user_id):
        await db.delete_filter(int(row["id"]))
    await callback.answer("Удалено")
    await callback.message.answer("Все фильтры пользователя удалены.", reply_markup=admin_menu())


@router.callback_query(F.data == "admin:sources")
async def cb_sources(callback: CallbackQuery, settings: Settings, db: Database) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await callback.answer()
    for row in await db.sources():
        state = "✅" if row["is_active"] else "⏸"
        region = REGIONS.get(int(row["region_id"] or 0), "вся Беларусь")
        error = f"\n⚠️ {html.escape(str(row['last_error'])[:120])}" if row["last_error"] else ""
        text = (
            f"{state} #{row['id']} {html.escape(category_name(str(row['category_id'])))}"
            f" · {html.escape(region)}\n"
            f"последний опрос: {row['last_polled_at'] or '—'}{error}"
        )
        keyboard = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text="Выключить" if row["is_active"] else "Включить",
                        callback_data=f"as:{row['id']}",
                    ),
                    InlineKeyboardButton(text="Удалить", callback_data=f"asd:{row['id']}"),
                ]
            ]
        )
        await callback.message.answer(text, reply_markup=keyboard)
    await callback.message.answer(
        "Добавить источник:",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="➕ Источник", callback_data="admin:add_source")]
            ]
        ),
    )


@router.callback_query(F.data.startswith("as:"))
async def cb_toggle_source(
    callback: CallbackQuery, settings: Settings, db: Database, poller: Poller
) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    source_id = int(callback.data.split(":", 1)[1])
    active = await db.toggle_source(source_id)
    await poller.refresh_sources()
    await callback.answer("Включён" if active else "Выключен")
    await callback.message.answer(
        f"Источник #{source_id}: {'✅ включён' if active else '⏸ выключен'}."
    )


@router.callback_query(F.data.startswith("asd:"))
async def cb_delete_source(
    callback: CallbackQuery, settings: Settings, db: Database, poller: Poller
) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    source_id = int(callback.data.split(":", 1)[1])
    await db.delete_source(source_id)
    await poller.refresh_sources()
    await callback.answer("Удалён")
    await callback.message.answer("Источник удалён.")


@router.callback_query(F.data == "admin:add_source")
async def cb_add_source(callback: CallbackQuery, settings: Settings, state: FSMContext) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await callback.answer()
    await state.set_state(AddSource.category)
    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for category_id, title in CATEGORIES.items():
        row.append(InlineKeyboardButton(text=title, callback_data=f"asrc:cat:{category_id}"))
        if len(row) == 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    await callback.message.answer(
        "Категория нового источника:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows)
    )


@router.callback_query(StateFilter(AddSource.category), F.data.startswith("asrc:cat:"))
async def cb_add_source_category(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.update_data(category_id=callback.data.split(":")[2])
    await state.set_state(AddSource.region)
    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for region_id, title in REGIONS.items():
        row.append(InlineKeyboardButton(text=title, callback_data=f"asrc:reg:{region_id}"))
        if len(row) == 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    rows.append([InlineKeyboardButton(text="Вся Беларусь", callback_data="asrc:reg:0")])
    await callback.message.answer(
        "Регион:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows)
    )


@router.callback_query(StateFilter(AddSource.region), F.data.startswith("asrc:reg:"))
async def cb_add_source_region(
    callback: CallbackQuery,
    state: FSMContext,
    db: Database,
    poller: Poller,
    settings: Settings,
) -> None:
    await callback.answer()
    if not is_admin(callback.from_user, settings):
        return
    data = await state.get_data()
    region_id = int(callback.data.split(":")[2])
    await db.ensure_source(str(data.get("category_id", "")), region_id)
    await poller.refresh_sources()
    await state.clear()
    await callback.message.answer("✅ Источник добавлен", reply_markup=admin_menu())


@router.message(Command("find"))
async def cmd_find(
    message: Message, settings: Settings, client: KufarClient
) -> None:
    if not is_admin(message.from_user, settings):
        return
    parts = (message.text or "").split()
    if len(parts) != 2 or not parts[1].isdigit():
        await message.answer("Использование: /find <ad_id>")
        return
    try:
        ad = await client.item(parts[1])
    except KufarError as exc:
        await message.answer(f"Ошибка API: {html.escape(str(exc))}")
        return
    if ad is None:
        await message.answer("Объявление не найдено (404 или ещё не опубликовано).")
        return
    await message.answer(
        f"<b>{html.escape(ad.subject)}</b>\n"
        f"Цена: {html.escape(ad.price_text)}\n"
        f"Категория: {html.escape(category_name(ad.category_id))}\n"
        f"Регион: {html.escape(ad.region_name)} / {html.escape(ad.city)}\n"
        f"list_time: {ad.list_time_iso}\n"
        f"{html.escape(ad.url)}"
    )


@router.message(Command("allow"))
async def cmd_allow(message: Message, settings: Settings, db: Database) -> None:
    if not is_admin(message.from_user, settings):
        return
    parts = (message.text or "").split()
    if len(parts) != 2 or not parts[1].lstrip("-").isdigit():
        await message.answer("Использование: /allow <user_id>")
        return
    user_id = int(parts[1])
    await db.ensure_user(user_id, None, settings.max_filters_per_user)
    await db.set_allowed(user_id, True)
    await db.set_blocked(user_id, False)
    await message.answer(f"Пользователь {user_id} допущен.")


@router.message(Command("deny"))
async def cmd_deny(message: Message, settings: Settings, db: Database) -> None:
    if not is_admin(message.from_user, settings):
        return
    parts = (message.text or "").split()
    if len(parts) != 2 or not parts[1].lstrip("-").isdigit():
        await message.answer("Использование: /deny <user_id>")
        return
    await db.set_allowed(int(parts[1]), False)
    await message.answer("Доступ закрыт.")


@router.message(Command("limit"))
async def cmd_limit(message: Message, settings: Settings, db: Database) -> None:
    if not is_admin(message.from_user, settings):
        return
    parts = (message.text or "").split()
    if len(parts) != 3 or not parts[1].lstrip("-").isdigit() or not parts[2].isdigit():
        await message.answer("Использование: /limit <user_id> <n>")
        return
    await db.ensure_user(int(parts[1]), None, settings.max_filters_per_user)
    await db.set_filter_limit(int(parts[1]), int(parts[2]))
    await message.answer("Лимит обновлён.")
