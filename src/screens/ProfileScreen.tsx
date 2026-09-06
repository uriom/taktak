import { useState } from 'react';
import * as B from '@/game/balance';
import { ACHIEVEMENTS, levelFlavor, levelTitle } from '@/game/data/content';
import { fmt, fmtDateTime, fmtDur, fmtFixed, timeAgo } from '@/game/engine/format';
import { canPivot, locPerTap, maxEnergy, maxFocus, maxMood, moodDecay, passiveIncome, pivotPointsFor, regen, xpForLevel } from '@/game/engine/formulas';
import { adReady, selectSave, useGame } from '@/game/store';
import { Icon } from '@/components/Icon';
import { Fact, KV, Progress, Sheet, SheetTitle, StatBar } from '@/components/ui';

export function ProfileScreen() {
  const s = useGame(selectSave);
  const reset = useGame((g) => g.resetGame);
  const pivot = useGame((g) => g.pivot);
  const watchMood = useGame((g) => g.watchMoodAd);
  const [confirm, setConfirm] = useState<'reset' | 'pivot' | null>(null);
  const [achId, setAchId] = useState<string | null>(null);
  const need = xpForLevel(s.level);
  const xp = s.level >= B.MAX_LEVEL ? 1 : Math.min(1, s.xp / need);
  const got = Object.keys(s.achievements).length;
  const r = regen(s);
  const ach = achId ? ACHIEVEMENTS.find((a) => a.id === achId) : undefined;
  const has = (id: string) => s.achievements[id] !== undefined;
  const nextPoints = pivotPointsFor(s.totalTokens);
  const pivotOk = canPivot(s);
  const showPivot = s.level >= B.PIVOT_MIN_LEVEL - 2 || s.prestige.pivots > 0;

  return (
    <>
      <div className="screen__scroll">
        <div className="profile__hero">
          <div className="profile__avatar">{s.level}</div>
          <div className="grow">
            <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>{levelTitle(s.level)}</div>
            <div className="dim" style={{ fontSize: 12, marginTop: 3, lineHeight: 1.4 }}>{levelFlavor(s.level)}</div>
            {s.prestige.points > 0 ? <div className="badge badge--warn" style={{ marginTop: 6 }}>Пивот ×{s.prestige.pivots} · +{Math.round(s.prestige.points * B.PIVOT_BONUS_PER_POINT * 100)} % навсегда</div> : null}
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <Progress value={xp} variant="purple" />
          <div className="mute mono" style={{ fontSize: 11, marginTop: 5 }}>{s.level >= B.MAX_LEVEL ? 'Максимальный уровень достигнут' : `${fmt(s.xp)} / ${fmt(need)} XP до уровня ${s.level + 1} — «${levelTitle(s.level + 1)}»`}</div>
        </div>

        {s.daily.streak > 0 ? (
          <div className="card row gap-3" style={{ marginTop: 12 }}>
            <Icon id="ac-heart" size={36} radius={10} />
            <div className="grow">
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>Серия входов: {s.daily.streak} {s.daily.streak === 1 ? 'день' : s.daily.streak < 5 ? 'дня' : 'дней'}</div>
              <div className="mute" style={{ fontSize: 11.5 }}>Заходи каждый день — награда растёт до 7-го дня.</div>
            </div>
          </div>
        ) : null}

        <div className="section-title">Состояние</div>
        <div className="card">
          <div className="row gap-3">
            <StatBar label="Энергия" value={s.stats.energy} max={maxEnergy(s)} kind="energy" lowThreshold={15} />
            <StatBar label="Фокус" value={s.stats.focus} max={maxFocus(s)} kind="focus" lowThreshold={15} />
          </div>
          <div style={{ height: 10 }} />
          <StatBar label="Настроение" value={s.stats.mood} max={maxMood(s)} kind="mood" lowThreshold={15} />
          <div style={{ height: 10 }} />
          <StatBar label="Репутация" value={s.stats.reputation} max={Math.max(200, s.stats.reputation)} kind="rep" />
          <div className="divider" />
          <KV k="Энергия / фокус в секунду" v={`+${fmtFixed(r.energy)} / +${fmtFixed(r.focus)}`} />
          <KV k="Настроение в секунду" v={`${r.mood - moodDecay(s) >= 0 ? '+' : '−'}${fmtFixed(Math.abs(r.mood - moodDecay(s)), 3)}`} />
          <KV k="Строк за тап" v={fmtFixed(locPerTap(s, false), 1)} />
          <KV k="Пассивный доход" v={`◈ ${fmt(passiveIncome(s))}/с`} />
          <KV k="Как поднять настроение" v={<span style={{ fontSize: 12, textAlign: 'right', maxWidth: 200, display: 'inline-block' }}>сдать заказ, взять уровень, купить вещь, открыть ачивку, отдохнуть</span>} />
        </div>
        {s.stats.mood < 30 && adReady(s, 'mood') ? <button type="button" className="btn btn--warn btn--block" style={{ marginTop: 10 }} onClick={() => void watchMood()}>📺 За рекламу: +{B.AD_MOOD} настроения</button> : null}

        <div className="section-title">Итоги карьеры</div>
        <div className="card">
          <KV k="Всего заработано" v={`◈ ${fmt(s.totalTokens)}`} />
          <KV k="Написано строк" v={fmt(s.totalLoc)} />
          <KV k="Коммитов" v={fmt(s.counters.commits)} />
          <KV k="Заказов сдано" v={`${fmt(s.counters.ordersDone)}${s.counters.ordersFailed > 0 ? ` · провалено ${fmt(s.counters.ordersFailed)}` : ''}`} />
          <KV k="Критов" v={fmt(s.counters.crits)} />
          <KV k="Лучшее комбо" v={`×${s.counters.maxCombo}`} />
          <KV k="Событий пережито" v={fmt(s.counters.events)} />
          <KV k="Время в игре" v={fmtDur(s.counters.playSeconds)} />
        </div>

        <div className="section-title">Ачивки · {got} из {ACHIEVEMENTS.length}</div>
        <div className="grid-2">
          {ACHIEVEMENTS.map((a) => {
            const ok = has(a.id);
            const visible = ok || !a.hidden;
            return (
              <button key={a.id} type="button" className={`ach${ok ? '' : ' ach--locked'}`} onClick={() => setAchId(a.id)}>
                <Icon id={visible ? a.icon : 'ui-lock'} size={26} radius={7} />
                <div className="ach__body">
                  <div className="ach__name ellipsis">{visible ? a.name : '???'}</div>
                  <div className="ach__desc">{visible ? a.desc : 'Скрытая ачивка'}</div>
                </div>
              </button>
            );
          })}
        </div>

        {s.eventLog.length > 0 ? (
          <>
            <div className="section-title">Журнал событий</div>
            <div className="card">
              {s.eventLog.slice(0, 10).map((e, i) => (
                <div key={`${e.id}-${e.at}-${i}`} className="log">
                  <span className="log__time">{fmtDateTime(e.at)}</span>
                  <span className="log__text"><b>{e.title}</b><span className="mute"> — {e.choice}</span></span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {showPivot ? (
          <>
            <div className="section-title">Пивот</div>
            <div className="card">
              <div className="row gap-3">
                <Icon id="ac-spark" size={40} radius={11} />
                <div className="grow">
                  <div style={{ fontWeight: 800 }}>Начать заново с опытом</div>
                  <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.45, marginTop: 2 }}>
                    Сбрасывает токены, уровень и покупки, но даёт постоянный бонус: +{Math.round(B.PIVOT_BONUS_PER_POINT * 100)} % к строкам и токенам за каждое очко. GPU-часы и ачивки сохраняются.
                  </div>
                </div>
              </div>
              <div className="divider" />
              <KV k="Очков сейчас" v={s.prestige.points} />
              <KV k="Очков после пивота" v={nextPoints} color={nextPoints > s.prestige.points ? 'var(--accent)' : undefined} />
              <KV k="Условие" v={s.level < B.PIVOT_MIN_LEVEL ? `уровень ${B.PIVOT_MIN_LEVEL}+` : nextPoints <= s.prestige.points ? `заработать ещё ◈ ${fmt(Math.pow(s.prestige.points + 1, 2) * B.PIVOT_TOKENS_PER_POINT - s.totalTokens)}` : 'выполнено'} />
              <button type="button" className="btn btn--purple btn--block" style={{ marginTop: 10 }} disabled={!pivotOk} onClick={() => setConfirm('pivot')}>Сделать пивот</button>
            </div>
          </>
        ) : null}

        <div className="section-title">Опасная зона</div>
        <button type="button" className="btn btn--block btn--outline-danger" onClick={() => setConfirm('reset')}>Начать карьеру заново</button>
        <div className="mute" style={{ fontSize: 11.5, marginTop: 8, textAlign: 'center' }}>Играешь с {timeAgo(s.createdAt)}</div>
      </div>

      <Sheet open={!!ach} onClose={() => setAchId(null)} icon={ach && (has(ach.id) || !ach.hidden) ? ach.icon : 'ui-lock'}
        title={ach ? <SheetTitle title={has(ach.id) || !ach.hidden ? ach.name : '???'} sub={has(ach.id) ? `Получено ${timeAgo(s.achievements[ach.id] ?? 0)}` : 'Ещё не получено'} /> : null}>
        {ach ? (
          <>
            <p style={{ fontSize: 13.5, lineHeight: 1.5 }}>{has(ach.id) || !ach.hidden ? ach.desc : 'Условие скрыто. Продолжай играть.'}</p>
            {has(ach.id) || !ach.hidden ? <div style={{ marginTop: 12 }}><Fact text={ach.fact} /></div> : null}
            <div style={{ marginTop: 16 }}>
              <KV k="Награда" v={[ach.reward.gpu ? `⚡ ${ach.reward.gpu}` : '', ach.reward.rep ? `+${ach.reward.rep} реп.` : '', ach.reward.tokens ? `◈ ${ach.reward.tokens}` : '', ach.reward.mood ? `+${ach.reward.mood} настроения` : ''].filter(Boolean).join(' · ')} />
            </div>
          </>
        ) : null}
      </Sheet>

      <Sheet open={confirm !== null} onClose={() => setConfirm(null)}
        title={<SheetTitle title={confirm === 'pivot' ? 'Сделать пивот?' : 'Точно начать заново?'} sub={confirm === 'pivot' ? 'Прогресс сбросится, бонус останется навсегда.' : 'Прогресс, покупки и ачивки исчезнут безвозвратно.'} />}
        footer={(
          <div className="row gap-2">
            <button type="button" className="btn grow" onClick={() => setConfirm(null)}>Отмена</button>
            {confirm === 'pivot'
              ? <button type="button" className="btn btn--purple grow" onClick={() => { setConfirm(null); pivot(); }}>Пивот → +{Math.round(nextPoints * B.PIVOT_BONUS_PER_POINT * 100)} %</button>
              : <button type="button" className="btn grow btn--danger-fill" onClick={() => { setConfirm(null); void reset(); }}>Удалить всё</button>}
          </div>
        )}>
        <div className="row gap-3" style={{ alignItems: 'flex-start' }}>
          <Icon id={confirm === 'pivot' ? 'ac-spark' : 'ui-warning'} size={44} radius={12} />
          <p style={{ fontSize: 13.5, lineHeight: 1.5 }}>
            {confirm === 'pivot'
              ? `Ты вернёшься на 1-й уровень без токенов, навыков, железа и продуктов. Останутся: ⚡ ${fmt(s.gpu)} GPU-часов, все ачивки, серия входов и постоянный бонус +${Math.round(nextPoints * B.PIVOT_BONUS_PER_POINT * 100)} % к строкам и токенам.`
              : 'Это удалит все токены, купленное железо, жильё, навыки, продукты и историю ачивок. Отменить нельзя.'}
          </p>
        </div>
      </Sheet>
    </>
  );
}
