import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth, useMyAds, useToasts, useWallet } from '../store/app';
import { formatPrice, formatPublishedAt, formatViews } from '../lib/format';
import Modal from '../components/Modal';
import { IconCheck, IconInfo, IconWallet } from '../components/icons';
import type { Ad, AdStatus } from '../types';

const TABS: { id: AdStatus; label: string }[] = [
  { id: 'published', label: 'Опубликованные' },
  { id: 'moderation', label: 'На модерации' },
  { id: 'rejected', label: 'Отклонённые' },
  { id: 'inactive', label: 'Неактивные' },
  { id: 'sold', label: 'Проданные' },
];

const PACKAGES = [
  { id: 'raise', title: 'Поднятие', kufy: 5 },
  { id: 'highlight', title: 'Выделение на 7 дней', kufy: 10 },
  { id: 'vip', title: 'VIP-закрепление', kufy: 20 },
];

export default function MyAdsPage() {
  const { status } = useParams();
  const active = (TABS.find((t) => t.id === status)?.id ?? 'published') as AdStatus;
  const { user } = useAuth();
  const { ads, setStatus, update, remove } = useMyAds();
  const wallet = useWallet();
  const push = useToasts((s) => s.push);
  const [promote, setPromote] = useState<Ad | null>(null);
  const [moderation, setModeration] = useState<Ad | null>(null);

  // Имитация модерации: объявления, отправленные > 8 секунд назад, публикуются.
  useEffect(() => {
    const timer = setInterval(() => {
      useMyAds.getState().ads.forEach((a) => {
        if (a.status === 'moderation' && Date.now() - new Date(a.publishedAt).getTime() > 8000) {
          setStatus(a.id, 'published');
        }
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [setStatus]);

  if (!user) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>Войдите, чтобы управлять объявлениями</h3>
          <Link to="/login?ref=/account/my_ads/published" className="btn btn-primary mt-16">Войти</Link>
        </div>
      </div>
    );
  }

  const list = ads.filter((a) => a.status === active);
  const counts = Object.fromEntries(TABS.map((t) => [t.id, ads.filter((a) => a.status === t.id).length]));

  const buy = (pkg: (typeof PACKAGES)[number]) => {
    if (!promote) return;
    if (!wallet.spend(pkg.kufy)) {
      push('Недостаточно куфов. Пополните кошелёк.', 'error');
      return;
    }
    update(promote.id, { vip: pkg.id === 'vip' });
    push(`Услуга «${pkg.title}» применена`, 'success');
    setPromote(null);
  };

  return (
    <div className="page">
      <div className="container">
        <nav className="breadcrumbs">
          <Link to="/account">Профиль</Link><span className="sep">/</span><span>Мои объявления</span>
        </nav>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h1 className="page-title" style={{ margin: 0 }}>Мои объявления</h1>
          <div className="row">
            <span className="pill"><IconWallet size={14} /> {wallet.kufy} куфов</span>
            <Link to="/add" className="btn btn-primary">Подать объявление</Link>
          </div>
        </div>

        <div className="tabs">
          {TABS.map((t) => (
            <Link key={t.id} to={`/account/my_ads/${t.id}`} className={t.id === active ? 'active' : ''}>
              {t.label}{counts[t.id] ? ` · ${counts[t.id]}` : ''}
            </Link>
          ))}
        </div>

        {list.length === 0 ? (
          <div className="empty">
            <h3>Здесь пока пусто</h3>
            <p>{active === 'moderation' ? 'Объявления попадают сюда сразу после подачи.' : 'В этой вкладке нет объявлений.'}</p>
            <Link to="/add" className="btn btn-primary mt-16">Подать объявление</Link>
          </div>
        ) : (
          list.map((ad) => (
            <div className="ad-row-manage" key={ad.id}>
              {ad.images[0] ? <img className="thumb" src={ad.images[0]} alt="" /> : <div className="thumb" />}
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <span className={`status-pill status-${ad.status}`}>
                    {ad.status === 'published' ? 'Опубликовано' : ad.status === 'moderation' ? 'На модерации' : ad.status === 'rejected' ? 'Отклонено' : ad.status === 'sold' ? 'Продано' : 'Неактивно'}
                  </span>
                  {ad.vip && <span className="badge badge-vip">VIP</span>}
                  <span className="small muted">№{ad.id}</span>
                </div>
                <Link to={`/item/${ad.id}`} className="card-title" style={{ marginTop: 6, fontSize: 15, display: 'block' }}>{ad.title}</Link>
                <div className="row small muted" style={{ gap: 10, marginTop: 4 }}>
                  <b style={{ color: 'var(--text)' }}>{formatPrice(ad.price, ad.pricePrefix)}</b>
                  <span>{formatPublishedAt(ad.publishedAt)}</span>
                  <span>{formatViews(ad.views)}</span>
                </div>
                {ad.status === 'rejected' && (
                  <div className="warn-box mt-8">
                    Причина отклонения: {ad.rejectionReason ?? 'не указана'}. 
                    <button className="link-green" style={{ marginLeft: 6 }} onClick={() => setModeration(ad)}>Исправить и отправить снова</button>
                  </div>
                )}
              </div>
              <div className="stack" style={{ minWidth: 150 }}>
                {ad.status === 'published' && (
                  <>
                    <button className="btn btn-secondary btn-sm" onClick={() => setPromote(ad)}>Продвинуть</button>
                    <button className="btn btn-outline btn-sm" onClick={() => { update(ad.id, { status: 'inactive' }); push('Объявление деактивировано'); }}>Деактивировать</button>
                    <button className="btn btn-outline btn-sm" onClick={() => { setStatus(ad.id, 'sold'); push('Отмечено как проданное', 'success'); }}>Продано</button>
                  </>
                )}
                {ad.status === 'moderation' && (
                  <span className="small muted"><IconInfo size={13} /> Обычно до 30 минут</span>
                )}
                {ad.status === 'inactive' && (
                  <button className="btn btn-primary btn-sm" onClick={() => { setStatus(ad.id, 'published'); push('Объявление активировано', 'success'); }}>Активировать</button>
                )}
                {ad.status === 'sold' && (
                  <button className="btn btn-outline btn-sm" onClick={() => setStatus(ad.id, 'published')}>Вернуть в продажу</button>
                )}
                {ad.status === 'rejected' && (
                  <button className="btn btn-primary btn-sm" onClick={() => setModeration(ad)}>Исправить</button>
                )}
                <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => { remove(ad.id); push('Объявление удалено'); }}>Удалить</button>
              </div>
            </div>
          ))
        )}

        <div className="info-box mt-24">
          На Куфаре удалённое объявление нельзя восстановить, а деактивированное можно включить снова.
          Для частных профилей действуют лимиты бесплатных объявлений; сверх лимита — пакеты.
        </div>
      </div>

      {promote && (
        <Modal title="Продвижение объявления" onClose={() => setPromote(null)}>
          <p className="small muted" style={{ marginBottom: 12 }}>
            «{promote.title}» · баланс {wallet.kufy} куфов
          </p>
          <div className="stack">
            {PACKAGES.map((p) => (
              <div key={p.id} className="help-card row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <b>{p.title}</b>
                  <div className="small muted">{p.kufy} куфов</div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => buy(p)}>Купить</button>
              </div>
            ))}
          </div>
          <div className="divider" />
          <Link to="/account/wallet" className="link-green">Пополнить кошелёк</Link>
        </Modal>
      )}

      {moderation && (
        <Modal title="Отправить на модерацию" onClose={() => setModeration(null)}>
          <div className="form">
            <div className="warn-box">Причина предыдущего отклонения: {moderation.rejectionReason ?? 'нарушение правил'}</div>
            <div className="field">
              <label>Что исправили?</label>
              <textarea className="textarea" placeholder="Например: убрали ссылку на сторонний сайт с фото" />
            </div>
            <button
              className="btn btn-primary btn-block"
              onClick={() => {
                update(moderation.id, { status: 'moderation', publishedAt: new Date().toISOString() });
                push('Объявление снова на модерации', 'success');
                setModeration(null);
              }}
            >
              <IconCheck size={16} /> Отправить на модерацию
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
