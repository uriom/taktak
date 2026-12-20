import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CATEGORIES } from '../data/categories';
import { REGIONS } from '../data/regions';
import { useAuth, useFavorites, useMessages, useToasts } from '../store/app';
import {
  IconBell, IconChat, IconChevronDown, IconClose, IconHeart, IconLogout, IconSearch, IconSettings,
  IconUser, IconWallet, IconList,
} from './icons';
import Toasts from './Toasts';

function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Куфар — на главную">
      <svg viewBox="0 0 32 32" fill="none" aria-hidden>
        <circle cx="16" cy="16" r="16" fill="#00a05a" />
        <path d="M10 9v14M10 16l7-7M10 16l7 7" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="22.5" cy="16" r="2.4" fill="#fff" />
      </svg>
      <span>kufar</span>
    </Link>
  );
}

function MegaMenu({ onClose }: { onClose: () => void }) {
  const [active, setActive] = useState(CATEGORIES[0].slug);
  const category = CATEGORIES.find((c) => c.slug === active)!;
  return (
    <div className="mega" onClick={(e) => e.stopPropagation()}>
      <div className="container mega-inner">
        <div className="mega-list">
          {CATEGORIES.map((c) => (
            <button
              key={c.slug}
              className={c.slug === active ? 'active' : ''}
              onMouseEnter={() => setActive(c.slug)}
              onClick={() => setActive(c.slug)}
            >
              <span aria-hidden>{c.icon}</span>
              {c.name}
            </button>
          ))}
        </div>
        <div>
          <div className="mega-cols">
            {category.subcategories.map((s) => (
              <Link key={s.slug} to={`/l/${category.slug}/${s.slug}`} onClick={onClose}>
                {s.name}
              </Link>
            ))}
          </div>
          <div className="divider" />
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <Link className="link-green" to={`/l/${category.slug}`} onClick={onClose}>
              Все объявления в разделе «{category.name}»
            </Link>
            <button className="btn btn-ghost btn-sm" onClick={onClose}>
              Закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SearchBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const params = new URLSearchParams(location.search);

  useEffect(() => {
    setQuery(params.get('query') ?? '');
    setRegion(params.get('rgn') ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (query.trim()) p.set('query', query.trim());
    if (region) p.set('rgn', region);
    navigate(`/l?${p.toString()}`);
  };

  return (
    <form className="search" onSubmit={submit} role="search">
      <IconSearch size={18} />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Поиск объявлений"
        aria-label="Поиск объявлений"
      />
      <label className="search-region">
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          style={{ border: 0, background: 'transparent', outline: 'none', fontSize: 13, color: 'inherit', maxWidth: 120 }}
          aria-label="Регион поиска"
        >
          <option value="">Вся Беларусь</option>
          {REGIONS.map((r) => (
            <option key={r.slug} value={r.slug}>{r.name}</option>
          ))}
        </select>
        <IconChevronDown size={14} />
      </label>
      <button type="submit" className="search-btn" aria-label="Найти">
        <IconSearch size={18} />
      </button>
    </form>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  if (!user) {
    return (
      <Link to="/login" className="btn btn-outline btn-sm" style={{ height: 40, padding: '0 18px' }}>
        Войти
      </Link>
    );
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="user-chip" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}>
        <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
        <span style={{ fontSize: 13, maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {user.name}
        </span>
        <IconChevronDown size={14} />
      </button>
      {open && (
        <div
          role="menu"
          style={{
            position: 'absolute', right: 0, top: 48, width: 240, background: '#fff', border: '1px solid var(--line)',
            borderRadius: 8, boxShadow: 'var(--shadow-pop)', padding: 6, zIndex: 80,
          }}
        >
          <div style={{ padding: '8px 10px' }}>
            <div style={{ fontWeight: 600 }}>{user.name}</div>
            <div className="small muted">{user.email}</div>
            <div className="pill" style={{ marginTop: 6 }}>
              {user.type === 'private' ? 'Частный профиль' : 'Бизнес-профиль'}
            </div>
          </div>
          <div className="divider" style={{ margin: '6px 0' }} />
          {[
            { to: '/account', icon: <IconUser size={17} />, label: 'Профиль' },
            { to: '/account/my_ads/published', icon: <IconList size={17} />, label: 'Мои объявления' },
            { to: '/account/wallet', icon: <IconWallet size={17} />, label: 'Кошелёк и куфы' },
            { to: '/account/settings/personal_info', icon: <IconSettings size={17} />, label: 'Настройки' },
          ].map((i) => (
            <Link key={i.to} to={i.to} onClick={() => setOpen(false)} className="account-nav-link"
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 6, fontSize: 13.5 }}>
              {i.icon}{i.label}
            </Link>
          ))}
          <div className="divider" style={{ margin: '6px 0' }} />
          <button
            onClick={() => { logout(); setOpen(false); }}
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', width: '100%', color: 'var(--danger)', fontSize: 13.5 }}
          >
            <IconLogout size={17} /> Выйти
          </button>
        </div>
      )}
    </div>
  );
}

const TOP_LINKS = [
  ['Недвижимость', '/l/nedvizhimost'],
  ['Путешествия', '/help/travel'],
  ['Авто', '/l/avto-i-zapchasti'],
  ['Услуги', '/l/uslugi'],
  ['Для бизнеса', '/help/business'],
  ['Безопасность', '/help/safety'],
  ['Куфар Карта', '/help/karta'],
  ['Куфар Медиа', '/help/media'],
];

function Header() {
  const [mega, setMega] = useState(false);
  const location = useLocation();
  const favCount = useFavorites((s) => s.ids.length);
  const unread = useMessages((s) => s.dialogs.reduce((n, d) => n + d.unread, 0));
  const { user } = useAuth();

  useEffect(() => setMega(false), [location.pathname, location.search]);

  return (
    <>
      <div className="topbar">
        <div className="container topbar-inner">
          {TOP_LINKS.map(([label, to]) => (
            <Link key={label} to={to}>{label}</Link>
          ))}
          <div className="topbar-right">
            <Link to="/help">Помощь</Link>
            <Link to="/help/rules">Правила</Link>
          </div>
        </div>
      </div>
      <header className="header" style={{ position: 'sticky' }}>
        <div className="container header-inner">
          <Logo />
          <button className="catalog-btn" onClick={() => setMega((v) => !v)} aria-expanded={mega}>
            <span className="burger"><span /><span /><span /></span>
            <span className="catalog-label">Категории</span>
            {mega ? <IconClose size={16} /> : <IconChevronDown size={16} />}
          </button>
          <SearchBar />
          <div className="header-actions">
            <Link to="/add" className="btn btn-primary" style={{ height: 40 }}>
              Подать объявление
            </Link>
            <Link to="/favorites" className="icon-btn" aria-label="Избранное" style={{ position: 'relative' }}>
              <IconHeart size={21} />
              {favCount > 0 && (
                <span style={{ position: 'absolute', top: 2, right: 0, minWidth: 16, height: 16, borderRadius: 8, background: 'var(--green)', color: '#fff', fontSize: 10, display: 'grid', placeItems: 'center', padding: '0 4px' }}>
                  {favCount}
                </span>
              )}
            </Link>
            <Link to="/messages" className="icon-btn" aria-label="Сообщения">
              <IconChat size={21} />
              {unread > 0 && <span className="dot" />}
            </Link>
            <Link to="/account/settings/notifications" className="icon-btn" aria-label="Уведомления">
              <IconBell size={21} />
            </Link>
            <ProfileMenu />
          </div>
        </div>
        <nav className="catnav">
          <div className="container catnav-inner">
            {CATEGORIES.map((c) => (
              <NavLink key={c.slug} to={`/l/${c.slug}`} className={({ isActive }) => (isActive ? 'active' : '')}>
                {c.name}
              </NavLink>
            ))}
          </div>
        </nav>
        {mega && <MegaMenu onClose={() => setMega(false)} />}
        {user && !user.phoneVerified && (
          <div className="container" style={{ paddingBottom: 10 }}>
            <div className="warn-box">
              Номер телефона не подтверждён. Подтвердите его в{' '}
              <Link className="link-green" to="/account/settings/security">настройках безопасности</Link>, чтобы подавать объявления.
            </div>
          </div>
        )}
      </header>
    </>
  );
}

const FOOTER_COLS = [
  {
    title: 'Куфар',
    links: [
      ['О компании', '/help/about'],
      ['Правила размещения', '/help/rules'],
      ['Безопасность', '/help/safety'],
      ['Помощь', '/help'],
    ],
  },
  {
    title: 'Покупателям',
    links: [
      ['Куфар Доставка', '/help/delivery'],
      ['Куфар Оплата', '/help/payment'],
      ['Рассрочка', '/help/installment'],
      ['Избранное', '/favorites'],
    ],
  },
  {
    title: 'Продавцам',
    links: [
      ['Подать объявление', '/add'],
      ['Мои объявления', '/account/my_ads/published'],
      ['Услуги продвижения', '/account/wallet'],
      ['Лимиты', '/help/limits'],
    ],
  },
  {
    title: 'Разделы',
    links: [
      ['Авто', '/l/avto-i-zapchasti'],
      ['Недвижимость', '/l/nedvizhimost'],
      ['Работа', '/l/rabota-i-biznes'],
      ['Все категории', '/l'],
    ],
  },
];

function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-cols">
          {FOOTER_COLS.map((col) => (
            <div key={col.title}>
              <h4>{col.title}</h4>
              {col.links.map(([label, to]) => (
                <Link key={label} to={to}>{label}</Link>
              ))}
            </div>
          ))}
        </div>
        <div className="footer-bottom">
          <div>© 2002–2026 Куфар-клон. Учебный проект, не связан с ООО «Куфар».</div>
          <div className="footer-social">
            <Link to="/help/about">О проекте</Link>
            <Link to="/help/rules">Правила</Link>
            <Link to="/help/privacy">Персональные данные</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const toasts = useToasts((s) => s.items);
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
      <Toasts items={toasts} />
    </>
  );
}
