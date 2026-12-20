// Доменные типы клона. Повторяют поля, которые реальный API Куфара отдаёт в объявлении.

export type Condition = 'new' | 'used';
export type SellerType = 'private' | 'company';
/** Тип профиля пользователя: на Куфаре это «Частный» и «Бизнес». */
export type ProfileType = 'private' | 'business';
export type AdStatus = 'published' | 'moderation' | 'rejected' | 'inactive' | 'sold';

export interface AdAttribute {
  label: string;
  value: string;
}

export interface Ad {
  /** ad_id / list_id — 10-значный номер, как на Куфаре. */
  id: number;
  title: string;
  /** Цена в белорусских рублях; null = «Договорная». */
  price: number | null;
  pricePrefix?: 'от';
  images: string[];
  category: string;
  subcategory: string;
  region: string;
  city: string;
  district?: string;
  description: string;
  attributes: AdAttribute[];
  sellerId: string;
  publishedAt: string;
  views: number;
  condition: Condition;
  delivery: boolean;
  exchange: boolean;
  installment: boolean;
  safeDeal: boolean;
  vip: boolean;
  status: AdStatus;
  rejectionReason?: string;
  isMine?: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  type: ProfileType;
  emailVerified: boolean;
  phoneVerified: boolean;
  twoFactor: boolean;
  since: string;
}

export interface Message {
  id: string;
  from: 'me' | 'them';
  text: string;
  at: string;
}

export interface Dialog {
  id: string;
  adId: number;
  name: string;
  messages: Message[];
  unread: number;
}

export interface Filters {
  query: string;
  region: string;
  city: string;
  category: string;
  subcategory: string;
  priceFrom: string;
  priceTo: string;
  condition: '' | Condition;
  sellerType: '' | SellerType;
  onlyPhoto: boolean;
  delivery: boolean;
  safeDeal: boolean;
  installment: boolean;
  exchange: boolean;
  sort: 'lst.d' | 'prc.a' | 'prc.d';
  page: number;
}
