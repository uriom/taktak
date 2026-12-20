// Форматирование цен, дат и чисел «как на Куфаре».

/** 1800 → «1 800 р.» (неразрывный пробел как разделитель тысяч). */
export function formatPrice(price: number | null, prefix?: 'от'): string {
  if (price === null) return 'Договорная';
  const formatted = price.toLocaleString('ru-RU').replace(/\u00A0/g, ' ');
  return `${prefix ? prefix + ' ' : ''}${formatted} р.`;
}

/** Цена за м², за сутки и т.п. */
export function formatPriceWithUnit(price: number, unit: string): string {
  return `${formatPrice(price, 'от')}${unit}`;
}

const MONTHS = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

function pluralDay(n: number) {
  return n;
}

/**
 * Дата публикации в формате Куфара:
 *  сегодня → «Сегодня, 14:05», вчера → «Вчера, 09:12», дальше → «13 дек., 15:55».
 */
export function formatPublishedAt(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / 86_400_000);

  if (diffDays === 0) return `Сегодня, ${time}`;
  if (diffDays === 1) return `Вчера, ${time}`;
  const month = MONTHS[date.getMonth()].slice(0, 3);
  return `${pluralDay(date.getDate())} ${month}., ${time}`;
}

/** «16 декабря 2024» — для страницы объявления. */
export function formatFullDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Относительная дата регистрации продавца: «на Куфаре с апреля, 2022». */
export function formatSellerSince(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('ru-RU').replace(/\u00A0/g, ' ');
}

export function formatViews(views: number): string {
  return `${formatNumber(views)} ${plural(views, ['просмотр', 'просмотра', 'просмотров'])}`;
}

export function plural(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

/** «2 объявления» / «5 объявлений». */
export function adsCountLabel(n: number): string {
  return `${formatNumber(n)} ${plural(n, ['объявление', 'объявления', 'объявлений'])}`;
}

export function declension(n: number, one: string, few: string, many: string): string {
  return plural(n, [one, few, many]);
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('375')) {
    return `+375 (${digits.slice(3, 5)}) ${digits.slice(5, 8)}-${digits.slice(8, 10)}-${digits.slice(10)}`;
  }
  return phone;
}

export function formatMonthYear(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
}
