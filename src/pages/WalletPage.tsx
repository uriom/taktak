import { Link } from 'react-router-dom';
import { useAuth, useToasts, useWallet } from '../store/app';
import { formatNumber } from '../lib/format';
import { IconCard, IconWallet } from '../components/icons';

const TOPUPS = [100, 500, 1000, 5000];
const SERVICES = [
  { title: 'Поднятие', price: 5, desc: 'Объявление поднимается вверх в своей категории и в общем списке.' },
  { title: 'Выделение', price: 10, desc: 'Цветное выделение на 7 дней и бесплатное поднятие.' },
  { title: 'Лента', price: 10, desc: 'Яркая лента на 7 дней, срок размещения продлевается.' },
  { title: 'VIP-закрепление', price: 20, desc: 'Показ на VIP-позициях: 1, 3, 10 или 30 дней.' },
  { title: 'Пакет «Старт»', price: 30, desc: '3 поднятия + выделение.' },
  { title: 'Пакет «Максимум»', price: 90, desc: 'VIP на 7 дней + выделение + поднятия.' },
];

export default function WalletPage() {
  const { user } = useAuth();
  const { kufy, topUp, history } = useWallet();
  const push = useToasts((s) => s.push);

  if (!user) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>Кошелёк доступен после входа</h3>
          <Link to="/login?ref=/account/wallet" className="btn btn-primary mt-16">Войти</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <nav className="breadcrumbs">
          <Link to="/account">Профиль</Link><span className="sep">/</span><span>Кошелёк и куфы</span>
        </nav>
        <h1 className="page-title">Кошелёк и куфы</h1>
        <p className="page-sub" style={{ marginBottom: 18 }}>
          Куфы — внутренняя валюта Куфара. Ими оплачиваются поднятие, выделение, VIP и пакеты услуг.
        </p>

        <div className="wallet-card">
          <div>
            <div className="small" style={{ opacity: 0.85 }}>Баланс</div>
            <div className="wallet-balance">{formatNumber(kufy)} куфов</div>
            <div className="small" style={{ opacity: 0.85 }}>1 куф = 1 белорусский рубль</div>
          </div>
          <IconWallet size={54} />
        </div>

        <div className="section">
          <h2>Пополнить</h2>
          <div className="chips-row">
            {TOPUPS.map((n) => (
              <button key={n} className="btn btn-outline" onClick={() => { topUp(n); push(`Кошелёк пополнен на ${n} куфов`, 'success'); }}>
                +{formatNumber(n)} куфов
              </button>
            ))}
          </div>
          <p className="small muted mt-8">
            На реальном сайте оплата идёт картой, через ЕРИП, Apple Pay и Google Pay;
            при оплате Куфар Картой действует скидка 20%.
          </p>
        </div>

        <div className="section">
          <h2>Услуги продвижения</h2>
          <div className="service-grid">
            {SERVICES.map((s) => (
              <div className="service-card" key={s.title}>
                <b>{s.title}</b>
                <p className="small muted">{s.desc}</p>
                <div className="price">{s.price} куфов</div>
              </div>
            ))}
          </div>
          <div className="mt-16">
            <Link to="/account/my_ads/published" className="btn btn-primary">Выбрать объявление</Link>
          </div>
        </div>

        <div className="section">
          <h2>История</h2>
          {history.length === 0 ? (
            <div className="empty">Операций пока не было</div>
          ) : (
            <div className="stack">
              {history.map((h, i) => (
                <div key={i} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
                  <div>
                    <div>{h.text}</div>
                    <div className="small muted">{new Date(h.at).toLocaleString('ru-RU')}</div>
                  </div>
                  <b style={{ color: h.amount > 0 ? 'var(--green)' : 'var(--text)' }}>{h.amount > 0 ? '+' : ''}{h.amount}</b>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="info-box mt-24 row" style={{ gap: 8 }}>
          <IconCard size={18} />
          Оплата услуг не возвращается, если объявление отредактировано или удалено — так же, как на Куфаре.
        </div>
      </div>
    </div>
  );
}
