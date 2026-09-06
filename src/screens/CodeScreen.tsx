import { useEffect, useRef, useState } from 'react';
import * as B from '@/game/balance';
import { TIPS } from '@/game/data/content';
import { fmt, fmtPct, plural } from '@/game/engine/format';
import { comboBonus, commitTokens, critChance, locPerTap, tapEnergyCost } from '@/game/engine/formulas';
import { adReady, selectSave, useGame } from '@/game/store';
import type { SaveData } from '@/game/types';
import { Progress } from '@/components/ui';

function nextStep(s: SaveData): { text: string; tab?: 'orders' | 'upgrades' } | null {
  if (s.counters.taps < 10) return { text: 'Нажимай «Печатать код» — каждая строка приближает первый коммит.' };
  if (s.counters.commits < 1) return { text: 'Набралось 10 строк? Жми «Закоммитить» — строки превратятся в токены ◈.' };
  if (!s.owned['sk-html'] && s.tokens < 140) return { text: 'Копи 140 ◈ на первый навык «Вёрстка с нуля»: он даёт +10 % строк за тап.' };
  if (!s.owned['sk-html']) return { text: 'Хватает на первый навык. Загляни в «Развитие» → «Навыки».', tab: 'upgrades' };
  if (s.counters.ordersDone < 1) return { text: 'Возьми первый заказ во вкладке «Заказы»: 90 ◈ за 25 секунд — выгоднее тапов.', tab: 'orders' };
  if (Object.keys(s.products).length === 0 && s.level >= 2) return { text: 'Первый продукт («Шаблон лендинга») приносит токены, даже пока ты не играешь.', tab: 'upgrades' };
  if (!s.activeHousing && s.level >= 2 && s.stats.reputation >= 2) return { text: 'Жильё ускоряет восстановление фокуса. Подвал коворкинга — хорошее начало.', tab: 'upgrades' };
  return null;
}

function Tip() {
  const [i, setI] = useState(() => Math.floor(Math.random() * TIPS.length));
  useEffect(() => {
    const t = window.setInterval(() => setI((p) => { let n = Math.floor(Math.random() * TIPS.length); while (n === p && TIPS.length > 1) n = Math.floor(Math.random() * TIPS.length); return n; }), 18_000);
    return () => window.clearInterval(t);
  }, []);
  return <div className="tip"><span className="tip__label">Совет</span><span>{TIPS[i]}</span></div>;
}

export function CodeScreen() {
  const s = useGame(selectSave);
  const tap = useGame((g) => g.tap);
  const commit = useGame((g) => g.commit);
  const setTab = useGame((g) => g.setTab);
  const combo = useGame((g) => g.combo);
  const lastTapAt = useGame((g) => g.lastTapAt);
  const watchEnergy = useGame((g) => g.watchEnergyAd);
  const watchBoost = useGame((g) => g.watchBoostAd);
  const ring = useRef<HTMLSpanElement>(null);
  const [empty, setEmpty] = useState(false);

  const hasEnergy = s.stats.energy >= B.MIN_ENERGY_TO_TAP;
  const canCommit = s.loc >= B.COMMIT_MIN_LOC;
  const p = Math.min(1, s.loc / B.COMMIT_MIN_LOC);
  const commitValue = commitTokens(s, s.loc);
  const perTap = locPerTap(s, false, 0);
  const liveCombo = Date.now() - lastTapAt <= B.COMBO_WINDOW_MS + 250 ? combo : 0;
  const boosted = s.boostUntil > Date.now() && s.boostMult > 1;
  const showEnergyAd = s.stats.energy < 15 && adReady(s, 'energy');
  const showBoostAd = adReady(s, 'boost');
  const step = nextStep(s);
  const lowStats = s.stats.focus < B.LOW_STAT || s.stats.mood < B.LOW_STAT;

  useEffect(() => { if (!empty) return; const t = window.setTimeout(() => setEmpty(false), 460); return () => window.clearTimeout(t); }, [empty]);

  const onTap = () => {
    const r = tap();
    const el = ring.current;
    if (el) { el.classList.remove('tapbtn__ring--go'); void el.offsetWidth; el.classList.add('tapbtn__ring--go'); }
    if (!r.ok) setEmpty(true);
  };

  return (
    <div className="code">
      <div className="code__terminal">
        <div className="code__bar">
          <span className="code__dots"><span className="code__dot code__dot--r" /><span className="code__dot code__dot--y" /><span className="code__dot code__dot--g" /></span>
          <span className="grow ellipsis">vibecoder ~/projects/my-saas</span>
          <span className="mono">main{boosted ? ' · ×' + s.boostMult : ''}</span>
        </div>
        <div className="code__body">
          <div className="code__loc">{fmt(s.loc)}</div>
          <div className="code__loc-label">{plural(Math.round(s.loc), 'строка ждёт', 'строки ждут', 'строк ждут')} коммита</div>
          <div style={{ marginTop: 12 }}><Progress value={p} label={`${Math.round(p * 100)}%`} /></div>
          <div className="code__hint">
            {hasEnergy ? (
              <>+{fmt(perTap)} за тап · крит {fmtPct(critChance(s))} · −{fmt(tapEnergyCost(s))} энергии<span className="code__caret" /></>
            ) : 'Энергия на нуле. Отдохни: без тапов она восстанавливается в полтора раза быстрее.'}
          </div>
        </div>
      </div>

      <div className="code__stage">
        <div className="code__ambient" aria-hidden="true">
          <span className="code__ambient-orbit code__ambient-orbit--one" /><span className="code__ambient-orbit code__ambient-orbit--two" />
          <span className="code__ambient-dot code__ambient-dot--one" /><span className="code__ambient-dot code__ambient-dot--two" /><span className="code__ambient-dot code__ambient-dot--three" />
          <span className="code__ambient-bracket">{'{ }'}</span>
        </div>
        {liveCombo >= 3 ? (
          <div className="combo" key={liveCombo}>
            <span className="combo__n">×{liveCombo}</span>
            <span className="combo__b">+{Math.round((comboBonus(liveCombo) - 1) * 100)}% строк</span>
          </div>
        ) : null}
        <button type="button" className={`tapbtn${empty ? ' tapbtn--empty' : ''}`} onPointerDown={(e) => { e.preventDefault(); onTap(); }} aria-label="Написать строку кода">
          <span className="tapbtn__ring" ref={ring} />
          <span className="tapbtn__title">Печатать</span>
          <span className="tapbtn__sub">код</span>
        </button>
      </div>

      <div className="code__commit">
        <button type="button" className="btn btn--primary btn--block" disabled={!canCommit} onClick={commit}>
          {canCommit ? `Закоммитить · ◈ ${fmt(commitValue)}` : `Нужно ${B.COMMIT_MIN_LOC} строк для коммита`}
        </button>
        {!hasEnergy ? (
          <>
            <div className="code__energy-warn">Нет сил. Подожди, пока восстановится энергия{s.counters.ordersDone > 0 ? ', или возьми заказ' : ''}.</div>
            {showEnergyAd ? <button type="button" className="btn btn--warn btn--block btn--sm" onClick={() => void watchEnergy()}>📺 За рекламу: +{B.AD_ENERGY} энергии</button> : null}
          </>
        ) : lowStats ? (
          <div className="code__energy-warn">Низкие статы режут эффективность на 25 %. Сдай заказ или сделай паузу.</div>
        ) : null}
        {showBoostAd && s.level >= 3 ? (
          <button type="button" className="btn btn--sm btn--block btn--outline-cyan" onClick={() => void watchBoost()}>
            {boosted ? '📺 Продлить доход ×2' : '📺 За рекламу: доход ×2 на 10 минут'}
          </button>
        ) : null}
        {step ? (
          <button type="button" className="step" onClick={() => step.tab && setTab(step.tab)}>
            <span className="step__label">Следующий шаг</span>
            <span className="grow">{step.text}</span>
            {step.tab ? <span className="step__arrow">→</span> : null}
          </button>
        ) : <Tip />}
      </div>
    </div>
  );
}
