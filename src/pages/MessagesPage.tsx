import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useMessages } from '../store/app';
import { getAdById } from '../lib/api';
import { useMyAds } from '../store/app';
import { formatPrice } from '../lib/format';

export default function MessagesPage() {
  const { user } = useAuth();
  const { dialogs, send, markRead } = useMessages();
  const myAds = useMyAds((s) => s.ads);
  const [activeId, setActiveId] = useState(dialogs[0]?.id ?? '');
  const [text, setText] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);
  const active = dialogs.find((d) => d.id === activeId);

  useEffect(() => {
    if (activeId) markRead(activeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [active?.messages.length]);

  if (!user) {
    return (
      <div className="page container">
        <div className="empty">
          <h3>Сообщения доступны после входа</h3>
          <p>Переписка ведётся внутри Куфара — так продавец не получает ваш номер до того, как вы его покажете.</p>
          <Link to="/login?ref=/messages" className="btn btn-primary mt-16">Войти</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="container">
        <h1 className="page-title" style={{ marginBottom: 14 }}>Сообщения</h1>
        <div className="messenger">
          <div className="dialog-list">
            {dialogs.map((d) => {
              const ad = getAdById(d.adId, myAds);
              return (
                <div key={d.id} className={`dialog-item ${d.id === activeId ? 'active' : ''}`} onClick={() => setActiveId(d.id)}>
                  <span className="avatar">{d.name.slice(0, 1)}</span>
                  <div className="dlc">
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <b>{d.name}</b>
                      {d.unread > 0 && <span className="badge badge-green">{d.unread}</span>}
                    </div>
                    <div className="dialog-preview">{ad?.title ?? 'Объявление удалено'}</div>
                    <div className="dialog-preview">{d.messages[d.messages.length - 1]?.text}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="chat">
            {active ? (
              <>
                <div className="chat-head">
                  <span className="avatar">{active.name.slice(0, 1)}</span>
                  <div>
                    <b>{active.name}</b>
                    <div className="small muted">
                      {(() => {
                        const ad = getAdById(active.adId, myAds);
                        return ad ? `${ad.title} · ${formatPrice(ad.price, ad.pricePrefix)}` : 'Объявление удалено';
                      })()}
                    </div>
                  </div>
                  <div className="spacer" />
                  <Link to={`/item/${active.adId}`} className="btn btn-ghost btn-sm">К объявлению</Link>
                </div>
                <div className="chat-body" ref={bodyRef}>
                  {active.messages.map((m) => (
                    <div key={m.id} className={`msg ${m.from === 'me' ? 'me' : ''}`}>
                      {m.text}
                      <time>{new Date(m.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</time>
                    </div>
                  ))}
                </div>
                <div className="chips-row" style={{ padding: '8px 12px 0' }}>
                  {['Ещё актуально?', 'Когда можно забрать?', 'Возможен торг?'].map((q) => (
                    <button key={q} className="chip" onClick={() => send(active.id, q)}>{q}</button>
                  ))}
                </div>
                <form
                  className="chat-input"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!text.trim()) return;
                    send(active.id, text.trim());
                    setText('');
                  }}
                >
                  <input className="input" placeholder="Написать сообщение" value={text} onChange={(e) => setText(e.target.value)} />
                  <button className="btn btn-primary" type="submit">Отправить</button>
                </form>
              </>
            ) : (
              <div className="empty">Выберите диалог</div>
            )}
          </div>
        </div>
        <p className="small muted mt-8">
          На Куфаре сообщения приходят и на email, а в приложении — push-уведомлением. Ссылки в переписке
          ведут на <code>/adreply</code>.
        </p>
      </div>
    </div>
  );
}
