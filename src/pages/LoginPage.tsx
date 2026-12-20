import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, useToasts } from '../store/app';
import { IconInfo } from '../components/icons';

const SOCIALS = ['Google', 'Apple', 'ВКонтакте', 'Yandex', 'Mail.ru'];

export default function LoginPage() {
  const [params] = useSearchParams();
  const ref = params.get('ref') ?? '/account';
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const push = useToasts((s) => s.push);
  const [mode, setMode] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || password.length < 6) {
      push('Проверьте email и пароль (минимум 6 символов)', 'error');
      return;
    }
    login(email, password);
    push('Вы вошли в профиль', 'success');
    navigate(ref);
  };

  const sendCode = () => {
    if (!email.includes('@')) return push('Укажите email', 'error');
    register(email, email.split('@')[0], 'private');
    setCodeSent(true);
    push('Код отправлен на почту (демо-код: 1234)');
  };

  const confirmCode = () => {
    if (code !== '1234') return push('Неверный код', 'error');
    login(email, 'demo1234');
    push('Вы вошли по коду', 'success');
    navigate(ref);
  };

  return (
    <div className="page">
      <div className="container">
        <div className="auth-card">
          <h1>Вход на Куфар</h1>
          <p className="muted" style={{ marginBottom: 18 }}>
            Войдите, чтобы подавать объявления, писать продавцам и сохранять избранное.
          </p>

          <div className="tabs">
            <button className={mode === 'password' ? 'active' : ''} onClick={() => setMode('password')}>По паролю</button>
            <button className={mode === 'code' ? 'active' : ''} onClick={() => { setMode('code'); setCodeSent(false); }}>По коду</button>
          </div>

          {mode === 'password' ? (
            <form className="form" onSubmit={submit}>
              <div className="field">
                <label>Email</label>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
              </div>
              <div className="field">
                <label>Пароль</label>
                <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Минимум 6 символов" autoComplete="current-password" />
              </div>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <label className="checkbox"><input type="checkbox" defaultChecked /> Запомнить меня</label>
                <Link to="/help/password" className="link-green small">Забыли пароль?</Link>
              </div>
              <button className="btn btn-primary btn-block btn-lg" type="submit">Войти</button>
            </form>
          ) : (
            <div className="form">
              <div className="field">
                <label>Email</label>
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              {!codeSent ? (
                <button className="btn btn-primary btn-block" onClick={sendCode}>Получить код</button>
              ) : (
                <>
                  <div className="field">
                    <label>Код из письма</label>
                    <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="1234" inputMode="numeric" />
                  </div>
                  <button className="btn btn-primary btn-block" onClick={confirmCode}>Войти</button>
                </>
              )}
              <div className="info-box row" style={{ gap: 8 }}>
                <IconInfo size={16} />
                На Куфаре код приходит на email или по SMS; демо-код — 1234.
              </div>
            </div>
          )}

          <div className="divider" />
          <p className="small muted center" style={{ marginBottom: 10 }}>Или войдите через</p>
          <div className="stack">
            {SOCIALS.map((s) => (
              <button key={s} className="social-btn" onClick={() => { login(`${s.toLowerCase()}@example.com`, 'demo1234'); push(`Вход через ${s} (демо)`, 'success'); navigate(ref); }}>
                {s}
              </button>
            ))}
          </div>

          <p className="auth-alt">
            Нет профиля? <Link to="/registration" className="link-green">Зарегистрироваться</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
