"""Адаптивный бюджет запросов: скорость, которую площадка терпит.

Идея: не «держать максимум», а медленно разгоняться, пока нет 429, и сразу
сбавлять при первых признаках лимита. Это единственный способ совместить
низкую задержку с отсутствием бана: скорость подстраивается под ответы сервера,
а не под желание бота.
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class BudgetStats:
    requests: int = 0
    rate_limited: int = 0
    forbidden: int = 0
    last_limit_at: float = 0.0
    last_forbidden_at: float = 0.0
    cooldown_until: float = 0.0


@dataclass
class AdaptiveBudget:
    """Token-bucket с адаптивной скоростью (AIMD) и общим кулдауном."""

    min_rate: float = 0.5
    start_rate: float = 1.0
    max_rate: float = 3.0
    cooldown_s: float = 60.0
    forbidden_cooldown_s: float = 900.0
    increase_every_s: float = 600.0
    increase_step: float = 0.2
    clock: callable = time.monotonic
    stats: BudgetStats = field(default_factory=BudgetStats)

    def __post_init__(self) -> None:
        self._rate = min(max(self.start_rate, self.min_rate), self.max_rate)
        self._next_at = 0.0
        self._last_increase = self.clock()

    # ---------- состояние ----------

    @property
    def rate(self) -> float:
        return self._rate

    @property
    def cooldown_left(self) -> float:
        return max(0.0, self.stats.cooldown_until - self.clock())

    @property
    def in_cooldown(self) -> bool:
        return self.cooldown_left > 0

    # ---------- запросы ----------

    def allow(self) -> bool:
        """Можно ли сделать запрос прямо сейчас (без ожидания)."""
        now = self.clock()
        if now < self.stats.cooldown_until:
            return False
        self._maybe_increase(now)
        if now < self._next_at:
            return False
        self._next_at = now + 1.0 / self._rate
        self.stats.requests += 1
        return True

    async def acquire(self) -> None:
        """Ждёт, пока можно будет сделать запрос."""
        while True:
            if self.allow():
                return
            wait = max(0.05, min(1.0, self.stats.cooldown_until - self.clock()))
            await asyncio.sleep(wait)

    # ---------- реакция на ответы ----------

    def on_success(self) -> None:
        # успешный ответ сам по себе ничего не ускоряет: скорость растёт по времени
        return

    def _maybe_increase(self, now: float) -> None:
        if self._rate >= self.max_rate:
            return
        if now - self._last_increase < self.increase_every_s:
            return
        self._rate = min(self.max_rate, self._rate + self.increase_step)
        self._last_increase = now
        logger.info("budget: rate increased to %.2f rps", self._rate)

    def on_rate_limited(self, retry_after: float = 0.0) -> None:
        now = self.clock()
        self._rate = max(self.min_rate, self._rate / 2)
        pause = max(self.cooldown_s, min(retry_after, 300.0))
        self.stats.cooldown_until = max(self.stats.cooldown_until, now + pause)
        self.stats.rate_limited += 1
        self.stats.last_limit_at = now
        self._last_increase = now
        self._next_at = self.stats.cooldown_until
        logger.warning(
            "budget: 429, rate -> %.2f rps, cooldown %.0fs", self._rate, pause
        )

    def on_forbidden(self) -> None:
        now = self.clock()
        self._rate = self.min_rate
        self.stats.cooldown_until = max(
            self.stats.cooldown_until, now + self.forbidden_cooldown_s
        )
        self.stats.forbidden += 1
        self.stats.last_forbidden_at = now
        self._last_increase = now
        self._next_at = self.stats.cooldown_until
        logger.error(
            "budget: forbidden, rate -> %.2f rps, cooldown %.0fs",
            self._rate,
            self.forbidden_cooldown_s,
        )

    def snapshot(self) -> dict[str, float | int]:
        return {
            "rate": round(self._rate, 2),
            "cooldown_left": round(self.cooldown_left, 1),
            "requests": self.stats.requests,
            "rate_limited": self.stats.rate_limited,
            "forbidden": self.stats.forbidden,
        }
