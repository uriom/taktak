"""Пользовательские сценарии: меню, мастер подписки, список подписок."""

from __future__ import annotations

import html
import logging
import re

from aiogram import F, Router
from aiogram.filters import Command, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from ..config import Settings
from ..db import Database
from ..kufar import CATEGORIES, REGIONS
from ..matcher import Matcher
from ..poller import Poller
from .common import (
    describe_filter,
    is_allowed,
    price_text,
    refresh_filters,
    region_name,
)

logger = logging.getLogger(__name__)
router = Router(name="user")

HELP_TEXT = (
    "<b>Как это работает</b>\n\n"
    "Бот следит за новыми объявлениями Kufar и присылает подходящие под ваши фильтры.\n\n"
    "• «➕ Подписка» — пошаговый мастер: категория, слова, регион, город,\n"
    "  состояние, фото и цена.\n"
    "• На каждом шаге можно нажать «Пропустить» или вернуться назад.\n"
    "• «📋 Мои подписки» — пауза, удаление, включение.\n"
    "• Уведомления приходят текстом, фото — отдельным сообщением."
)

STEP_TITLES = {
    "category": "1/7. Выберите категорию:",
    "keywords": "2/7. Ключевые слова (например: iphone 13) или «Пропустить».",
    "region": "3/7. Выберите регион:",
    "city": "4/7. Город или район (например: Минск) или «Пропустить».",
    "condition": "5/7. Состояние:",
    "photos": "6/7. Присылать фото?",
    "price": "7/7. Цена в рублях: «100» — от 100, «100-500» — диапазон.",
    "confirm": "Проверьте фильтр:",
}

STATE_BY_STEP = {
    "category": "NewFilter:category",
    "keywords": "NewFilter:keywords",
    "region": "NewFilter:region",
    "city": "NewFilter:city",
    "condition": "NewFilter:condition",
    "photos": "NewFilter:photos",
    "price": "NewFilter:price",
    "confirm": "NewFilter:confirm",
}


class NewFilter(StatesGroup):
    category = State()
    keywords = State()
    region = State()
    city = State()
    condition = State()
    photos = State()
    price = State()
    confirm = State()


def menu_keyboard() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="➕ Подписка", callback_data="menu:new")],
            [InlineKeyboardButton(text="📋 Мои подписки", callback_data="menu:list")],
            [InlineKeyboardButton(text="❓ Помощь", callback_data="menu:help")],
        ]
    )


def _back_row() -> list[InlineKeyboardButton]:
    return [InlineKeyboardButton(text="⬅️ Назад", callback_data="w:back")]


@router.message(Command("start"))
async def cmd_start(message: Message, db: Database, settings: Settings) -> None:
    assert message.from_user is not None
    await db.ensure_user(
        message.from_user.id, message.from_user.username, settings.max_filters_per_user
    )
    if not await is_allowed(db, message.from_user, settings):
        await message.answer("⛔ Доступ к боту ограничен. Напишите администратору.")
        return
    await message.answer(
        "👋 <b>Привет.</b>\n\n"
        "Присылаю новые объявления Kufar по вашим фильтрам.\n"
        "Начните с «➕ Подписка».",
        reply_markup=menu_keyboard(),
    )


@router.message(Command("help"))
async def cmd_help(message: Message) -> None:
    await message.answer(HELP_TEXT, reply_markup=menu_keyboard())


@router.message(Command("ping"))
async def cmd_ping(message: Message) -> None:
    await message.answer("🏓 pong")


@router.message(Command("cancel"))
async def cmd_cancel(message: Message, state: FSMContext) -> None:
    await state.clear()
    await message.answer("Ок, отменил.", reply_markup=menu_keyboard())


@router.callback_query(F.data == "menu:help")
async def cb_help(callback: CallbackQuery) -> None:
    await callback.answer()
    await callback.message.answer(HELP_TEXT, reply_markup=menu_keyboard())


# ---------- мастер ----------


async def _goto(message: Message, state: FSMContext, step: str, *, push: bool = True) -> None:
    data = await state.get_data()
    history: list[str] = list(data.get("history") or [])
    if push:
        if not history or history[-1] != step:
            history.append(step)
    await state.update_data(history=history)
    await state.set_state(STATE_BY_STEP[step])
    await ASK[step](message, state)


async def ask_category(message: Message, state: FSMContext) -> None:
    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for category_id, title in CATEGORIES.items():
        row.append(InlineKeyboardButton(text=title, callback_data=f"w:cat:{category_id}"))
        if len(row) == 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    rows.append([InlineKeyboardButton(text="Любая категория", callback_data="w:cat:any")])
    await message.answer(STEP_TITLES["category"], reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))


async def ask_keywords(message: Message, state: FSMContext) -> None:
    await message.answer(
        STEP_TITLES["keywords"],
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="Пропустить", callback_data="w:skip")],
                _back_row(),
            ]
        ),
    )


async def ask_region(message: Message, state: FSMContext) -> None:
    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for region_id, title in REGIONS.items():
        row.append(InlineKeyboardButton(text=title, callback_data=f"w:reg:{region_id}"))
        if len(row) == 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    rows.append([InlineKeyboardButton(text="Вся Беларусь", callback_data="w:reg:0")])
    rows.append(_back_row())
    await message.answer(STEP_TITLES["region"], reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))


async def ask_city(message: Message, state: FSMContext) -> None:
    await message.answer(
        STEP_TITLES["city"],
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="Пропустить", callback_data="w:skip")],
                _back_row(),
            ]
        ),
    )


async def ask_condition(message: Message, state: FSMContext) -> None:
    await message.answer(
        STEP_TITLES["condition"],
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="Любое", callback_data="w:cond:all")],
                [
                    InlineKeyboardButton(text="Новое", callback_data="w:cond:new"),
                    InlineKeyboardButton(text="Б/у", callback_data="w:cond:used"),
                ],
                _back_row(),
            ]
        ),
    )


async def ask_photos(message: Message, state: FSMContext) -> None:
    await message.answer(
        STEP_TITLES["photos"],
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="Да", callback_data="w:photo:yes"),
                    InlineKeyboardButton(text="Нет", callback_data="w:photo:no"),
                ],
                _back_row(),
            ]
        ),
    )


async def ask_price(message: Message, state: FSMContext) -> None:
    await message.answer(
        STEP_TITLES["price"],
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="Пропустить", callback_data="w:skip")],
                _back_row(),
            ]
        ),
    )


async def ask_confirm(message: Message, state: FSMContext) -> None:
    data = await state.get_data()
    summary = (
        "<b>Новый фильтр</b>\n\n"
        f"Категория: {html.escape(CATEGORIES.get(data.get('category_id', ''), 'любая'))}\n"
        f"Слова: {html.escape(data.get('keywords', '') or '—')}\n"
        f"Регион: {html.escape(region_name(int(data.get('region_id', 0))))}\n"
        f"Город: {html.escape(data.get('city', '') or '—')}\n"
        f"Состояние: {data.get('condition_title', 'любое')}\n"
        f"Фото: {'да' if data.get('send_photos', True) else 'нет'}\n"
        f"Цена: {price_text(int(data.get('price_min', 0)), int(data.get('price_max', 0)))}"
    )
    await message.answer(
        summary,
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="Сохранить", callback_data="w:save")],
                _back_row(),
                [InlineKeyboardButton(text="Отмена", callback_data="w:cancel")],
            ]
        ),
    )


ASK = {
    "category": ask_category,
    "keywords": ask_keywords,
    "region": ask_region,
    "city": ask_city,
    "condition": ask_condition,
    "photos": ask_photos,
    "price": ask_price,
    "confirm": ask_confirm,
}

PREV_STEP = {
    "keywords": "category",
    "region": "keywords",
    "city": "region",
    "condition": "city",
    "photos": "condition",
    "price": "photos",
    "confirm": "price",
}


@router.callback_query(F.data == "menu:new")
async def cb_new(
    callback: CallbackQuery, state: FSMContext, db: Database, settings: Settings
) -> None:
    await callback.answer()
    user = callback.from_user
    if not await is_allowed(db, user, settings):
        return
    row = await db.get_user(user.id)
    limit = int(row["filter_limit"]) if row else settings.max_filters_per_user
    if await db.filter_count(user.id) >= limit:
        await callback.message.answer(f"Достигнут лимит подписок: {limit}. Удалите лишнюю.")
        return

    await state.clear()
    await state.update_data(
        category_id="",
        keywords="",
        region_id=0,
        city="",
        condition="all",
        condition_title="любое",
        send_photos=True,
        price_min=0,
        price_max=0,
        history=[],
    )
    await _goto(callback.message, state, "category")


@router.callback_query(F.data.startswith("w:cat:"))
async def step_category(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    value = callback.data.split(":", 2)[2]
    await state.update_data(category_id="" if value == "any" else value)
    await _goto(callback.message, state, "keywords")


@router.callback_query(F.data == "w:skip")
async def step_skip(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    current = (await state.get_state() or "").split(":")[-1]
    if current == "keywords":
        await state.update_data(keywords="")
        await _goto(callback.message, state, "region")
    elif current == "city":
        await state.update_data(city="")
        await _goto(callback.message, state, "condition")
    elif current == "price":
        await state.update_data(price_min=0, price_max=0)
        await _goto(callback.message, state, "confirm")


@router.message(StateFilter(NewFilter.keywords), F.text)
async def step_keywords(message: Message, state: FSMContext) -> None:
    await state.update_data(keywords=(message.text or "").strip())
    await _goto(message, state, "region")


@router.callback_query(F.data.startswith("w:reg:"))
async def step_region(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.update_data(region_id=int(callback.data.split(":")[2]))
    await _goto(callback.message, state, "city")


@router.message(StateFilter(NewFilter.city), F.text)
async def step_city(message: Message, state: FSMContext) -> None:
    await state.update_data(city=(message.text or "").strip())
    await _goto(message, state, "condition")


@router.callback_query(F.data.startswith("w:cond:"))
async def step_condition(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    value = callback.data.split(":")[2]
    titles = {"all": "любое", "new": "новое", "used": "б/у"}
    await state.update_data(condition=value, condition_title=titles.get(value, "любое"))
    await _goto(callback.message, state, "photos")


@router.callback_query(F.data.startswith("w:photo:"))
async def step_photos(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.update_data(send_photos=callback.data.endswith("yes"))
    await _goto(callback.message, state, "price")


@router.message(StateFilter(NewFilter.price), F.text)
async def step_price(message: Message, state: FSMContext) -> None:
    numbers = [int(value) for value in re.findall(r"\d+", message.text or "")]
    if not numbers:
        await message.answer("Не понял цену. Введите число или «100-500».")
        return
    price_min = numbers[0]
    price_max = numbers[1] if len(numbers) > 1 else 0
    if price_max and price_max < price_min:
        price_min, price_max = price_max, price_min
    await state.update_data(price_min=price_min, price_max=price_max)
    await _goto(message, state, "confirm")


@router.callback_query(F.data == "w:back")
async def step_back(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    data = await state.get_data()
    history: list[str] = list(data.get("history") or [])
    current = (await state.get_state() or "").split(":")[-1]
    if history and history[-1] == current:
        history.pop()
    previous = history[-1] if history else PREV_STEP.get(current, "category")
    await state.update_data(history=history)
    await _goto(callback.message, state, previous, push=False)


@router.callback_query(F.data == "w:cancel")
async def step_cancel(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.clear()
    await callback.message.answer("Отменено.", reply_markup=menu_keyboard())


@router.callback_query(StateFilter(NewFilter.confirm), F.data == "w:save")
async def step_save(
    callback: CallbackQuery,
    state: FSMContext,
    db: Database,
    matcher: Matcher,
    poller: Poller,
) -> None:
    await callback.answer()
    data = await state.get_data()
    await db.add_filter(
        callback.from_user.id,
        category_id=str(data.get("category_id", "")),
        keywords=str(data.get("keywords", "")),
        region_id=int(data.get("region_id", 0)),
        city=str(data.get("city", "")),
        price_min=int(data.get("price_min", 0)),
        price_max=int(data.get("price_max", 0)),
        condition=str(data.get("condition", "all")),
        send_photos=bool(data.get("send_photos", True)),
    )
    await state.clear()
    await refresh_filters(db, matcher)
    await poller.refresh_sources()
    await callback.message.answer("✅ Подписка сохранена. Пришлю, как только появится подходящее.")
    await callback.message.answer("Меню:", reply_markup=menu_keyboard())


# ---------- список подписок ----------


@router.message(Command("filters"))
async def cmd_filters(message: Message, db: Database) -> None:
    assert message.from_user is not None
    await _render_filters(message, message.from_user.id, db)


@router.callback_query(F.data == "menu:list")
async def cb_filters(callback: CallbackQuery, db: Database) -> None:
    await callback.answer()
    await _render_filters(callback.message, callback.from_user.id, db)


async def _render_filters(message: Message, user_id: int, db: Database) -> None:
    filters = await db.user_filters(user_id)
    if not filters:
        await message.answer("Подписок пока нет.", reply_markup=menu_keyboard())
        return

    await message.answer(f"Ваши подписки: {len(filters)}")
    for row in filters:
        keyboard = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text="⏸ Пауза" if row["is_active"] else "▶️ Включить",
                        callback_data=f"tf:{row['id']}",
                    ),
                    InlineKeyboardButton(text="🗑 Удалить", callback_data=f"dfc:{row['id']}"),
                ]
            ]
        )
        await message.answer(describe_filter(row), reply_markup=keyboard)


@router.callback_query(F.data.startswith("tf:"))
async def toggle_filter(
    callback: CallbackQuery, db: Database, matcher: Matcher, poller: Poller
) -> None:
    await callback.answer()
    filter_id = int(callback.data.split(":", 1)[1])
    row = await db.get_filter(filter_id)
    if row is None or row["user_id"] != callback.from_user.id:
        return
    active = await db.toggle_filter(filter_id)
    await refresh_filters(db, matcher)
    await poller.refresh_sources()
    await callback.message.answer("▶️ Включено" if active else "⏸ На паузе")


@router.callback_query(F.data.startswith("dfc:"))
async def confirm_delete(callback: CallbackQuery, db: Database) -> None:
    await callback.answer()
    filter_id = int(callback.data.split(":", 1)[1])
    row = await db.get_filter(filter_id)
    if row is None or row["user_id"] != callback.from_user.id:
        return
    await callback.message.answer(
        "Удалить подписку?",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="Да, удалить", callback_data=f"df:{filter_id}"),
                    InlineKeyboardButton(text="Отмена", callback_data="df:0"),
                ]
            ]
        ),
    )


@router.callback_query(F.data.startswith("df:"))
async def delete_filter(
    callback: CallbackQuery, db: Database, matcher: Matcher, poller: Poller
) -> None:
    await callback.answer()
    filter_id = int(callback.data.split(":", 1)[1])
    if filter_id == 0:
        return
    row = await db.get_filter(filter_id)
    if row is None or row["user_id"] != callback.from_user.id:
        return
    await db.delete_filter(filter_id)
    await refresh_filters(db, matcher)
    await poller.refresh_sources()
    await callback.message.answer("🗑 Удалено")
