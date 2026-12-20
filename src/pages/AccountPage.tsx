import { Link } from 'react-router-dom';
import { useAuth, useFavorites, useMyAds, useWallet } from '../store/app';
import { formatNumber } from '../lib/format';
import { IconCheck, IconList, IconSettings, IconShield, IconWallet } from '../components/icons';

export default function AccountPage() {
  const { user } = useAuth();
  const ads = useMyAds((s) => s.ads);
  const kufy = useWallet((s) => s.kufy);
  const favs = useFavorites((s) => s.ids);

  if (!user) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>Вы не вошли в профиль</h3>
          <p>Войдите, чтобы увидеть свои объявления, избранное и настройки.</p>
          <Link to="/login?ref=/account" className="btn btn-primary mt-16">Войти</Link>
        </div>
      </div>
    );
  }

  const published = ads.filter((a) => a.status === 'published').length;
  const views = ads.reduce((n, a) => n + a.views, 0);

  return (
    <div className="page">
      <div className="container">
        <div className="account-layout">
          <aside className="account-nav">
            <Link to="/account" className="active">Профиль</Link>
            <Link to="/account/my_ads/published">Мои объявления</Link>
            <Link to="/favorites">Избранное</Link>
            <Link to="/messages">Сообщения</Link>
            <Link to="/account/wallet">Кошелёк и куфы</Link>
            <Link to="/account/settings/personal_info">Настройки</Link>
            <Link to="/help">Помощь</Link>
          </aside>

          <div>
            <div className="account-head">
              <span className="avatar avatar-lg">{user.name.slice(0, 1).toUpperCase()}</span>
              <div>
                <h1>{user.name}</h1>
                <div className="small muted">{user.email} · {user.phone || 'номер не указан'}</div>
                <div className="row" style={{ gap: 6, marginTop: 6 }}>
                  <span className="pill">{user.type === 'private' ? 'Частный профиль' : 'Бизнес-профиль'}</span>
                  {user.emailVerified && <span className="badge badge-green"><IconCheck size={12} /> Email подтверждён</span>}
                  {user.phoneVerified ? (
                    <span className="badge badge-green"><IconShield size={12} /> Телефон подтверждён</span>
                  ) : (
                    <span className="badge">Телефон не подтверждён</span>
                  )}
                </div>
              </div>
            </div>

            <div className="help-grid">
              <Link to="/account/my_ads/published" className="help-card">
                <h3><IconList size={16} /> Объявления</h3>
                <p>{published} опубликовано · {ads.length} всего</p>
              </Link>
              <Link to="/favorites" className="help-card">
                <h3>Избранное</h3>
                <p>{favs.length} объявлений сохранено</p>
              </Link>
              <Link to="/account/wallet" className="help-card">
                <h3><IconWallet size={16} /> Кошелёк</h3>
                <p>{formatNumber(kufy)} куфов</p>
              </Link>
            </div>

            <div className="section">
              <h2>Активность</h2>
              <div className="specs">
                <div className="spec"><span className="k">Просмотры объявлений</span><span className="v">{formatNumber(views)}</span></div>
                <div className="spec"><span className="k">На Куфаре с</span><span className="v">{new Date(user.since).toLocaleDateString('ru-RU')}</span></div>
                <div className="spec"><span className="k">Двухэтапная проверка</span><span className="v">{user.twoFactor ? 'Включена' : 'Выключена'}</span></div>
                <div className="spec"><span className="k">Тип профиля</span><span className="v">{user.type === 'private' ? 'Частный' : 'Бизнес'}</span></div>
              </div>
            </div>

            <div className="section">
              <h2>Быстрые действия</h2>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <Link to="/add" className="btn btn-primary">Подать объявление</Link>
                <Link to="/account/settings/personal_info" className="btn btn-outline"><IconSettings size={16} /> Настройки профиля</Link>
                <Link to="/account/settings/security" className="btn btn-outline"><IconShield size={16} /> Безопасность</Link>
              </div>
            </div>

            <div className="section">
              <div className="info-box">
                В реальном кабинете Куфара есть вкладки «Опубликованные», «Ждут оплаты», «На модерации»,
                «Отклонённые», «Неактивные», «Архив», история продвижения и кошелёк куфов.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
