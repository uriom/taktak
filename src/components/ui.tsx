import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { FX_POOL, TOAST_MS } from '@/game/balance';
import { onFx } from '@/game/fx';
import { useGame } from '@/game/store';
import { Icon } from './Icon';

export const Progress = memo(function Progress({ value, variant = 'accent', thin, label, className }: { value: number; variant?: 'accent' | 'purple' | 'warn'; thin?: boolean; label?: string; className?: string }) {
  const v = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  return (
    <div className={['progress', variant === 'purple' ? 'progress--purple' : '', variant === 'warn' ? 'progress--warn' : '', thin ? 'progress--thin' : '', className ?? ''].filter(Boolean).join(' ')}>
      <div className="progress__fill" style={{ transform: `scaleX(${v})` }} />
      {label ? <span className="progress__label">{label}</span> : null}
    </div>
  );
});

const rate = (v: number) => { const a = Math.abs(v); return a >= 10 ? Math.round(a).toString() : a >= 1 ? a.toFixed(1) : a.toFixed(2); };

export const StatBar = memo(function StatBar({ label, value, max, kind, lowThreshold, rate: r, showValue = true }: { label: string; value: number; max: number; kind: 'energy' | 'focus' | 'mood' | 'rep'; lowThreshold?: number; rate?: number; showValue?: boolean }) {
  const m = max > 0 ? max : 1;
  const v = Math.min(1, Math.max(0, value / m));
  const low = lowThreshold !== undefined && value < lowThreshold;
  const hasRate = r !== undefined && Math.abs(r) > 0.005;
  return (
    <div className={`stat stat--${kind}${low ? ' stat--low' : ''}`}>
      <div className="stat__head">
        <span className="nowrap">{label}</span>
        {showValue ? (
          <span className="stat__value">
            {Math.round(value)}
            {hasRate ? <span className={`stat__rate${r! < 0 ? ' stat__rate--minus' : ''}`}> {r! >= 0 ? '+' : '−'}{rate(r!)}</span> : null}
          </span>
        ) : null}
      </div>
      <div className="stat__track"><div className="stat__fill" style={{ transform: `scaleX(${v})` }} /></div>
    </div>
  );
});

export function Fact({ text, label = 'Что важно знать' }: { text: string; label?: string }) {
  return (
    <div className="fact"><span className="fact__label">{label}</span><span>{text}</span></div>
  );
}

export function KV({ k, v, color }: { k: ReactNode; v: ReactNode; color?: string }) {
  return (
    <div className="kv"><span className="kv__k">{k}</span><span className="kv__v" style={color ? { color } : undefined}>{v}</span></div>
  );
}

export function Sheet({ open, onClose, title, icon, children, footer }: { open: boolean; onClose: () => void; title?: ReactNode; icon?: string; children?: ReactNode; footer?: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (open) { setMounted(true); timer.current = window.setTimeout(() => setShown(true), 16); }
    else { setShown(false); timer.current = window.setTimeout(() => setMounted(false), 340); }
    return () => window.clearTimeout(timer.current);
  }, [open]);
  if (!mounted) return null;
  return (
    <div className={`overlay${shown ? ' overlay--open' : ''}`}>
      <div className="overlay__backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet__handle" />
        {title ? (
          <div className="sheet__head">
            {icon ? <Icon id={icon} size={44} radius={12} /> : null}
            <div className="grow">{title}</div>
            <button type="button" className="btn btn--sm btn--ghost" onClick={onClose} aria-label="Закрыть">✕</button>
          </div>
        ) : null}
        <div className="sheet__body">{children}</div>
        {footer ? <div className="sheet__foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function SheetTitle({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <>
      <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.25 }}>{title}</div>
      {sub ? <div className="dim" style={{ fontSize: 12.5, marginTop: 2 }}>{sub}</div> : null}
    </>
  );
}

export function FxLayer() {
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const idx = useRef(0);
  useEffect(() => onFx(({ text, kind, x, y }) => {
    const i = idx.current % FX_POOL; idx.current += 1;
    const el = nodes.current[i];
    if (!el) return;
    el.textContent = text;
    el.className = `fx fx--${kind}`;
    const jx = x ?? 50 + (Math.random() * 16 - 8);
    el.style.left = `${jx}%`;
    el.style.top = `${y ?? 56}%`;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }), []);
  return (
    <div className="fx-layer" aria-hidden="true">
      {Array.from({ length: FX_POOL }, (_, i) => <div key={i} className="fx" ref={(el) => { nodes.current[i] = el; }} />)}
    </div>
  );
}

export const Toasts = memo(function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  const timers = useRef(new Map<number, number>());
  useEffect(() => {
    const ids = new Set(toasts.map((t) => t.id));
    for (const [id, t] of timers.current) if (!ids.has(id)) { window.clearTimeout(t); timers.current.delete(id); }
    for (const t of toasts) {
      if (timers.current.has(t.id)) continue;
      timers.current.set(t.id, window.setTimeout(() => { timers.current.delete(t.id); dismiss(t.id); }, TOAST_MS));
    }
  }, [toasts, dismiss]);
  useEffect(() => () => { for (const t of timers.current.values()) window.clearTimeout(t); }, []);
  if (!toasts.length) return null;
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}`} onClick={() => dismiss(t.id)} role="status">
          <Icon id={t.icon ?? 'ui-info'} size={34} radius={9} />
          <div className="grow">
            <div className="toast__title">{t.title}</div>
            {t.text ? <div className="toast__text">{t.text}</div> : null}
          </div>
        </div>
      ))}
    </div>
  );
});

export function Empty({ text }: { text: string }) {
  return <div className="empty"><Icon id="ui-empty" size={40} /><span>{text}</span></div>;
}
