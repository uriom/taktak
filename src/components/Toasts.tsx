import type { CSSProperties } from 'react';

const colors: Record<string, string> = {
  success: '#0d7a46',
  error: '#b33633',
  info: '#1f2a33',
};

export default function Toasts({ items }: { items: { id: number; text: string; kind: string }[] }) {
  if (!items.length) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="toast" style={{ background: colors[t.kind] ?? colors.info } as CSSProperties}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
