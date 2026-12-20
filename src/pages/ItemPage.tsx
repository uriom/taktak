import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Gallery from '../components/Gallery';
import Modal from '../components/Modal';
import AdCard, { AdBadges, FavButton } from '../components/AdCard';
import { getAdById, getSeller, getSimilar } from '../lib/api';
import { formatFullDate, formatPhone, formatPrice, formatPublishedAt, formatSellerSince, formatViews } from '../lib/format';
import { getCategory, getSubcategory } from '../data/categories';
import { DEMO_ADS } from '../data/demoAds';
import { useFavorites, useMessages, useMyAds, useToasts } from '../store/app';
import { IconCard, IconCheck, IconHeart, IconInfo, IconPhone, IconShare, IconShield, IconStar, IconTruck } from '../components/icons';

const QUICK_QUESTIONS = [
  'Здравствуйте. Еще продаёте?',
  'Здравствуйте. Как забрать?',
  'Здравствуйте. Торг уместен?',
];

export default function ItemPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const myAds = useMyAds((s) => s.ads);
  const ad = useMemo(() => getAdById(Number(id), myAds), [id, myAds]);
  const push = useToasts((s) => s.push);
  const startDialog = useMessages((s) => s.startDialog);
  const { ids, toggle } = useFavorites();

  const [phoneOpen, setPhoneOpen] = useState(false);
  const [complain, setComplain] = useState(false);
  const [reason, setReason] = useState('Неверная категория');
  const [showFullPhone, setShowFullPhone] = useState(false);

  if (!ad) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>Объявление не найдено</h3>
          <p>Возможно, оно удалено или снято с публикации.</p>
          <Link to="/l" className="btn btn-primary mt-16">К объявлениям</Link>
        </div>
      </div>
    );
  }

  const seller = getSeller(ad.sellerId);
  const category = getCategory(ad.category);
  const sub = getSubcategory(ad.category, ad.subcategory);
  const similar = getSimilar(ad, myAds);
  const fav = ids.includes(ad.id);

  const ask = (text: string) => {
    if (!seller) return;
    startDialog(ad.id, seller.name, text);
    navigate('/messages');
  };

  const shareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      push('Ссылка скопирована', 'success');
    } catch {
      push(`Ссылка: ${window.location.href}`);
    }
  };

  return (
    <div className="page">
      <div className="container">
        <nav className="breadcrumbs">
          <Link to="/">Куфар</Link>
          <span className="sep">/</span>
          <Link to={`/l/${ad.category}`}>{category?.name ?? 'Категория'}</Link>
          <span className="sep">/</span>
          <Link to={`/l/${ad.category}/${ad.subcategory}`}>{sub?.name ?? 'Подкатегория'}</Link>
          <span className="sep">/</span>
          <span>Объявление №{ad.id}</span>
        </nav>

        {ad.status === 'moderation' && (
          <div className="warn-box" style={{ marginBottom: 16 }}>
            Объявление на модерации. На реальном Куфаре проверка занимает до 30 минут (с 7:00 до 00:00).
          </div>
        )}
        {ad.status === 'rejected' && (
          <div className="warn-box" style={{ marginBottom: 16 }}>
            Объявление отклонено модератором. Причина: {ad.rejectionReason ?? 'нарушение правил размещения'}.
          </div>
        )}

        <div className="item-layout">
          <Gallery images={ad.images} title={ad.title} />

          <div className="item-main">
            <div className="item-head">
              <div>
                <h1 className="item-title">{ad.title}</h1>
              </div>
              <div className="item-actions">
                <button className="share-btn" onClick={shareLink}><IconShare size={16} /> Поделиться</button>
                <button
                  className="share-btn"
                  onClick={() => toggle(ad.id)}
                  style={fav ? { color: 'var(--danger)' } : undefined}
                >
                  <IconHeart size={16} /> {fav ? 'В избранном' : 'В избранное'}
                </button>
              </div>
            </div>

            <div className="item-price">{formatPrice(ad.price, ad.pricePrefix)}</div>
            <div className="item-loc">
              {ad.city}{ad.district ? `, ${ad.district}` : ''} · {formatPublishedAt(ad.publishedAt)} · {formatViews(ad.views)}
            </div>

            <div className="quick-q" style={{ marginTop: 8 }}>
              {ad.condition === 'new' && <span className="badge badge-green"><IconCheck size={12} /> Новое</span>}
              {ad.delivery && <span className="badge"><IconTruck size={12} /> Доставка</span>}
              {ad.safeDeal && <span className="badge badge-green"><IconShield size={12} /> Куфар Оплата</span>}
              {ad.installment && <span className="badge"><IconCard size={12} /> Рассрочка</span>}
            </div>

            <div className="seller-card">
              <div className="seller-top">
                <span className="avatar avatar-lg">{seller?.name.slice(0, 1)}</span>
                <div>
                  <div className="seller-name">{seller?.name}</div>
                  <div className="seller-type">
                    {seller?.type === 'company' ? 'Компания' : 'Частное лицо'}
                    {seller?.online && <span className="online"> · Онлайн</span>}
                  </div>
                  <div className="small muted">
                    На Куфаре с {formatSellerSince(seller?.since ?? new Date().toISOString())}
                    {' · '}Объявлений: {DEMO_ADS.filter((a) => a.sellerId === ad.sellerId).length}
                  </div>
                  <div className="row small" style={{ gap: 4, color: 'var(--text-2)', marginTop: 2 }}>
                    <IconStar size={13} /> 4.8 · 12 отзывов
                  </div>
                </div>
              </div>

              <div className="phone-box">
                <button className="btn btn-primary" onClick={() => { setPhoneOpen(true); setShowFullPhone(true); }}>
                  <IconPhone size={17} /> Показать телефон
                </button>
                <button className="btn btn-outline" onClick={() => ask('Здравствуйте. Еще продаёте?')}>
                  Написать
                </button>
              </div>

              <div className="quick-q">
                {QUICK_QUESTIONS.map((q) => (
                  <button key={q} className="chip" onClick={() => ask(q)}>{q}</button>
                ))}
              </div>
            </div>

            <div className="section">
              <h2>Характеристики</h2>
              <div className="specs">
                {ad.attributes.map((a) => (
                  <div className="spec" key={a.label}>
                    <span className="k">{a.label}</span>
                    <span className="v">{a.value}</span>
                  </div>
                ))}
                <div className="spec">
                  <span className="k">Состояние</span>
                  <span className="v">{ad.condition === 'new' ? 'Новое' : 'Б/у'}</span>
                </div>
                <div className="spec">
                  <span className="k">Размещено</span>
                  <span className="v">{formatFullDate(ad.publishedAt)}</span>
                </div>
              </div>
            </div>

            <div className="section">
              <h2>Описание</h2>
              <p className="description">{ad.description}</p>
            </div>

            <div className="section">
              <h2>Покупка в рассрочку</h2>
              <div className="credit-card">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span>Куфар Рассрочка / Халва</span>
                  <b>{formatPrice(ad.price ? Math.round(ad.price / 6) : 0)} / мес.</b>
                </div>
                <p className="small muted mt-8">
                  Расчёт справочный: 6 платежей без переплаты. Итоговые условия определяет банк после одобрения заявки.
                </p>
              </div>
            </div>

            <div className="section">
              <div className="info-box row" style={{ gap: 10, alignItems: 'flex-start' }}>
                <IconInfo size={18} />
                <div>
                  Не переводите предоплату незнакомым продавцам и не сообщайте коды из SMS.
                  Безопаснее встречаться лично или использовать Куфар Оплату.{' '}
                  <Link to="/help/safety" className="link-green">Правила безопасности</Link>
                </div>
              </div>
            </div>

            <div className="mt-16 row" style={{ gap: 12 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setComplain(true)}>Пожаловаться на объявление</button>
              <span className="small muted">№{ad.id}</span>
            </div>
          </div>
        </div>

        {similar.length > 0 && (
          <section className="section">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ margin: 0 }}>Похожие предложения</h2>
              <span className="small muted">Подобрали для вас похожие объявления</span>
            </div>
            <div className="ad-grid">
              {similar.map((a) => <AdCard key={a.id} ad={a} />)}
            </div>
          </section>
        )}
      </div>

      {phoneOpen && (
        <Modal title="Телефон продавца" onClose={() => setPhoneOpen(false)}>
          <div className="center">
            <span className="avatar avatar-lg" style={{ margin: '0 auto 10px' }}>{seller?.name.slice(0, 1)}</span>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{seller?.name}</div>
            <div className="small muted">{ad.city}</div>
            <div style={{ fontSize: 22, fontWeight: 700, margin: '16px 0' }}>
              {showFullPhone ? formatPhone(seller?.phone ?? '') : '+375 (29) •••-••-••'}
            </div>
            <button
              className="btn btn-primary btn-block"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(seller?.phone ?? '');
                  push('Номер скопирован', 'success');
                } catch { push('Не удалось скопировать'); }
              }}
            >
              Скопировать номер
            </button>
            <p className="small muted mt-16">
              На Куфаре номер скрыт до нажатия «Показать телефон» — так работает защита от парсеров и спама.
            </p>
          </div>
        </Modal>
      )}

      {complain && (
        <Modal title="Пожаловаться на объявление" onClose={() => setComplain(false)}>
          <div className="form">
            <div className="field">
              <label>Причина жалобы</label>
              <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
                <option>Неверная категория</option>
                <option>Запрещённый товар</option>
                <option>Мошенничество</option>
                <option>Недостоверная информация</option>
                <option>Дубликат объявления</option>
              </select>
            </div>
            <div className="field">
              <label>Комментарий</label>
              <textarea className="textarea" placeholder="Опишите проблему" />
            </div>
            <button
              className="btn btn-primary btn-block"
              onClick={() => { setComplain(false); push('Жалоба отправлена модератору', 'success'); }}
            >
              Отправить жалобу
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
