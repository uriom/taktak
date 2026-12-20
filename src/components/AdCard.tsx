import { Link } from 'react-router-dom';
import type { Ad } from '../types';
import { formatPrice, formatPublishedAt } from '../lib/format';
import { useFavorites } from '../store/app';
import { IconHeart, IconTruck, IconShield, IconCard } from './icons';

export function AdBadges({ ad }: { ad: Ad }) {
  return (
    <div className="card-badges">
      {ad.vip && <span className="badge badge-vip">VIP</span>}
      {ad.delivery && <span className="badge"><IconTruck size={12} /> Доставка</span>}
      {ad.safeDeal && <span className="badge badge-green"><IconShield size={12} /> Безопасно</span>}
      {ad.installment && <span className="badge"><IconCard size={12} /> Рассрочка</span>}
    </div>
  );
}

export function FavButton({ id }: { id: number }) {
  const { ids, toggle } = useFavorites();
  const active = ids.includes(id);
  return (
    <button
      className={`fav-btn ${active ? 'active' : ''}`}
      aria-label={active ? 'Убрать из избранного' : 'Добавить в избранное'}
      aria-pressed={active}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(id);
      }}
    >
      <IconHeart size={16} />
    </button>
  );
}

export default function AdCard({ ad, view = 'grid' }: { ad: Ad; view?: 'grid' | 'row' }) {
  const location = [ad.city, ad.district].filter(Boolean).join(', ');
  return (
    <Link to={`/item/${ad.id}`} className={view === 'grid' ? 'card' : 'ad-row'}>
      <div className="card-media">
        {ad.images[0] ? <img src={ad.images[0]} alt={ad.title} loading="lazy" /> : <div style={{ height: '100%' }} />}
        <FavButton id={ad.id} />
        <AdBadges ad={ad} />
        {ad.status === 'sold' && <div className="card-sold">Продано</div>}
      </div>
      <div>
        <div className="card-price">{formatPrice(ad.price, ad.pricePrefix)}</div>
        <div className="card-title">{ad.title}</div>
        <div className="card-meta">
          <span>{location}</span>
          <span>{formatPublishedAt(ad.publishedAt)}</span>
        </div>
      </div>
    </Link>
  );
}
