import { useState } from 'react';
import { IconChevronLeft, IconChevronRight } from './icons';

export default function Gallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const count = images.length || 1;
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);

  return (
    <div className="gallery">
      <div className="gallery-main">
        {images[index] ? <img src={images[index]} alt={`${title} — фото ${index + 1}`} /> : <div className="muted">Нет фото</div>}
        {count > 1 && (
          <>
            <button className="gallery-nav prev" onClick={() => go(-1)} aria-label="Предыдущее фото">
              <IconChevronLeft size={20} />
            </button>
            <button className="gallery-nav next" onClick={() => go(1)} aria-label="Следующее фото">
              <IconChevronRight size={20} />
            </button>
            <span className="gallery-count">{index + 1}/{count}</span>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="gallery-thumbs">
          {images.map((src, i) => (
            <button key={src + i} className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`Фото ${i + 1}`}>
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
