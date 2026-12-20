import { Link } from 'react-router-dom';
import { CATEGORIES } from '../data/categories';
import { DEMO_ADS, TOTAL_ADS_LABEL } from '../data/demoAds';
import { AdBadges } from '../components/AdCard';
import { formatPrice, formatPublishedAt } from '../lib/format';
import { useFavorites } from '../store/app';
import { IconHeart, IconChevronRight } from '../components/icons';

function Tiles() {
  return (
    <div className="tiles">
      {CATEGORIES.map((c) => (
        <Link className="tile" key={c.slug} to={`/l/${c.slug}`}>
          <span className="tile-icon" style={{ background: c.color }} aria-hidden>{c.icon}</span>
          <span className="tile-name">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}

function PromoBanners() {
  return (
    <div className="banners">
      <div className="banner banner-1">
        <div className="banner-emoji" aria-hidden>🎁</div>
        <p>Подарки к Новому году</p>
        <h3>Найдите то, что нужно</h3>
        <p>Тысячи объявлений в вашем городе — от техники до недвижимости</p>
        <Link to="/l" className="btn">Смотреть объявления</Link>
        <div className="banner-dots"><span className="active" /><span /><span /><span /></div>
      </div>
      <div className="banner banner-2">
        <div className="banner-emoji" aria-hidden>🏠</div>
        <p>Куфар Путешествия</p>
        <h3>Жильё на сутки</h3>
        <p>Квартиры, дома и отели</p>
        <Link to="/help/travel" className="btn">Забронировать</Link>
        <div className="banner-dots"><span className="active" /><span /><span /></div>
      </div>
    </div>
  );
}

function FeedCard({ ad }: { ad: (typeof DEMO_ADS)[number] }) {
  const { ids, toggle } = useFavorites();
  const active = ids.includes(ad.id);
  return (
    <Link to={`/item/${ad.id}`} className="card">
      <div className="card-media">
        <img src={ad.images[0]} alt={ad.title} />
        <button
          className={`fav-btn ${active ? 'active' : ''}`}
          aria-label="В избранное"
          onClick={(e) => { e.preventDefault(); toggle(ad.id); }}
        >
          <IconHeart size={16} />
        </button>
        <AdBadges ad={ad} />
      </div>
      <div className="card-price">{formatPrice(ad.price, ad.pricePrefix)}</div>
      <div className="card-title">{ad.title}</div>
      <div className="card-meta">
        <span>{ad.city}</span>
        <span>{formatPublishedAt(ad.publishedAt)}</span>
      </div>
    </Link>
  );
}

export default function HomePage() {
  return (
    <div className="page">
      <div className="container">
        <Tiles />
        <PromoBanners />

        <div className="row" style={{ justifyContent: 'space-between', marginTop: 28, alignItems: 'baseline' }}>
          <h1 className="page-title">
            Все объявления <span className="muted" style={{ fontWeight: 400 }}>в Беларуси</span>
            <span className="results-count">{TOTAL_ADS_LABEL}</span>
          </h1>
          <Link to="/l" className="link-green row" style={{ gap: 4 }}>
            Все разделы <IconChevronRight size={15} />
          </Link>
        </div>
        <p className="page-sub" style={{ marginTop: 4 }}>
          Демонстрационная выдача: структура карточек, фильтров и сортировок повторяет kufar.by.
        </p>

        <div className="ad-grid" style={{ marginTop: 18 }}>
          {DEMO_ADS.slice(0, 12).map((ad) => (
            <FeedCard key={ad.id} ad={ad} />
          ))}
        </div>

        <div className="mt-24">
          <Link to="/l" className="btn btn-outline">Показать больше объявлений</Link>
        </div>

        <section className="section">
          <h2>Популярные разделы</h2>
          <div className="chips-row">
            {CATEGORIES.flatMap((c) => c.subcategories.slice(0, 3).map((s) => (
              <Link key={c.slug + s.slug} className="chip" to={`/l/${c.slug}/${s.slug}`}>{s.name}</Link>
            )))}
          </div>
        </section>

        <section className="section">
          <h2>Почему Куфар</h2>
          <div className="help-grid">
            <div className="help-card">
              <h3>Проверенные объявления</h3>
              <p>Каждое объявление проходит ручную модерацию перед публикацией — обычно в течение 30 минут.</p>
            </div>
            <div className="help-card">
              <h3>Безопасная сделка</h3>
              <p>Куфар Оплата удерживает деньги до получения товара, а Куфар Доставка привозит его домой.</p>
            </div>
            <div className="help-card">
              <h3>Продвижение</h3>
              <p>Поднятие, VIP-закрепление и выделение помогают продать быстрее. Оплата — куфами.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
