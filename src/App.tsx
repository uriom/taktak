import { useEffect, useState } from 'react';
import { unlockAudio } from '@/game/audio';
import * as B from '@/game/balance';
import { fmt, fmtDur } from '@/game/engine/format';
import { adsAreMocked, initAds } from '@/game/platform';
import { useSettings } from '@/game/settings';
import { useGame } from '@/game/store';
import type { TabId } from '@/game/types';
import { useGameLoop } from '@/game/useGameLoop';
import { Hud, TabBar } from '@/components/Hud';
import { Icon } from '@/components/Icon';
import { FxLayer, Sheet, SheetTitle, Toasts } from '@/components/ui';
import { BankScreen } from '@/screens/BankScreen';
import { CodeScreen } from '@/screens/CodeScreen';
import { OrdersScreen } from '@/screens/OrdersScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { UpgradesScreen } from '@/screens/UpgradesScreen';

const TABS: TabId[] = ['code', 'orders', 'upgrades', 'bank', 'profile'];

function OfflineSheet() {
  const report = useGame((s) => s.offlineReport);
  const dismiss = useGame((s) => s.dismissOffline);
  const claimDouble = useGame((s) => s.claimOfflineDouble);
  return (
    <Sheet open={report !== null} onClose={dismiss}
      title={<SheetTitle title="Пока тебя не было" sub={report ? `Продукты работали ${fmtDur(report.seconds)}` : ''} />}
      footer={(
        <div className="row gap-2">
          {report ? <button type="button" className="btn btn--warn grow" onClick={() => claimDouble(report.tokens)}>📺 Забрать ×2</button> : null}
          <button type="button" className="btn btn--primary grow" onClick={dismiss}>Забрать</button>
        </div>
      )}>
      {report ? (
        <div style={{ textAlign: 'center', padding: '8px 0 4px' }}>
          <div className="mute" style={{ fontSize: 12.5 }}>Заработано</div>
          <div className="offline__big">◈ {fmt(report.tokens)}</div>
          <div className="row gap-3" style={{ justifyContent: 'center', marginTop: 12 }}>
            <Icon id="ui-info" size={26} radius={8} />
            <span className="dim" style={{ fontSize: 12, textAlign: 'left', maxWidth: 260 }}>
              В офлайне продукты работают на {Math.round(B.OFFLINE_EFFICIENCY * 100)} %, максимум {B.OFFLINE_HOURS_CAP} часов подряд. Статы за это время тоже подросли.{adsAreMocked() ? ' (Реклама в тестовом режиме.)' : ''}
            </span>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

function DailySheet() {
  const daily = useGame((s) => s.dailyReward);
  const claim = useGame((s) => s.claimDaily);
  const offline = useGame((s) => s.offlineReport);
  const open = daily !== null && offline === null;
  return (
    <Sheet open={open} onClose={claim}
      title={<SheetTitle title={`Ежедневная награда · день ${daily?.day ?? 1}`} sub="Заходи каждый день — награда растёт до 7-го дня" />}
      footer={<button type="button" className="btn btn--primary btn--block" onClick={claim}>Забрать</button>}>
      {daily ? (
        <>
          <div className="daily">
            {Array.from({ length: B.DAILY_STREAK_CAP }, (_, i) => {
              const d = i + 1;
              const cur = Math.min(daily.day, B.DAILY_STREAK_CAP) === d;
              const past = d < Math.min(daily.day, B.DAILY_STREAK_CAP);
              return (
                <div key={d} className={`daily__cell${cur ? ' daily__cell--cur' : ''}${past ? ' daily__cell--past' : ''}`}>
                  <span className="daily__day">{d}</span>
                  <Icon id={d >= B.DAILY_GPU_ON_STREAK ? 'ui-gpu' : d >= 3 ? 'ui-star' : 'ui-token'} size={22} radius={6} />
                </div>
              );
            })}
          </div>
          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <div className="offline__big">◈ {fmt(daily.tokens)}{daily.gpu ? <span style={{ color: 'var(--warn)' }}> · ⚡ {daily.gpu}</span> : null}</div>
            <div className="mute" style={{ fontSize: 12, marginTop: 4 }}>Награда растёт вместе с уровнем</div>
          </div>
        </>
      ) : null}
    </Sheet>
  );
}

export default function App() {
  const ready = useGame((s) => s.ready);
  const boot = useGame((s) => s.boot);
  const tab = useGame((s) => s.tab);
  const loadSettings = useSettings((s) => s.load);
  const [visited, setVisited] = useState<Set<TabId>>(() => new Set(['code']));

  useEffect(() => {
    void loadSettings().then(() => boot());
    void initAds();
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    const noZoom = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    let lastEnd = 0;
    const noDouble = (e: TouchEvent) => { const t = Date.now(); if (t - lastEnd < 300) e.preventDefault(); lastEnd = t; };
    document.addEventListener('touchstart', noZoom, { passive: false });
    document.addEventListener('touchend', noDouble, { passive: false });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    return () => { window.removeEventListener('pointerdown', unlock); document.removeEventListener('touchstart', noZoom); document.removeEventListener('touchend', noDouble); };
  }, [boot, loadSettings]);
  useGameLoop();
  useEffect(() => { setVisited((v) => (v.has(tab) ? v : new Set(v).add(tab))); }, [tab]);

  const idx = TABS.indexOf(tab);
  return (
    <div className="app">
      <Hud />
      <main className="app__screens">
        {TABS.map((t, i) => {
          const active = t === tab;
          if (!visited.has(t)) return null; // ленивый монтаж, дальше экраны живут постоянно
          return (
            <section key={t} className={`screen${active ? '' : ' screen--hidden'}`} style={{ transform: `translate3d(${(i - idx) * 26}%, 0, 0)`, opacity: active ? 1 : 0, zIndex: active ? 2 : 1 }} aria-hidden={!active}>
              {t === 'code' ? <CodeScreen /> : t === 'orders' ? <OrdersScreen /> : t === 'upgrades' ? <UpgradesScreen /> : t === 'bank' ? <BankScreen /> : <ProfileScreen />}
            </section>
          );
        })}
      </main>
      <FxLayer />
      <Toasts />
      <TabBar />
      {!ready ? <div className="boot"><span className="boot__spinner" />Компилируем вайб…</div> : null}
      <OfflineSheet />
      <DailySheet />
    </div>
  );
}
