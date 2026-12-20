import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Filters from '../components/Filters';
import AdCard from '../components/AdCard';
import Pager from '../components/Pager';
import { getAllAds, parseFilters, filtersToParams, searchAds, PAGE_SIZE } from '../lib/api';
import { CATEGORIES, getCategory, getSubcategory } from '../data/categories';
import { REGIONS } from '../data/regions';
import { formatNumber, plural } from '../lib/format';
import { useMyAds } from '../store/app';
import { IconChevronDown, IconGrid, IconRows } from '../components/icons';
import type { Filters as FiltersType } from '../types';

const EMPTY: FiltersType = {
  query: '', region: '', city: '', category: '', subcategory: '', priceFrom: '', priceTo: '',
  condition: '', sellerType: '', onlyPhoto: false, delivery: false, safeDeal: false,
  installment: false, exchange: false, sort: 'lst.d', page: 1,
};

export default function ListingPage() {
  const { categorySlug, subSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<'grid' | 'row'>('grid');
  const myAds = useMyAds((s) => s.ads);

  const category = getCategory(categorySlug);
  const sub = getSubcategory(categorySlug, subSlug);

  const filters: FiltersType = useMemo(
    () => ({ ...EMPTY, ...parseFilters(searchParams), category: categorySlug ?? '', subcategory: subSlug ?? '' }),
    [searchParams, categorySlug, subSlug],
  );

  useEffect(() => {
    if (subSlug && !sub) {
      // неизвестная подкатегория — показываем категорию
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subSlug]);

  const all = getAllAds(myAds);
  const { items, total } = searchAds(all, filters);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const patch = (p: Partial<FiltersType>) => {
    const next = { ...filters, ...p };
    setSearchParams(filtersToParams(next), { replace: false });
  };

  const reset = () => {
    setSearchParams(new URLSearchParams());
  };

  const title = sub?.name ?? category?.name ?? 'Все объявления';
  const regionObj = REGIONS.find((r) => r.slug === filters.region);
  const where = filters.city || regionObj?.name || 'Беларуси';
  const currentParams = new URLSearchParams(searchParams);

  return (
    <div className="page">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Хлебные крошки">
          <Link to="/">Куфар</Link>
          <span className="sep">/</span>
          {category ? (
            sub ? (
              <>
                <Link to={`/l/${category.slug}`}>{category.name}</Link>
                <span className="sep">/</span>
                <span>{sub.name}</span>
              </>
            ) : (
              <span>{category.name}</span>
            )
          ) : (
            <span>Все объявления</span>
          )}
        </nav>

        <div className="listing-layout">
          <Filters
            filters={filters}
            onChange={patch}
            onReset={reset}
          />

          <div className="content-area">
            <div className="results-head">
              <div>
                <h1 className="page-title">
                  {filters.query ? `«${filters.query}»` : title}{' '}
                  {where && <span className="muted" style={{ fontWeight: 400 }}>в {where}</span>}
                  <span className="results-count">{formatNumber(total)}</span>
                </h1>
                <p className="page-sub">
                  {total} {plural(total, ['объявление', 'объявления', 'объявлений'])} · демо-выдача
                </p>
              </div>
              <div className="toolbar">
                <label className="row" style={{ gap: 6 }}>
                  <select
                    className="select"
                    value={filters.sort}
                    onChange={(e) => patch({ sort: e.target.value as FiltersType['sort'], page: 1 })}
                    aria-label="Сортировка"
                  >
                    <option value="lst.d">По новизне</option>
                    <option value="prc.a">Сначала дешёвые</option>
                    <option value="prc.d">Сначала дорогие</option>
                  </select>
                </label>
                <div className="view-toggle" role="group" aria-label="Вид списка">
                  <button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label="Сетка">
                    <IconGrid size={17} />
                  </button>
                  <button className={view === 'row' ? 'active' : ''} onClick={() => setView('row')} aria-label="Список">
                    <IconRows size={17} />
                  </button>
                </div>
              </div>
            </div>

            {category && (
              <div className="chips-row" style={{ marginBottom: 16 }}>
                <Link className={`chip ${!sub ? 'active' : ''}`} to={`/l/${category.slug}${currentParams.toString() ? `?${currentParams}` : ''}`}
                  style={!sub ? { borderColor: 'var(--green)', color: 'var(--green)' } : undefined}>
                  Все
                </Link>
                {category.subcategories.map((s) => (
                  <Link
                    key={s.slug}
                    className="chip"
                    to={`/l/${category.slug}/${s.slug}`}
                    style={s.slug === subSlug ? { borderColor: 'var(--green)', color: 'var(--green)' } : undefined}
                  >
                    {s.name}
                  </Link>
                ))}
              </div>
            )}

            {items.length === 0 ? (
              <div className="empty">
                <h3>Ничего не нашлось</h3>
                <p>Попробуйте изменить фильтры или поискать в другой категории.</p>
                <button className="btn btn-secondary mt-16" onClick={reset}>Сбросить фильтры</button>
              </div>
            ) : view === 'grid' ? (
              <div className="ad-grid">
                {items.map((ad) => <AdCard key={ad.id} ad={ad} />)}
              </div>
            ) : (
              <div className="ad-list">
                {items.map((ad) => <AdCard key={ad.id} ad={ad} view="row" />)}
              </div>
            )}

            <Pager page={filters.page} totalPages={totalPages} onPage={(page) => patch({ page })} />

            {items.length > 0 && (
              <div className="mt-24" style={{ color: 'var(--text-3)', fontSize: 12 }}>
                Показано {items.length} из {total}. В реальном API листание идёт по курсору
                (<code>cursor</code>), а не по номеру страницы.
              </div>
            )}
          </div>
        </div>

        <section className="section">
          <h2>Смотрите также</h2>
          <div className="chips-row">
            {CATEGORIES.flatMap((c) => c.subcategories.slice(0, 2).map((s) => (
              <Link key={c.slug + s.slug} className="chip" to={`/l/${c.slug}/${s.slug}`}>
                {s.name}
              </Link>
            )))}
          </div>
        </section>
      </div>
    </div>
  );
}
