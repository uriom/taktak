import { memo, useState } from 'react';
import { levelTitle } from '@/game/data/content';
import { fmt } from '@/game/engine/format';
import { housingUpkeep, isResting, maxEnergy, maxFocus, maxMood, moodDecay, passiveIncome, productsFocusDrain, regen, xpForLevel } from '@/game/engine/formulas';
import { selectSave, useGame } from '@/game/store';
import { useSettings } from '@/game/settings';
import { MAX_LEVEL } from '@/game/balance';
import { Progress, Sheet, StatBar } from './ui';
import { Icon } from './Icon';

function Switch({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="row-item" onClick={() => onChange(!value)} aria-pressed={value}>
      <div className="row-item__body">
        <div className="row-item__title">{label}</div>
        {hint ? <div className="row-item__desc">{hint}</div> : null}
      </div>
      <span className={`switch${value ? ' switch--on' : ''}`}><span className="switch__knob" /></span>
    </button>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { sound, music, haptics, update } = useSettings();
  const restore = useGame((s) => s.restorePurchases);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={<div style={{ fontSize: 18, fontWeight: 800 }}>Настройки</div>}>
      <div className="col gap-2">
        <Switch label="Звук" hint="Клики, коммиты, заказы и ачивки" value={sound} onChange={(v) => update({ sound: v })} />
        <Switch label="Музыка" hint="Тихий фоновый эмбиент" value={music} onChange={(v) => update({ music: v })} />
        <Switch label="Вибрация" hint="Тактильный отклик на действия" value={haptics} onChange={(v) => update({ haptics: v })} />
      </div>
      <div className="divider" />
      <button type="button" className="btn btn--block" disabled={busy} onClick={() => { setBusy(true); restore().finally(() => setBusy(false)); }}>
        {busy ? 'Проверяем…' : 'Восстановить покупки'}
      </button>
      <div className="mute" style={{ fontSize: 11.5, marginTop: 14, textAlign: 'center' }}>Вайбкодер: путь к успеху · v1.1.0</div>
    </Sheet>
  );
}

export const Hud = memo(function Hud() {
  const s = useGame(selectSave);
  const lastTapAt = useGame((g) => g.lastTapAt);
  const flash = useGame((g) => g.levelUpFlash);
  const [open, setOpen] = useState(false);
  const need = xpForLevel(s.level);
  const xp = s.level >= MAX_LEVEL ? 1 : Math.min(1, s.xp / need);
  const resting = isResting(s, lastTapAt);
  const r = regen(s, resting);
  const net = passiveIncome(s) - housingUpkeep(s);
  const boosted = s.boostUntil > Date.now() && s.boostMult > 1;
  const recent = Date.now() - flash < 1500;
  // Шторка рендерится вне <header class="hud">: у шапки pointer-events: none,
  // внутри неё настройки были бы некликабельны и зажаты в её габаритах.
  return (
    <>
      <header className="hud">
      <div className="hud__row">
        <div className="hud__wallet">
          <span className="hud__tokens">◈ {fmt(s.tokens)}</span>
          {Math.abs(net) > 0.005 ? <span className={`hud__income${net < 0 ? ' hud__income--minus' : ''}`}>{net >= 0 ? '+' : '−'}{fmt(Math.abs(net))}/с</span> : null}
          {boosted ? <span className="badge badge--cyan" style={{ marginLeft: 4 }}>×{s.boostMult}</span> : null}
          {s.gpu > 0 ? <span className="hud__gpu">⚡ {fmt(s.gpu)}</span> : null}
        </div>
        <div className="grow" />
        <div className={`hud__level${recent ? ' hud__level--flash' : ''}`}>
          <div className="hud__level-badge">{s.level}</div>
          <div className="hud__level-text">
            <div className="hud__level-title">{levelTitle(s.level)}</div>
            <div className="mute mono">{s.level >= MAX_LEVEL ? 'максимум' : `${fmt(s.xp)} / ${fmt(need)} XP`}</div>
          </div>
        </div>
        <button type="button" className="hud__gear" aria-label="Настройки" onClick={() => setOpen(true)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15.5A3.5 3.5 0 1 0 12 8.5a3.5 3.5 0 0 0 0 7Zm7.4-2.6.1-.9-.1-.9 1.9-1.5-1.8-3.1-2.3.8a7 7 0 0 0-1.5-.9L15.3 3h-3.6l-.4 2.4c-.5.2-1 .5-1.5.9l-2.3-.8-1.8 3.1 1.9 1.5-.1.9.1.9-1.9 1.5 1.8 3.1 2.3-.8c.5.4 1 .7 1.5.9l.4 2.4h3.6l.4-2.4c.5-.2 1-.5 1.5-.9l2.3.8 1.8-3.1-1.9-1.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <div style={{ marginTop: 8 }}><Progress value={xp} variant="purple" thin /></div>
      <div className="hud__stats">
        <StatBar label="Энергия" value={s.stats.energy} max={maxEnergy(s)} kind="energy" lowThreshold={15} rate={r.energy} />
        <StatBar label="Фокус" value={s.stats.focus} max={maxFocus(s)} kind="focus" lowThreshold={15} rate={r.focus - productsFocusDrain(s)} />
        <StatBar label="Настроение" value={s.stats.mood} max={maxMood(s)} kind="mood" lowThreshold={15} rate={r.mood - moodDecay(s)} />
      </div>
      {resting && s.stats.energy < maxEnergy(s) ? <div className="hud__rest"><Icon id="ui-mood" size={14} radius={4} /> Отдых: восстановление ×1,5</div> : null}
      </header>
      <SettingsSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
});

const TABS: { id: 'code' | 'orders' | 'upgrades' | 'bank' | 'profile'; label: string; icon: string }[] = [
  { id: 'code', label: 'Код', icon: 'ui-code' },
  { id: 'orders', label: 'Заказы', icon: 'ui-orders' },
  { id: 'upgrades', label: 'Развитие', icon: 'ui-products' },
  { id: 'bank', label: 'Банк', icon: 'ui-bank' },
  { id: 'profile', label: 'Профиль', icon: 'ui-profile' },
];

export const TabBar = memo(function TabBar() {
  const tab = useGame((s) => s.tab);
  const setTab = useGame((s) => s.setTab);
  const hasEvent = useGame((s) => s.save.pendingEvent !== null);
  const hasRescue = useGame((s) => !!s.lastFailed && s.lastFailed.until > Date.now());
  return (
    <nav className="tabbar" role="tablist" aria-label="Основные разделы">
      {TABS.map((t) => {
        const active = t.id === tab;
        const dot = t.id === 'orders' && (hasEvent || hasRescue);
        return (
          <button key={t.id} type="button" role="tab" aria-selected={active} className={`tabbar__btn${active ? ' tabbar__btn--active' : ''}`} onClick={() => setTab(t.id)}>
            <span className="tabbar__icon">
              <Icon id={t.icon} size={24} radius={7} style={{ opacity: active ? 1 : 0.55, transition: 'opacity 120ms linear' }} />
              {dot ? <span className="tabbar__dot" /> : null}
            </span>
            <span>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
});
