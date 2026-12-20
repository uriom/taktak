"""Настройки бота: читаются из окружения / bot/.env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class ConfigError(ValueError):
    """Некорректная конфигурация."""


def _int(name: str, default: int, *, minimum: int | None = None) -> int:
    raw = (os.getenv(name) or "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} must be an integer") from exc
    if minimum is not None and value < minimum:
        raise ConfigError(f"{name} must be >= {minimum}")
    return value


def _float(name: str, default: float, *, minimum: float | None = None) -> float:
    raw = (os.getenv(name) or "").strip()
    if not raw:
        return default
    try:
        value = float(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} must be a number") from exc
    if minimum is not None and value < minimum:
        raise ConfigError(f"{name} must be >= {minimum}")
    return value


def _bool(name: str, default: bool) -> bool:
    raw = (os.getenv(name) or "").strip().lower()
    if not raw:
        return default
    return raw in {"1", "true", "yes", "on"}


def _ids(name: str) -> tuple[int, ...]:
    raw = os.getenv(name, "")
    result: list[int] = []
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        try:
            result.append(int(part))
        except ValueError as exc:
            raise ConfigError(f"{name}: '{part}' is not a Telegram id") from exc
    return tuple(result)


@dataclass(slots=True)
class Settings:
    bot_token: str
    admin_ids: tuple[int, ...]
    db_path: Path
    whitelist_only: bool
    poll_interval_ms: int
    min_interval_ms: int
    max_interval_ms: int
    start_rps: float
    min_rps: float
    max_rps: float
    cooldown_s: float
    forbidden_cooldown_s: float
    rate_increase_s: float
    tail_enabled: bool
    tail_interval_ms: int
    http_timeout: float
    max_filters_per_user: int
    tg_rate_global: int
    tg_rate_per_chat: float
    log_level: str


def load_settings() -> Settings:
    token = (os.getenv("BOT_TOKEN") or "").strip()
    if not token:
        raise ConfigError("BOT_TOKEN is required")

    db_path = Path(os.getenv("DB_PATH") or (BASE_DIR / "data" / "kufar.db"))
    if not db_path.is_absolute():
        # относительный путь считаем от корня репозитория (на уровень выше bot/)
        db_path = (BASE_DIR.parent / db_path).resolve()

    return Settings(
        bot_token=token,
        admin_ids=_ids("ADMIN_IDS"),
        db_path=db_path,
        whitelist_only=_bool("WHITELIST_ONLY", True),
        poll_interval_ms=_int("POLL_INTERVAL_MS", 1000, minimum=100),
        min_interval_ms=_int("MIN_INTERVAL_MS", 400, minimum=100),
        max_interval_ms=_int("MAX_INTERVAL_MS", 5000, minimum=500),
        start_rps=_float("START_RPS", 1.0, minimum=0.1),
        min_rps=_float("MIN_RPS", 0.5, minimum=0.1),
        max_rps=_float("MAX_RPS", 3.0, minimum=0.1),
        cooldown_s=_float("COOLDOWN_S", 60.0, minimum=1.0),
        forbidden_cooldown_s=_float("FORBIDDEN_COOLDOWN_S", 900.0, minimum=60.0),
        rate_increase_s=_float("RATE_INCREASE_S", 600.0, minimum=60.0),
        tail_enabled=_bool("TAIL_ENABLED", False),
        tail_interval_ms=_int("TAIL_INTERVAL_MS", 400, minimum=100),
        http_timeout=_float("HTTP_TIMEOUT", 6.0, minimum=1.0),
        max_filters_per_user=_int("MAX_FILTERS_PER_USER", 10, minimum=1),
        tg_rate_global=_int("TG_RATE_GLOBAL", 25, minimum=1),
        tg_rate_per_chat=_float("TG_RATE_PER_CHAT", 1.0, minimum=0.0),
        log_level=(os.getenv("LOG_LEVEL") or "INFO").upper(),
    )
