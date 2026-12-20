import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth, useToasts } from '../store/app';
import { IconCheck, IconShield } from '../components/icons';

type Tab = 'personal' | 'security' | 'notifications';

export default function SettingsPage({ tab }: { tab: Tab }) {
  const { user, update, logout } = useAuth();
  const push = useToasts((s) => s.push);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [sms, setSms] = useState('');
  const [smsSent, setSmsSent] = useState(false);
  const [notify, setNotify] = useState({ email: true, push: true, moderation: true, messages: true, newsletter: false });

  if (!user) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>Настройки доступны после входа</h3>
          <Link to="/login?ref=/account/settings/personal_info" className="btn btn-primary mt-16">Войти</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <div className="account-layout">
          <aside className="account-nav">
            <NavLink to="/account/settings/personal_info" className={({ isActive }) => (isActive ? 'active' : '')}>Персональные данные</NavLink>
            <NavLink to="/account/settings/security" className={({ isActive }) => (isActive ? 'active' : '')}>Безопасность</NavLink>
            <NavLink to="/account/settings/notifications" className={({ isActive }) => (isActive ? 'active' : '')}>Уведомления</NavLink>
            <Link to="/account">← В профиль</Link>
          </aside>

          <div>
            {tab === 'personal' && (
              <>
                <h1 className="page-title">Персональные данные</h1>
                <p className="page-sub" style={{ marginBottom: 16 }}>
                  Здесь Куфар хранит имя, email и телефон. Email и телефон подтверждаются кодом.
                </p>
                <div className="form" style={{ maxWidth: 480 }}>
                  <div className="field">
                    <label>Имя</label>
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Email</label>
                    <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <span className="hint">Смена email потребует подтверждения письмом на новый адрес.</span>
                  </div>
                  <div className="field">
                    <label>Телефон</label>
                    <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+375 (29) 123-45-67" />
                  </div>
                  <div className="field">
                    <label>Тип профиля</label>
                    <input className="input" value={user.type === 'private' ? 'Частный' : 'Бизнес'} disabled />
                    <span className="hint">Тип профиля меняется только через поддержку.</span>
                  </div>
                  <button
                    className="btn btn-primary"
                    onClick={() => { update({ name, email, phone }); push('Данные сохранены', 'success'); }}
                  >
                    Сохранить
                  </button>
                  <div className="divider" />
                  <button className="btn btn-danger" onClick={() => { logout(); push('Профиль удалён (демо)'); }}>Удалить профиль</button>
                </div>
              </>
            )}

            {tab === 'security' && (
              <>
                <h1 className="page-title">Безопасность</h1>
                <p className="page-sub" style={{ marginBottom: 16 }}>
                  На реальном Куфаре это раздел <code>/account/settings/security</code>: он же ведёт сюда из письма
                  о двухэтапной проверке.
                </p>

                <div className="stack-lg" style={{ maxWidth: 620 }}>
                  <div className="help-card">
                    <h3>Телефон</h3>
                    <p className="small muted">
                      {user.phoneVerified ? `Подтверждён: ${user.phone || phone}` : 'Не подтверждён — без него нельзя подавать объявления.'}
                    </p>
                    {!user.phoneVerified && (
                      <div className="row mt-8" style={{ flexWrap: 'wrap' }}>
                        <input className="input" style={{ maxWidth: 240 }} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+375 (29) 123-45-67" />
                        {!smsSent ? (
                          <button className="btn btn-secondary" onClick={() => { setSmsSent(true); push('SMS отправлено (демо-код 1234)'); }}>Получить код</button>
                        ) : (
                          <>
                            <input className="input" style={{ maxWidth: 120 }} value={sms} onChange={(e) => setSms(e.target.value)} placeholder="1234" />
                            <button className="btn btn-primary" onClick={() => {
                              if (sms !== '1234') return push('Неверный код', 'error');
                              update({ phone, phoneVerified: true });
                              push('Телефон подтверждён', 'success');
                            }}>Подтвердить</button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="help-card">
                    <h3>Двухэтапная проверка</h3>
                    <p className="small muted">
                      При входе с нового устройства потребуется одноразовый код из SMS. Включается после
                      подтверждения телефона.
                    </p>
                    <button
                      className={`btn ${user.twoFactor ? 'btn-danger' : 'btn-primary'} mt-8`}
                      onClick={() => {
                        if (!user.phoneVerified) return push('Сначала подтвердите телефон', 'error');
                        update({ twoFactor: !user.twoFactor });
                        push(user.twoFactor ? 'Двухэтапная проверка выключена' : 'Двухэтапная проверка включена', 'success');
                      }}
                    >
                      {user.twoFactor ? 'Выключить' : 'Включить'}
                    </button>
                  </div>

                  <div className="help-card">
                    <h3>Пароль</h3>
                    <div className="form">
                      <input className="input" type="password" placeholder="Текущий пароль" />
                      <input className="input" type="password" placeholder="Новый пароль" />
                      <button className="btn btn-secondary" onClick={() => push('Пароль изменён (демо)', 'success')}>Изменить пароль</button>
                    </div>
                  </div>

                  <div className="help-card">
                    <h3>Активные сеансы</h3>
                    <p className="small muted">Chrome · Минск · текущий сеанс</p>
                    <button className="btn btn-outline btn-sm mt-8" onClick={() => push('Остальные сеансы завершены (демо)')}>Выйти на всех устройствах</button>
                  </div>

                  <div className="info-box row" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <IconShield size={18} />
                    <span>
                      Куфар присылает SMS-код при входе с неизвестного устройства. Никогда не сообщайте код
                      «сотруднику поддержки» — так действуют мошенники.
                    </span>
                  </div>
                </div>
              </>
            )}

            {tab === 'notifications' && (
              <>
                <h1 className="page-title">Уведомления</h1>
                <p className="page-sub" style={{ marginBottom: 16 }}>Email, push и уведомления в профиле.</p>
                <div className="stack" style={{ maxWidth: 520 }}>
                  {[
                    ['email', 'Email-письма'],
                    ['push', 'Push-уведомления'],
                    ['moderation', 'Результаты модерации'],
                    ['messages', 'Новые сообщения'],
                    ['newsletter', 'Новости и акции Куфара'],
                  ].map(([key, label]) => (
                    <label key={key} className="check-row" style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 8 }}>
                      <input
                        type="checkbox"
                        checked={notify[key as keyof typeof notify]}
                        onChange={(e) => setNotify({ ...notify, [key]: e.target.checked })}
                      />
                      {label}
                    </label>
                  ))}
                  <button className="btn btn-primary" onClick={() => push('Настройки уведомлений сохранены', 'success')}>
                    <IconCheck size={16} /> Сохранить
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
