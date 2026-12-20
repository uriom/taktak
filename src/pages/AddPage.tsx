import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CATEGORIES } from '../data/categories';
import { REGIONS } from '../data/regions';
import { useAuth, useMyAds, useToasts, useWallet } from '../store/app';
import { formatPrice } from '../lib/format';
import Modal from '../components/Modal';
import { IconCheck, IconInfo, IconPlus } from '../components/icons';

const PHOTO_LIBRARY = [
  '/img/ads/iphone-15.jpg', '/img/ads/macbook-air-m2.jpg', '/img/ads/passat-b6.jpg', '/img/ads/bmw-e46.jpg',
  '/img/ads/sofa-gray.jpg', '/img/ads/kitchen-white.jpg', '/img/ads/washer-bosch.jpg', '/img/ads/tv-samsung.jpg',
  '/img/ads/trek-marlin.jpg', '/img/ads/guitar.jpg', '/img/ads/stroller.jpg', '/img/ads/fridge.jpg',
];

const PACKAGES = [
  { id: 'none', title: 'Без продвижения', price: 0, desc: 'Объявление появится в общем списке.' },
  { id: 'raise', title: 'Поднятие', price: 5, desc: 'Объявление выше в списке категории.' },
  { id: 'highlight', title: 'Выделение', price: 10, desc: 'Цветное выделение на 7 дней + поднятие.' },
  { id: 'vip', title: 'VIP-закрепление', price: 20, desc: 'Показ на VIP-позициях до 30 дней.' },
];

const STEPS = ['Категория', 'Параметры', 'Фото и описание', 'Цена и размещение'];

export default function AddPage() {
  const { user } = useAuth();
  const add = useMyAds((s) => s.add);
  const setStatus = useMyAds((s) => s.setStatus);
  const wallet = useWallet();
  const push = useToasts((s) => s.push);
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [title, setTitle] = useState('');
  const [condition, setCondition] = useState<'new' | 'used'>('used');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [negotiable, setNegotiable] = useState(false);
  const [exchange, setExchange] = useState(false);
  const [delivery, setDelivery] = useState(false);
  const [installment, setInstallment] = useState(false);
  const [region, setRegion] = useState('minsk');
  const [city, setCity] = useState('Минск');
  const [contactName, setContactName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '+375 29 000-00-00');
  const [pkg, setPkg] = useState('none');
  const [submitted, setSubmitted] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const categoryData = useMemo(() => CATEGORIES.find((c) => c.slug === category), [category]);
  const regionData = useMemo(() => REGIONS.find((r) => r.slug === region), [region]);
  const pkgData = PACKAGES.find((p) => p.id === pkg)!;

  if (!user) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>Чтобы подать объявление, войдите в профиль</h3>
          <p>Так же поступает и настоящий Куфар: подача доступна только авторизованным.</p>
          <Link to="/login?ref=/add" className="btn btn-primary mt-16">Войти</Link>
        </div>
      </div>
    );
  }

  const validateStep = (index: number): boolean => {
    const e: Record<string, string> = {};
    if (index === 0) {
      if (!category) e.category = 'Выберите категорию';
      if (!subcategory) e.subcategory = 'Выберите подкатегорию';
    }
    if (index === 1) {
      if (title.trim().length < 10) e.title = 'Название от 10 символов';
    }
    if (index === 2) {
      if (photos.length === 0) e.photos = 'Добавьте хотя бы одно фото';
      if (description.trim().length < 20) e.description = 'Описание от 20 символов';
    }
    if (index === 3) {
      if (!negotiable && (!price || Number(price) <= 0)) e.price = 'Укажите цену или выберите «Договорная»';
      if (!city) e.city = 'Укажите город';
      if (phone.replace(/\D/g, '').length < 9) e.phone = 'Укажите корректный номер';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (validateStep(step)) setStep((s) => Math.min(3, s + 1));
  };

  const submit = () => {
    if (!validateStep(3)) return;
    if (pkgData.price > 0 && !wallet.spend(pkgData.price)) {
      push('Недостаточно куфов на кошельке. Пополните кошелёк.', 'error');
      return;
    }
    const id = add({
      title: title.trim(),
      price: negotiable ? null : Number(price),
      images: photos,
      category,
      subcategory,
      region,
      city,
      description: description.trim(),
      attributes: [
        ...(brand ? [{ label: 'Бренд', value: brand }] : []),
        ...(model ? [{ label: 'Модель', value: model }] : []),
        { label: 'Состояние', value: condition === 'new' ? 'Новое' : 'Б/у' },
        { label: 'Контактное лицо', value: contactName || user.name },
      ],
      sellerId: 'me',
      condition,
      delivery,
      installment,
      exchange,
      safeDeal: false,
      vip: pkg === 'vip',
    });
    setSubmitted(id);
    // Имитация очереди модерации: через 8 секунд объявление публикуется.
    setTimeout(() => setStatus(id, 'published'), 8000);
  };

  const addPhoto = (src: string) => setPhotos((p) => (p.includes(src) ? p : [...p, src].slice(0, 8)));

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: 960 }}>
        <nav className="breadcrumbs">
          <Link to="/">Куфар</Link><span className="sep">/</span><span>Подать объявление</span>
        </nav>
        <h1 className="page-title">Подать объявление</h1>
        <p className="page-sub" style={{ marginBottom: 18 }}>
          Заполните форму — после отправки объявление попадёт на модерацию. Это повторяет шаги реального Куфара.
        </p>

        <div className="steps">
          {STEPS.map((s, i) => (
            <button
              key={s}
              className={`step ${i === step ? 'active' : i < step ? 'done' : ''}`}
              onClick={() => i < step && setStep(i)}
            >
              {i < step ? <IconCheck size={13} /> : <span>{i + 1}</span>} {s}
            </button>
          ))}
        </div>

        <div style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 20 }}>
          {step === 0 && (
            <div className="form">
              <div className="field">
                <label>Категория <span className="req">*</span></label>
                <select className="input" value={category} onChange={(e) => { setCategory(e.target.value); setSubcategory(''); }}>
                  <option value="">Выберите категорию</option>
                  {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
                {errors.category && <span className="error-text">{errors.category}</span>}
              </div>
              <div className="field">
                <label>Подкатегория <span className="req">*</span></label>
                <select className="input" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} disabled={!category}>
                  <option value="">Выберите подкатегорию</option>
                  {categoryData?.subcategories.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                </select>
                {errors.subcategory && <span className="error-text">{errors.subcategory}</span>}
              </div>
              <div className="info-box">
                На Куфаре категория определяет набор обязательных параметров — после выбора появляются
                поля «Бренд», «Модель», «Состояние» и другие. Здесь этот шаг упрощён.
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="form">
              <div className="field">
                <label>Название объявления <span className="req">*</span></label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={90} placeholder="Например, iPhone 15 128GB" />
                <span className="hint">{title.length}/90</span>
                {errors.title && <span className="error-text">{errors.title}</span>}
              </div>
              <div className="form-row">
                <div className="field">
                  <label>Бренд</label>
                  <input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Apple" />
                </div>
                <div className="field">
                  <label>Модель</label>
                  <input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="iPhone 15" />
                </div>
              </div>
              <div className="field">
                <label>Состояние <span className="req">*</span></label>
                <div className="radio-row">
                  <button className={`radio-pill ${condition === 'used' ? 'active' : ''}`} onClick={() => setCondition('used')}>Б/у</button>
                  <button className={`radio-pill ${condition === 'new' ? 'active' : ''}`} onClick={() => setCondition('new')}>Новое</button>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="form">
              <div className="field">
                <label>Фото <span className="req">*</span></label>
                <div className="photo-grid">
                  {photos.map((src) => (
                    <div className="photo-slot" key={src}>
                      <img src={src} alt="" />
                      <button className="rm" onClick={() => setPhotos((p) => p.filter((x) => x !== src))} aria-label="Удалить фото">×</button>
                    </div>
                  ))}
                  {photos.length < 8 && (
                    <label className="photo-slot">
                      <IconPlus size={20} />
                      <input
                        type="file" accept="image/*" hidden
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) addPhoto(URL.createObjectURL(file));
                        }}
                      />
                    </label>
                  )}
                </div>
                <span className="hint">До 8 фото. Первое станет главным в карточке.</span>
                {errors.photos && <span className="error-text">{errors.photos}</span>}
              </div>
              <div className="field">
                <label>Или выберите из демо-галереи</label>
                <div className="chips-row">
                  {PHOTO_LIBRARY.map((src) => (
                    <button key={src} className="photo-slot" style={{ width: 64, height: 64 }} onClick={() => addPhoto(src)} aria-label="Добавить фото">
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label>Описание <span className="req">*</span></label>
                <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1500} placeholder="Опишите товар: состояние, комплектность, причину продажи" />
                <span className="hint">{description.length}/1500</span>
                {errors.description && <span className="error-text">{errors.description}</span>}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="form">
              <div className="form-row">
                <div className="field">
                  <label>Цена, р. <span className="req">*</span></label>
                  <input
                    className="input" inputMode="numeric" value={price} placeholder="0"
                    onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
                    disabled={negotiable}
                  />
                  {errors.price && <span className="error-text">{errors.price}</span>}
                </div>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <label className="checkbox">
                    <input type="checkbox" checked={negotiable} onChange={(e) => setNegotiable(e.target.checked)} />
                    Договорная цена
                  </label>
                  <label className="checkbox">
                    <input type="checkbox" checked={exchange} onChange={(e) => setExchange(e.target.checked)} />
                    Возможен обмен
                  </label>
                </div>
              </div>

              <div className="chips-row">
                <label className="checkbox"><input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} /> Куфар Доставка</label>
                <label className="checkbox"><input type="checkbox" checked={installment} onChange={(e) => setInstallment(e.target.checked)} /> Рассрочка</label>
              </div>

              <div className="form-row">
                <div className="field">
                  <label>Область <span className="req">*</span></label>
                  <select className="input" value={region} onChange={(e) => { setRegion(e.target.value); setCity(''); }}>
                    {REGIONS.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Город <span className="req">*</span></label>
                  <select className="input" value={city} onChange={(e) => setCity(e.target.value)}>
                    <option value="">Выберите город</option>
                    {regionData?.cities.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {errors.city && <span className="error-text">{errors.city}</span>}
                </div>
              </div>

              <div className="form-row">
                <div className="field">
                  <label>Контактное лицо</label>
                  <input className="input" value={contactName} onChange={(e) => setContactName(e.target.value)} />
                </div>
                <div className="field">
                  <label>Телефон <span className="req">*</span></label>
                  <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  {errors.phone && <span className="error-text">{errors.phone}</span>}
                </div>
              </div>

              <div className="field">
                <label>Пакет продвижения</label>
                <div className="stack">
                  {PACKAGES.map((p) => (
                    <label key={p.id} className="check-row" style={{ border: p.id === pkg ? '1px solid var(--green)' : '1px solid var(--line)', padding: 10, borderRadius: 8 }}>
                      <input type="radio" name="pkg" checked={pkg === p.id} onChange={() => setPkg(p.id)} />
                      <span style={{ flex: 1 }}>
                        <b>{p.title}</b>
                        <span className="small muted" style={{ display: 'block' }}>{p.desc}</span>
                      </span>
                      <span className="small">{p.price ? `${p.price} куфов` : 'бесплатно'}</span>
                    </label>
                  ))}
                </div>
                <span className="hint">Баланс кошелька: {wallet.kufy} куфов · {formatPrice(negotiable ? null : Number(price) || 0)}</span>
              </div>

              <div className="warn-box">
                Отправляя объявление, вы соглашаетесь с <Link to="/help/rules" className="link-green">правилами размещения</Link>.
                Модератор проверит категорию, фото и контакты. Обычно это занимает до 30 минут.
              </div>
            </div>
          )}

          <div className="row mt-24" style={{ justifyContent: 'space-between' }}>
            <button className="btn btn-ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              Назад
            </button>
            {step < 3 ? (
              <button className="btn btn-primary" onClick={next}>Продолжить</button>
            ) : (
              <button className="btn btn-primary btn-lg" onClick={submit}>Подать объявление</button>
            )}
          </div>
        </div>
      </div>

      {submitted !== null && (
        <Modal title="Объявление отправлено на модерацию" onClose={() => navigate('/account/my_ads/moderation')}>
          <div className="center stack">
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--green-light)', display: 'grid', placeItems: 'center', margin: '0 auto' }}>
              <IconCheck size={28} />
            </div>
            <h3>Номер объявления: {submitted}</h3>
            <p className="muted">
              Модерация работает ежедневно с 7:00 до 00:00 и обычно публикует объявления в течение 30 минут.
              В демо публикация произойдёт через несколько секунд — статус виден в «Моих объявлениях».
            </p>
            <div className="info-box row" style={{ gap: 8, textAlign: 'left' }}>
              <IconInfo size={16} /> Если модератор отклонит объявление, в профиле появится вкладка «Отклонённые» с причиной.
            </div>
            <div className="row" style={{ gap: 8 }}>
              <Link className="btn btn-primary" to="/account/my_ads/moderation">Мои объявления</Link>
              <Link className="btn btn-secondary" to="/">На главную</Link>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
