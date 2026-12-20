"""Пользовательские хендлеры: меню, мастер фильтра, список подписок."""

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
    "• Новую подписку можно создать кнопкой «➕ Подписка».\n"
    "• В фильтре можно задать категорию, ключевые слова, регион, город и цену.\n"
    "• Подписки можно ставить на паузу и удалять.\n\n"
    "Уведомления приходят текстом, фото — отдельным сообщением."
)


class NewFilter(StatesGroup):
    category = State()
    keywords = State()
    region = State()
    city = State()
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
        "Этот бот присылает новые объявления Kufar по вашим фильтрам.\n"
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
    if isinstance(callback.message, Message):
        await callback.message.answer(HELP_TEXT, reply_markup=menu_keyboard())


@router.callback_query(F.data == "menu:new")
async def cb_new(
    callback: CallbackQuery, state: FSMContext, db: Database, settings: Settings
) -> None:
    await callback.answer()
    assert callback.from_user is not None
    if not await is_allowed(db, callback.from_user, settings):
        return

    user = await db.get_user(callback.from_user.id)
    limit = int(user["filter_limit"]) if user else settings.max_filters_per_user
    if await db.filter_count(callback.from_user.id) >= limit:
        await callback.message.answer(f"Достигнут лимит подписок: {limit}. Удалите лишнюю.")
        return

    await state.clear()
    await state.set_state(NewFilter.category)

    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for category_id, title in CATEGORIES.items():
        row.append(InlineKeyboardButton(text=title, callback_data=f"fcat:{category_id}"))
        if len(row) == 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    rows.append([InlineKeyboardButton(text="Любая категория", callback_data="fcat:any")])

    await callback.message.answer(
        "1/5. Выберите категорию:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows)
    )


@router.callback_query(StateFilter(NewFilter.category), F.data.startswith("fcat:"))
async def step_category(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    value = callback.data.split(":", 1)[1]
    await state.update_data(category_id="" if value == "any" else value)
    await state.set_state(NewFilter.keywords)
    await callback.message.answer(
        "2/5. Введите ключевые слова (например: iphone 13) или нажмите «Пропустить».",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="Пропустить", callback_data="skip:keywords")]]
        ),
    )


@router.callback_query(StateFilter(NewFilter.keywords), F.data == "skip:keywords")
async def skip_keywords(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.update_data(keywords="")
    await ask_region(callback.message, state)


@router.message(StateFilter(NewFilter.keywords), F.text)
async def step_keywords(message: Message, state: FSMContext) -> None:
    await state.update_data(keywords=(message.text or "").strip())
    await ask_region(message, state)


async def ask_region(message: Message, state: FSMContext) -> None:
    await state.set_state(NewFilter.region)
    rows: list[list[InlineKeyboardButton]] = []
    row: list[InlineKeyboardButton] = []
    for region_id, title in REGIONS.items():
        row.append(InlineKeyboardButton(text=title, callback_data=f"freg:{region_id}"))
        if len(row) == 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    rows.append([InlineKeyboardButton(text="Вся Беларусь", callback_data="freg:0")])
    await message.answer(
        "3/5. Выберите регион:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows)
    )


@router.callback_query(StateFilter(NewFilter.region), F.data.startswith("freg:"))
async def step_region(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.update_data(region_id=int(callback.data.split(":", 1)[1]))
    await state.set_state(NewFilter.city)
    await callback.message.answer(
        "4/5. Введите город (например: Минск) или нажмите «Пропустить».",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="Пропустить", callback_data="skip:city")]]
        ),
    )


@router.callback_query(StateFilter(NewFilter.city), F.data == "skip:city")
async def skip_city(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.update_data(city="")
    await ask_price(callback.message, state)


@router.message(StateFilter(NewFilter.city), F.text)
async def step_city(message: Message, state: FSMContext) -> None:
    await state.update_data(city=(message.text or "").strip())
    await ask_price(message, state)


async def ask_price(message: Message, state: FSMContext) -> None:
    await state.set_state(NewFilter.price)
    await message.answer(
        "5/5. Цена в рублях: «100» — от 100, «100-500» — диапазон.\n"
        "Или нажмите «Пропустить».",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="Пропустить", callback_data="skip:price")]]
        ),
    )


@router.callback_query(StateFilter(NewFilter.price), F.data == "skip:price")
async def skip_price(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.update_data(price_min=0, price_max=0)
    await show_confirm(callback.message, state)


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
    await show_confirm(message, state)


async def show_confirm(message: Message, state: FSMContext) -> None:
    data = await state.get_data()
    await state.set_state(NewFilter.confirm)
    summary = (
        "<b>Новый фильтр</b>\n\n"
        f"Категория: {html.escape(CATEGORIES.get(data.get('category_id', ''), 'любая'))}\n"
        f"Слова: {html.escape(data.get('keywords', '') or '—')}\n"
        f"Регион: {html.escape(region_name(int(data.get('region_id', 0))))}\n"
        f"Город: {html.escape(data.get('city', '') or '—')}\n"
        f"Цена: {price_text(int(data.get('price_min', 0)), int(data.get('price_max', 0)))}"
    )
    await message.answer(
        summary,
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="Сохранить", callback_data="save:filter")],
                [InlineKeyboardButton(text="Отмена", callback_data="cancel")],
            ]
        ),
    )


@router.callback_query(StateFilter(NewFilter.confirm), F.data == "save:filter")
async def save_filter(
    callback: CallbackQuery,
    state: FSMContext,
    db: Database,
    matcher: Matcher,
    poller: Poller,
) -> None:
    await callback.answer()
    data = await state.get_data()
    assert callback.from_user is not None
    await db.add_filter(
        callback.from_user.id,
        category_id=str(data.get("category_id", "")),
        keywords=str(data.get("keywords", "")),
        region_id=int(data.get("region_id", 0)),
        city=str(data.get("city", "")),
        price_min=int(data.get("price_min", 0)),
        price_max=int(data.get("price_max", 0)),
    )
    await state.clear()
    await refresh_filters(db, matcher)
    await poller.refresh_sources()
    await callback.message.answer("✅ Подписка сохранена. Пришлю, как только появится подходящее.")
    await callback.message.answer("Меню:", reply_markup=menu_keyboard())


@router.callback_query(F.data == "cancel")
async def cb_cancel(callback: CallbackQuery, state: FSMContext) -> None:
    await callback.answer()
    await state.clear()
    await callback.message.answer("Отменено.", reply_markup=menu_keyboard())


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
                    InlineKeyboardButton(text="🗑 Удалить", callback_data=f"df:{row['id']}"),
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
    if row is None or (callback.from_user and row["user_id"] != callback.from_user.id):
        return
    active = await db.toggle_filter(filter_id)
    await refresh_filters(db, matcher)
    await poller.refresh_sources()
    await callback.message.answer("▶️ Включено" if active else "⏸ На паузе")


@router.callback_query(F.data.startswith("df:"))
async def delete_filter(
    callback: CallbackQuery, db: Database, matcher: Matcher, poller: Poller
) -> None:
    await callback.answer()
    filter_id = int(callback.data.split(":", 1)[1])
    row = await db.get_filter(filter_id)
    if row is None or (callback.from_user and row["user_id"] != callback.from_user.id):
        return
    await db.delete_filter(filter_id)
    await refresh_filters(db, matcher)
    await poller.refresh_sources()
    await callback.message.answer("🗑 Удалено")
