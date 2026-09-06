import { useEffect, useState } from 'react';
import * as B from '@/game/balance';
import { EVENTS_BY_ID } from '@/game/data/content';
import { ORDERS, ORDERS_BY_ID } from '@/game/data/orders';
import { fmt, fmtDur, fmtPct } from '@/game/engine/format';
import { orderDuration, orderFocusCost, orderReward, orderRisk, passiveIncome } from '@/game/engine/formulas';
import { selectSave, useGame } from '@/game/store';
import type { Order } from '@/game/types';
import { Icon } from '@/components/Icon';
import { Fact, KV, Progress, Sheet, SheetTitle } from '@/components/ui';

/** Заставляет экран перерисовываться раз в секунду, пока идёт заказ или кулдаун. */
function useTicker(active: boolean) {
  const [, set] = useState(0);
  useEffect(() => { if (!active) return; const t = window.setInterval(() => set((n) => n + 1), 500); return () => window.clearInterval(t); }, [active]);
}

const riskLabel = (r: number) => (r < 0.1 ? 'низкий' : r < 0.2 ? 'средний' : r < 0.32 ? 'высокий' : 'очень высокий');
const riskClass = (r: number) => (r < 0.1 ? 'badge--accent' : r < 0.2 ? '' : r < 0.32 ? 'badge--warn' : 'badge--danger');

export function OrdersScreen() {
  const s = useGame(selectSave);
  const start = useGame((g) => g.startOrder);
  const resolve = useGame((g) => g.resolveEvent);
  const accelerate = useGame((g) => g.accelerateOrderAd);
  const rescue = useGame((g) => g.saveFailedOrderAd);
  const failed = useGame((g) => g.lastFailed);
  const [sel, setSel] = useState<Order | null>(null);
  const now = Date.now();
  const active = s.activeOrder;
  const activeDef = active ? ORDERS_BY_ID[active.id] : undefined;
  const cooldown = Math.max(0, s.orderCooldownUntil - now);
  const ev = s.pendingEvent ? EVENTS_BY_ID[s.pendingEvent.id] : undefined;
  useTicker(!!active || cooldown > 0 || !!(failed && failed.until > now));

  const unlockedOrders = ORDERS.filter((o) => s.level >= o.levelReq && s.stats.reputation >= o.repReq);
  const lockedOrders = ORDERS.filter((o) => !(s.level >= o.levelReq && s.stats.reputation >= o.repReq)).slice(0, 2);

  const renderOrder = (o: Order, locked: boolean) => {
    const cantNow = !!active || cooldown > 0 || s.stats.energy < o.energy;
    const risk = orderRisk(s, o);
    return (
      <button key={o.id} type="button" className={`row-item${locked ? ' row-item--locked' : ''}`} disabled={locked} onClick={() => setSel(o)}>
        <Icon id={o.icon} size={46} radius={12} />
        <div className="row-item__body">
          <div className="row-item__title"><span className="ellipsis">{o.name}</span>{locked ? <Icon id="ui-lock" size={16} radius={4} /> : null}</div>
          <div className="row-item__desc ellipsis">{o.client}</div>
          <div className="row-item__meta">
            <span className="badge badge--accent">◈ {fmt(orderReward(s, o))}</span>
            <span className="badge">⏱ {fmtDur(orderDuration(s, o))}</span>
            <span className="badge">⚡ {fmt(o.energy)}</span>
            {locked ? <span className="badge badge--danger">{s.level < o.levelReq ? `${o.levelReq} ур.` : `${o.repReq} реп.`}</span>
              : <span className={`badge ${riskClass(risk)}`}>риск {fmtPct(risk)}</span>}
          </div>
        </div>
        {cantNow && !locked ? <span className="mute" style={{ fontSize: 11 }}>{s.stats.energy < o.energy ? 'мало энергии' : 'занят'}</span> : null}
      </button>
    );
  };

  return (
    <>
      <div className="screen__scroll">
        {ev ? (
          <>
            <div className="section-title">Событие</div>
            <div className="event anim-fade-up">
              <div className="row gap-3">
                <Icon id={ev.icon} size={42} radius={11} />
                <div className="grow">
                  <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.25 }}>{ev.title}</div>
                  <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>{ev.text}</div>
                </div>
              </div>
              <div style={{ marginTop: 12 }}><Fact text={ev.fact} /></div>
              <div className="col gap-2" style={{ marginTop: 12 }}>
                {ev.choices.map((c, i) => (
                  <button key={c.label} type="button" className="btn btn--block btn--choice" onClick={() => resolve(i)}>
                    <span className="col" style={{ alignItems: 'flex-start', gap: 2 }}>
                      <span style={{ fontWeight: 800 }}>{c.label}</span>
                      <span style={{ fontSize: 11.5, fontWeight: 500, opacity: 0.72 }}>{c.hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : null}

        {active && activeDef ? (
          <>
            <div className="section-title">В работе</div>
            <div className="active-order">
              <div className="row gap-3">
                <Icon id={activeDef.icon} size={44} radius={12} />
                <div className="grow">
                  <div style={{ fontWeight: 800, lineHeight: 1.25 }}>{activeDef.name}</div>
                  <div className="dim" style={{ fontSize: 12 }}>{activeDef.client}</div>
                </div>
                <span className="badge badge--accent">◈ {fmt(active.reward)}</span>
              </div>
              <div style={{ marginTop: 12 }}>
                <Progress value={(now - active.startedAt) / Math.max(1, active.endsAt - active.startedAt)} label={fmtDur(Math.max(0, (active.endsAt - now) / 1000))} />
              </div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>Можно уйти на другой экран — результат придёт уведомлением.</div>
              {active.accelerated ? <div className="mute" style={{ fontSize: 11, marginTop: 8, textAlign: 'center' }}>Уже ускорено рекламой</div>
                : active.endsAt - now > 20_000 ? <button type="button" className="btn btn--sm btn--warn btn--block" style={{ marginTop: 10 }} onClick={() => void accelerate()}>📺 За рекламу: завершить сейчас</button> : null}
            </div>
          </>
        ) : null}

        {failed && failed.until > now ? (
          <>
            <div className="section-title">Провал можно спасти</div>
            <div className="event event--rescue">
              <div className="row gap-3">
                <div className="grow">
                  <div style={{ fontWeight: 800, lineHeight: 1.3 }}>{failed.name}</div>
                  <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>Реклама вернёт полную награду ◈ {fmt(failed.fullReward)}, +{failed.rep} репутации и +{failed.xp} XP вместо утешительных {fmt(failed.consolation)} ◈.</div>
                </div>
                <span className="badge mono">{Math.ceil((failed.until - now) / 1000)} с</span>
              </div>
              <button type="button" className="btn btn--primary btn--block" style={{ marginTop: 10 }} onClick={() => void rescue()}>📺 Исправить и сдать заказ</button>
            </div>
          </>
        ) : null}

        <div className="section-title">Доступные заказы</div>
        {cooldown > 0 ? <div className="dim" style={{ fontSize: 12.5, marginBottom: 8 }}>Передышка: следующий заказ через {fmtDur(cooldown / 1000)}.</div> : null}
        {unlockedOrders.map((o) => renderOrder(o, false))}
        {lockedOrders.length ? (<><div className="section-title">Скоро откроются</div>{lockedOrders.map((o) => renderOrder(o, true))}</>) : null}

        <div className="section-title">Подсказка</div>
        <div className="card"><div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
          Риск провала растёт при низком фокусе. Навыки «Отладка по-умному», «TypeScript» и «Тесты и код-ревью» снижают его, а жильё быстрее восстанавливает фокус. Награда за заказ зависит от настроения — сдавай заказы в хорошем расположении духа.
        </div></div>
      </div>

      <Sheet open={sel !== null} onClose={() => setSel(null)} icon={sel?.icon}
        title={sel ? <SheetTitle title={sel.name} sub={sel.client} /> : null}
        footer={sel ? (
          <button type="button" className="btn btn--primary btn--block"
            disabled={!!active || cooldown > 0 || s.stats.energy < sel.energy || s.stats.focus < orderFocusCost(s)}
            onClick={() => { if (start(sel.id)) setSel(null); }}>
            {active ? 'Сначала доделай текущий заказ' : cooldown > 0 ? `Передышка ${fmtDur(cooldown / 1000)}` : s.stats.energy < sel.energy ? `Нужно ${fmt(sel.energy)} энергии` : s.stats.focus < orderFocusCost(s) ? `Нужно ${fmt(orderFocusCost(s))} фокуса` : 'Взять заказ'}
          </button>
        ) : null}>
        {sel ? (
          <>
            <p style={{ fontSize: 13.5, lineHeight: 1.5 }}>{sel.desc}</p>
            <div style={{ marginTop: 12 }}><Fact text={sel.fact} /></div>
            <div className="row gap-2" style={{ marginTop: 12, flexWrap: 'wrap' }}>{sel.stack.map((t) => <span key={t} className="badge badge--cyan">{t}</span>)}</div>
            <div style={{ marginTop: 16 }}>
              <KV k="Награда" v={`◈ ${fmt(orderReward(s, sel))}`} />
              {sel.gpu ? <KV k="Бонус" v={`⚡ ${sel.gpu} GPU-часов`} /> : null}
              <KV k="Длительность" v={fmtDur(orderDuration(s, sel))} />
              <KV k="Расход энергии" v={`⚡ ${fmt(sel.energy)}`} />
              <KV k="Фокус на старте" v={`−${fmt(orderFocusCost(s))}`} />
              <KV k="Настроение за работу" v={`−${fmt(orderDuration(s, sel) * B.ORDER_MOOD_PER_SEC)}`} />
              <KV k="Репутация" v={`+${fmt(sel.rep)}`} />
              <KV k="Риск провала" v={`${fmtPct(orderRisk(s, sel))} · ${riskLabel(orderRisk(s, sel))}`} color={orderRisk(s, sel) >= 0.2 ? 'var(--warn)' : undefined} />
              <KV k="Опыт" v={`+${fmt(sel.xp)} XP`} />
            </div>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 12 }}>Пассивный доход сейчас ◈ {fmt(passiveIncome(s))}/с — идёт и во время заказа.</div>
          </>
        ) : null}
      </Sheet>
    </>
  );
}
