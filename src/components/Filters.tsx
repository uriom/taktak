import type { Filters as FiltersType } from '../types';
import { REGIONS } from '../data/regions';
import { IconSearch } from './icons';

interface Props {
  filters: FiltersType;
  onChange: (patch: Partial<FiltersType>) => void;
  onReset: () => void;
}

export default function Filters({ filters, onChange, onReset }: Props) {
  const region = REGIONS.find((r) => r.slug === filters.region);

  return (
    <aside className="filters" aria-label="Фильтры">
      <div className="filter-block">
        <div className="filter-title">Цена, р.</div>
        <div className="price-row">
          <input
            inputMode="numeric"
            placeholder="От"
            value={filters.priceFrom}
            onChange={(e) => onChange({ priceFrom: e.target.value.replace(/\D/g, ''), page: 1 })}
            aria-label="Цена от"
          />
          <input
            inputMode="numeric"
            placeholder="До"
            value={filters.priceTo}
            onChange={(e) => onChange({ priceTo: e.target.value.replace(/\D/g, ''), page: 1 })}
            aria-label="Цена до"
          />
        </div>
      </div>

      <div className="filter-block">
        <div className="filter-title">Поиск в категории</div>
        <div className="filter-search">
          <input
            placeholder="Например, iPhone 15"
            value={filters.query}
            onChange={(e) => onChange({ query: e.target.value, page: 1 })}
            aria-label="Поиск в категории"
          />
          <IconSearch size={16} />
        </div>
      </div>

      <div className="filter-block">
        <div className="filter-title">Регион</div>
        <select
          className="select"
          style={{ width: '100%' }}
          value={filters.region}
          onChange={(e) => onChange({ region: e.target.value, city: '', page: 1 })}
        >
          <option value="">Вся Беларусь</option>
          {REGIONS.map((r) => (
            <option key={r.slug} value={r.slug}>{r.name}</option>
          ))}
        </select>
        {region && (
          <select
            className="select"
            style={{ width: '100%', marginTop: 8 }}
            value={filters.city}
            onChange={(e) => onChange({ city: e.target.value, page: 1 })}
          >
            <option value="">Все города</option>
            {region.cities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
      </div>

      <div className="filter-block">
        <div className="filter-title">Состояние</div>
        <div className="radio-row">
          {[
            ['', 'Любое'],
            ['new', 'Новое'],
            ['used', 'Б/у'],
          ].map(([value, label]) => (
            <button
              key={value}
              className={`radio-pill ${filters.condition === value ? 'active' : ''}`}
              onClick={() => onChange({ condition: value as FiltersType['condition'], page: 1 })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-block">
        <div className="filter-title">Продавец</div>
        <div className="radio-row">
          {[
            ['', 'Любой'],
            ['private', 'Частное лицо'],
            ['company', 'Компания'],
          ].map(([value, label]) => (
            <button
              key={value}
              className={`radio-pill ${filters.sellerType === value ? 'active' : ''}`}
              onClick={() => onChange({ sellerType: value as FiltersType['sellerType'], page: 1 })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="filter-block">
        <div className="filter-title">Дополнительно</div>
        {[
          ['onlyPhoto', 'Только с фото'],
          ['delivery', 'Товары с Куфар Доставкой'],
          ['safeDeal', 'Товары с Куфар Оплатой'],
          ['installment', 'Товары с Куфар Рассрочкой'],
          ['exchange', 'Возможен обмен'],
        ].map(([key, label]) => (
          <label className="check-row" key={key}>
            <input
              type="checkbox"
              checked={Boolean(filters[key as keyof FiltersType])}
              onChange={(e) => onChange({ [key]: e.target.checked, page: 1 } as Partial<FiltersType>)}
            />
            {label}
          </label>
        ))}
      </div>

      <div className="filter-block">
        <button className="btn btn-secondary btn-block btn-sm" onClick={onReset}>Сбросить фильтры</button>
      </div>
    </aside>
  );
}
