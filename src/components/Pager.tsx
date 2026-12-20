import { IconChevronLeft, IconChevronRight } from './icons';

interface Props {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}

export default function Pager({ page, totalPages, onPage }: Props) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
  );
  return (
    <nav className="pagination" aria-label="Страницы">
      <button onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Назад">
        <IconChevronLeft size={16} />
      </button>
      {pages.map((p, i) => (
        <span key={p} className="row" style={{ gap: 6 }}>
          {i > 0 && pages[i - 1] !== p - 1 && <span className="muted">…</span>}
          <button className={p === page ? 'active' : ''} onClick={() => onPage(p)}>{p}</button>
        </span>
      ))}
      <button onClick={() => onPage(page + 1)} disabled={page >= totalPages} aria-label="Вперёд">
        <IconChevronRight size={16} />
      </button>
    </nav>
  );
}
