import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useToasts } from '../store/app';
import { IconCheck, IconInfo } from '../components/icons';

export default function RegisterPage() {
  const { register, verifyEmail, user, update, logout } = useAuth();
  const push = useToasts((s) => s.push);
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [type, setType] = useState<'private' | 'business'>('private');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [code, setCode] = useState('');
  const [sms, setSms] = useState('');
  const [smsSent, setSmsSent] = useState(false);
  const [phone, setPhone] = useState('');
  const [twoFactor, setTwoFactor] = useState(false);

  const start = () => {
    if (!email.includes('@')) return push('Укажите корректный email', 'error');
    if (password.length < 6) return push('Пароль минимум 6 символов', 'error');
    if (!agree) return push('Подтвердите согласие с правилами', 'error');
    register(email, email.split('@')[0], type);
    setStep(1);
    push('Код подтверждения отправлен на email (демо: 1234)');
  };

  const confirmEmail = () => {
    if (!verifyEmail(code)) return push('Неверный код из письма', 'error');
    push('Email подтверждён', 'success');
    setStep(2);
  };

  const sendSms = () => {
    if (phone.replace(/\D/g, '').length < 9) return push('Укажите белорусский номер телефона', 'error');
    setSmsSent(true);
    push('SMS с кодом отправлено (демо: 1234)');
  };

  const confirmPhone = () => {
    if (sms !== '1234') return push('Неверный SMS-код', 'error');
    update({ phone, phoneVerified: true });
    push('Номер подтверждён', 'success');
    setStep(3);
  };

  const finish = () => {
    update({ twoFactor });
    push('Профиль готов', 'success');
    navigate('/account');
  };

  return (
    <div className="page">
      <div className="container">
        <div className="auth-card">
          <h1>Регистрация</h1>
          <p className="muted" style={{ marginBottom: 14 }}>
            Два типа профилей: «Частный» — для личных вещей и самозанятых, «Бизнес» — для ИП и компаний.
          </p>

          <div className="steps">
            {['Профиль', 'Email', 'Телефон', 'Готово'].map((s, i) => (
              <span key={s} className={`step ${i === step ? 'active' : i < step ? 'done' : ''}`}>
                {i < step ? <IconCheck size={13} /> : i + 1} {s}
              </span>
            ))}
          </div>

          {step === 0 && (
            <div className="form">
              <div className="field">
                <label>Тип профиля <span className="req">*</span></label>
                <div className="stack">
                  {([
                    ['private', 'Частный', 'Личные вещи, услуги самозанятого. До 2 профилей на человека.'],
                    ['business', 'Бизнес', 'ИП и компании. Нужны реквизиты (УНП), доступны пакеты объявлений.'],
                  ] as const).map(([value, label, desc]) => (
                    <label key={value} className="check-row" style={{ border: type === value ? '1px solid var(--green)' : '1px solid var(--line)', borderRadius: 8, padding: 10 }}>
                      <input type="radio" name="type" checked={type === value} onChange={() => setType(value)} />
                      <span>
                        <b>{label}</b>
                        <span className="small muted" style={{ display: 'block' }}>{desc}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="field">
                <label>Email <span className="req">*</span></label>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <div className="field">
                <label>Пароль <span className="req">*</span></label>
                <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Минимум 6 символов" />
              </div>
              <label className="checkbox">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                Согласен с <Link to="/help/rules" className="link-green">Пользовательским соглашением</Link> и правилами размещения
              </label>
              <button className="btn btn-primary btn-block btn-lg" onClick={start}>Зарегистрироваться</button>
            </div>
          )}

          {step === 1 && (
            <div className="form">
              <div className="info-box row" style={{ gap: 8 }}>
                <IconInfo size={16} /> Письмо с кодом отправлено на {email}. Демо-код: <b>1234</b>.
              </div>
              <div className="field">
                <label>Код из письма</label>
                <input className="input" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" placeholder="1234" />
              </div>
              <button className="btn btn-primary btn-block" onClick={confirmEmail}>Подтвердить email</button>
              <button className="btn btn-ghost btn-sm" onClick={() => push('Письмо отправлено повторно (демо)')}>Отправить повторно</button>
            </div>
          )}

          {step === 2 && (
            <div className="form">
              <div className="warn-box">
                На Куфаре регистрация и подача объявлений возможны только с номером белорусского оператора.
                Номер не отображается в объявлениях, пока вы сами его не покажете.
              </div>
              <div className="field">
                <label>Номер телефона <span className="req">*</span></label>
                <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+375 (29) 123-45-67" inputMode="tel" />
              </div>
              {!smsSent ? (
                <button className="btn btn-primary btn-block" onClick={sendSms}>Получить SMS-код</button>
              ) : (
                <>
                  <div className="field">
                    <label>SMS-код (демо: 1234)</label>
                    <input className="input" value={sms} onChange={(e) => setSms(e.target.value)} inputMode="numeric" placeholder="1234" />
                  </div>
                  <button className="btn btn-primary btn-block" onClick={confirmPhone}>Подтвердить номер</button>
                </>
              )}
              <button className="btn btn-ghost btn-sm" onClick={() => setStep(3)}>Пропустить (номер можно подтвердить позже)</button>
            </div>
          )}

          {step === 3 && (
            <div className="form">
              <div className="center">
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--green-light)', display: 'grid', placeItems: 'center', margin: '0 auto 10px' }}>
                  <IconCheck size={28} />
                </div>
                <h3>Профиль создан</h3>
                <p className="muted">{user?.email}</p>
              </div>
              <label className="check-row" style={{ border: '1px solid var(--line)', padding: 12, borderRadius: 8 }}>
                <input type="checkbox" checked={twoFactor} onChange={(e) => setTwoFactor(e.target.checked)} />
                <span>
                  <b>Включить двухэтапную проверку</b>
                  <span className="small muted" style={{ display: 'block' }}>
                    При входе с нового устройства понадобится SMS-код. Так Куфар защищает профиль.
                  </span>
                </span>
              </label>
              <button className="btn btn-primary btn-block btn-lg" onClick={finish}>Перейти в профиль</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { logout(); }}>Выйти</button>
              <Link to="/" className="auth-alt">На главную</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
