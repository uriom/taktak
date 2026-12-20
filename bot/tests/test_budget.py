from bot.budget import AdaptiveBudget


class FakeClock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


def make_budget(clock: FakeClock) -> AdaptiveBudget:
    return AdaptiveBudget(
        min_rate=0.5,
        start_rate=1.0,
        max_rate=3.0,
        cooldown_s=60,
        forbidden_cooldown_s=900,
        increase_every_s=600,
        increase_step=0.2,
        clock=clock,
    )


def test_pacing_respects_rate():
    clock = FakeClock()
    budget = make_budget(clock)

    assert budget.allow() is True
    assert budget.allow() is False  # сразу второй запрос — нельзя

    clock.advance(1.0)
    assert budget.allow() is True


def test_rate_halves_on_429_and_sets_cooldown():
    clock = FakeClock()
    budget = make_budget(clock)

    budget.on_rate_limited(retry_after=120)
    assert budget.rate == 0.5
    assert budget.in_cooldown is True
    assert budget.allow() is False

    clock.advance(120)
    assert budget.allow() is True


def test_rate_grows_slowly_without_limits():
    clock = FakeClock()
    budget = make_budget(clock)
    assert budget.rate == 1.0

    clock.advance(600)
    assert budget.allow() is True
    assert budget.rate == 1.2

    clock.advance(600)
    budget.allow()
    assert budget.rate == 1.4

    # выше максимума не растёт
    for _ in range(50):
        clock.advance(600)
        budget.allow()
    assert budget.rate == 3.0


def test_forbidden_drops_to_minimum():
    clock = FakeClock()
    budget = make_budget(clock)
    budget.on_forbidden()
    assert budget.rate == 0.5
    assert budget.cooldown_left == 900

    clock.advance(899)
    assert budget.allow() is False
    clock.advance(2)
    assert budget.allow() is True


def test_rate_does_not_grow_immediately_after_429():
    clock = FakeClock()
    budget = make_budget(clock)

    budget.on_rate_limited(retry_after=1)
    clock.advance(300)  # кулдаун прошёл, но окно разгона (600 с) ещё нет
    budget.allow()
    assert budget.rate == 0.5
