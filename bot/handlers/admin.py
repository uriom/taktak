"""Админские хендлеры: статистика, пользователи, источники, здоровье."""

from __future__ import annotations

import html
import time

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from ..config import Settings
from ..db import Database
from ..kufar import CATEGORIES, REGIONS
from ..matcher import Matcher
from ..notifier import Notifier
from ..poller import Poller
from .common import category_name, is_admin

router = Router(name="admin")


def admin_menu() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="📊 Статистика", callback_data="admin:stats"),
                InlineKeyboardButton(text="👥 Пользователи", callback_data="admin:users"),
            ],
            [
                InlineKeyboardButton(text="📡 Источники", callback_data="admin:sources"),
                InlineKeyboardButton(text="❤️ Здоровье", callback_data="admin:health"),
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
        f"Подписок: {filters} (в матчере: {poller._matcher.size})\n"
        f"Объявлений в БД: {ads}\n"
        f"Активных источников: {sources}\n"
        f"Поймано объявлений: {poller.detected}\n"
        f"Совпадений: {poller.matched}\n"
        f"Отправлено: {stats.sent}\n"
        f"Фото: {stats.photos}\n"
        f"Ошибок: {stats.errors}\n"
        f"Очередь: {notifier.queue_size}\n\n"
        f"<b>Темп запросов</b>\n"
        f"Скорость: {poller.budget.rate:.2f} rps\n"
        f"Запросов: {poller.budget.stats.requests}\n"
        f"429: {poller.budget.stats.rate_limited}\n"
        f"403: {poller.budget.stats.forbidden}\n"
        f"Пауза: {poller.budget.cooldown_left:.0f} с"
    )
    if stats.last_error:
        text += f"\nПоследняя ошибка: <code>{html.escape(stats.last_error[:200])}</code>"
    await message.answer(text, reply_markup=admin_menu())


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
        text = (
            f"{status} <code>{row['id']}</code> {html.escape(username)}\n"
            f"лимит: {row['filter_limit']}"
        )
        keyboard = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text="Разблокировать" if row["blocked"] else "Заблокировать",
                        callback_data=f"ab:{row['id']}",
                    )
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
                    )
                ]
            ]
        )
        await callback.message.answer(text, reply_markup=keyboard)
    await callback.message.answer("Меню:", reply_markup=admin_menu())


@router.callback_query(F.data.startswith("as:"))
async def cb_toggle_source(
    callback: CallbackQuery, settings: Settings, db: Database
) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    source_id = int(callback.data.split(":", 1)[1])
    active = await db.toggle_source(source_id)
    await callback.answer("Включён" if active else "Выключен")
    await callback.message.answer(
        f"Источник #{source_id}: {'✅ включён' if active else '⏸ выключен'}.\n"
        "Изменение применится после перезапуска бота."
    )


@router.callback_query(F.data == "admin:health")
async def cb_health(
    callback: CallbackQuery, settings: Settings, db: Database, poller: Poller, notifier: Notifier
) -> None:
    if not is_admin(callback.from_user, settings):
        await callback.answer("Нет доступа", show_alert=True)
        return
    await callback.answer()
    sources = await db.sources()
    lines = ["<b>Здоровье</b>"]
    now = time.time()
    for row in sources:
        if not row["is_active"]:
            continue
        last = row["last_polled_at"] or "—"
        lines.append(
            f"• {html.escape(category_name(str(row['category_id'])))}: {last}"
            + (f" ⚠️ {html.escape(str(row['last_error'])[:80])}" if row["last_error"] else "")
        )
    idle = int(now - poller.last_ad_at) if poller.last_ad_at else None
    lines.append(
        f"\nПоследнее объявление: {'—' if idle is None else f'{idle} с назад'}\n"
        f"Очередь: {notifier.queue_size}\n"
        f"Скорость: {poller.budget.rate:.2f} rps\n"
        f"Пауза: {poller.budget.cooldown_left:.0f} с\n"
        f"429: {poller.budget.stats.rate_limited}, 403: {poller.budget.stats.forbidden}"
    )
    await callback.message.answer("\n".join(lines), reply_markup=admin_menu())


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
