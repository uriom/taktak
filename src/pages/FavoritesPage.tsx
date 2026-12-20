import { Link } from 'react-router-dom';
import { useFavorites, useMyAds } from '../store/app';
import { getAdById } from '../lib/api';
import AdCard from '../components/AdCard';

export default function FavoritesPage() {
  const ids = useFavorites((s) => s.ids);
  const myAds = useMyAds((s) => s.ads);
  const ads = ids.map((id) => getAdById(id, myAds)).filter(Boolean) as NonNullable<ReturnType<typeof getAdById>>[];

  return (
    <div className="page">
      <div className="container">
        <nav className="breadcrumbs">
          <Link to="/">Куфар</Link><span className="sep">/</span><span>Избранное</span>
        </nav>
        <h1 className="page-title">Избранное</h1>
        <p className="page-sub" style={{ marginBottom: 18 }}>
          Сохранённые объявления. На Куфаре здесь же хранятся избранные поиски и продавцы.
        </p>

        {ads.length === 0 ? (
          <div className="empty">
            <h3>В избранном пока пусто</h3>
            <p>Нажимайте на сердечко в карточке объявления, чтобы сохранить его.</p>
            <Link to="/l" className="btn btn-primary mt-16">Смотреть объявления</Link>
          </div>
        ) : (
          <div className="ad-grid">
            {ads.map((ad) => <AdCard key={ad.id} ad={ad} />)}
          </div>
        )}
      </div>
    </div>
  );
}
