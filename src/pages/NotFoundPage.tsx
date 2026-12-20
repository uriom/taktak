import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="page container">
      <div className="empty" style={{ marginTop: 40 }}>
        <h3>Страница не найдена</h3>
        <p>Возможно, объявление удалено, а раздел переименован.</p>
        <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
          <Link to="/" className="btn btn-primary mt-16">На главную</Link>
          <Link to="/l" className="btn btn-outline mt-16">К объявлениям</Link>
        </div>
      </div>
    </div>
  );
}
