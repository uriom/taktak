// Слой доступа к данным. В демо-режиме читает DEMO_ADS + объявления пользователя,
// в live-режиме может обращаться к реальному search-api через /kufar-api (см. server.mjs).
import type { Ad, Filters, SellerType } from '../types';
import { DEMO_ADS } from '../data/demoAds';
import { SELLERS } from '../data/sellers';
import { findRegionByName } from '../data/regions';

export const PAGE_SIZE = 12;

export interface SearchResult {
  items: Ad[];
  total: number;
}

export function normalize(str: string): string {
  return str.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

/** Тот же принцип, что и в поиске Куфара: фильтры применяются к выдаче, VIP — сверху. */
export function filterAds(all: Ad[], f: Filters): Ad[] {
  const q = normalize(f.query);
  let list = all.filter((ad) => {
    if (f.category && ad.category !== f.category) return false;
    if (f.subcategory && ad.subcategory !== f.subcategory) return false;
    if (f.region && ad.region !== f.region) return false;
    if (f.city && ad.city !== f.city) return false;
    if (f.condition && ad.condition !== f.condition) return false;
    if (f.sellerType) {
      const seller = SELLERS.find((s) => s.id === ad.sellerId);
      if (seller?.type !== (f.sellerType as SellerType)) return false;
    }
    if (f.priceFrom && (ad.price ?? 0) < Number(f.priceFrom)) return false;
    if (f.priceTo && (ad.price ?? Infinity) > Number(f.priceTo)) return false;
    if (f.onlyPhoto && ad.images.length === 0) return false;
    if (f.delivery && !ad.delivery) return false;
    if (f.safeDeal && !ad.safeDeal) return false;
    if (f.installment && !ad.installment) return false;
    if (f.exchange && !ad.exchange) return false;
    if (q) {
      const haystack = normalize(
        [ad.title, ad.description, ad.city, ad.district ?? '', ...ad.attributes.map((a) => a.value)].join(' '),
      );
      if (!haystack.includes(q)) return false;
    }
    return ad.status === 'published' || ad.status === 'sold';
  });

  list = [...list].sort((a, b) => {
    if (a.vip !== b.vip) return a.vip ? -1 : 1;
    if (f.sort === 'prc.a') return (a.price ?? Infinity) - (b.price ?? Infinity);
    if (f.sort === 'prc.d') return (b.price ?? -1) - (a.price ?? -1);
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });
  return list;
}

export function searchAds(all: Ad[], f: Filters): SearchResult {
  const list = filterAds(all, f);
  const start = (f.page - 1) * PAGE_SIZE;
  return { items: list.slice(start, start + PAGE_SIZE), total: list.length };
}

export function getAllAds(myAds: Ad[] = []): Ad[] {
  return [...myAds.filter((a) => a.status !== 'inactive'), ...DEMO_ADS];
}

export function getAdById(id: number, myAds: Ad[] = []): Ad | undefined {
  return myAds.find((a) => a.id === id) ?? DEMO_ADS.find((a) => a.id === id);
}

/** Похожие объявления — та же подкатегория, кроме текущего. */
export function getSimilar(ad: Ad, myAds: Ad[] = [], limit = 4): Ad[] {
  const all = getAllAds(myAds).filter((a) => a.id !== ad.id && a.status === 'published');
  const same = all.filter((a) => a.subcategory === ad.subcategory);
  const rest = all.filter((a) => a.subcategory !== ad.subcategory && a.category === ad.category);
  return [...same, ...rest].slice(0, limit);
}

export function getSeller(sellerId: string) {
  return SELLERS.find((s) => s.id === sellerId);
}

export function countByCategory(all: Ad[], category: string): number {
  return all.filter((a) => a.category === category).length;
}

/** География: город → область. */
export function regionOfCity(city: string) {
  return findRegionByName(city);
}

export function parseFilters(searchParams: URLSearchParams): Filters {
  const get = (k: string) => searchParams.get(k) ?? '';
  return {
    query: get('query'),
    region: get('rgn'),
    city: get('city'),
    category: '',
    subcategory: '',
    priceFrom: get('prc_from'),
    priceTo: get('prc_to'),
    condition: (get('cnd') as Filters['condition']) || '',
    sellerType: (get('cmp') as Filters['sellerType']) || '',
    onlyPhoto: get('photo') === '1',
    delivery: get('dle') === '1',
    safeDeal: get('safe') === '1',
    installment: get('halv') === '1',
    exchange: get('exch') === '1',
    sort: (get('sort') as Filters['sort']) || 'lst.d',
    page: Number(get('page') || 1),
  };
}

export function filtersToParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.query) p.set('query', f.query);
  if (f.region) p.set('rgn', f.region);
  if (f.city) p.set('city', f.city);
  if (f.priceFrom) p.set('prc_from', f.priceFrom);
  if (f.priceTo) p.set('prc_to', f.priceTo);
  if (f.condition) p.set('cnd', f.condition);
  if (f.sellerType) p.set('cmp', f.sellerType);
  if (f.onlyPhoto) p.set('photo', '1');
  if (f.delivery) p.set('dle', '1');
  if (f.safeDeal) p.set('safe', '1');
  if (f.installment) p.set('halv', '1');
  if (f.exchange) p.set('exch', '1');
  if (f.sort !== 'lst.d') p.set('sort', f.sort);
  if (f.page > 1) p.set('page', String(f.page));
  return p;
}
