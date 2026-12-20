/**
 * ДЕМО-ДАННЫЕ.
 *
 * В этом клоне нет цели показывать реальные чужие объявления: набор нужен,
 * чтобы работали экраны каталога, фильтров, карточки и личного кабинета.
 * Структура записи повторяет ответ search-api Куфара (ad_id, subject,
 * price_byn, ad_parameters, images, list_time и т.д.) — см. docs/05-api-поиск.md.
 */
import type { Ad } from '../types';

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

interface Seed {
  id: number;
  title: string;
  price: number | null;
  pricePrefix?: 'от';
  img: string[];
  category: string;
  subcategory: string;
  region: string;
  city: string;
  district?: string;
  sellerId: string;
  time: string;
  condition?: 'new' | 'used';
  attrs: [string, string][];
  desc: string;
  delivery?: boolean;
  exchange?: boolean;
  installment?: boolean;
  safeDeal?: boolean;
  vip?: boolean;
  views: number;
  status?: Ad['status'];
}

const seeds: Seed[] = [
  {
    id: 1101914071, title: 'iPhone 15 128GB, чёрный', price: 1800, img: ['/img/ads/iphone-15.jpg'],
    category: 'telefony-i-planshety', subcategory: 'mobilnye-telefony', region: 'minskaya', city: 'Минский район',
    sellerId: 's-vlad', time: hoursAgo(0.5), attrs: [['Производитель', 'Apple'], ['Модель', 'iPhone 15'], ['Память', '128 ГБ'], ['Состояние', 'Б/у']],
    desc: 'Айфон 15 в отличном состоянии, почти как новый. Полный комплект, аккумулятор 96%.', delivery: true, installment: true, safeDeal: true, views: 412,
  },
  {
    id: 1101913557, title: 'Volkswagen Passat B6 1.8 TSI, 2010', price: 8900, img: ['/img/ads/passat-b6.jpg'],
    category: 'avto-i-zapchasti', subcategory: 'avtomobili', region: 'minsk', city: 'Минск',
    sellerId: 's-sergey', time: hoursAgo(1), attrs: [['Марка', 'Volkswagen'], ['Модель', 'Passat B6'], ['Год', '2010'], ['Коробка', 'Автомат'], ['Пробег', '285 000 км']],
    desc: 'Машина в хорошем состоянии, обслуживалась вовремя. Все вопросы по телефону.', exchange: true, vip: true, views: 1530,
  },
  {
    id: 1100623390, title: 'Стиральная машина Bosch Serie 6, 8 кг', price: 450, img: ['/img/ads/washer-bosch.jpg'],
    category: 'vse-dlya-doma', subcategory: 'bytovaya-tehnika', region: 'gomelskaya', city: 'Гомель',
    sellerId: 's-anna', time: hoursAgo(2), attrs: [['Бренд', 'Bosch'], ['Загрузка', '8 кг'], ['Состояние', 'Б/у']],
    desc: 'Работает исправно, причина продажи — переезд. Самовывоз.', delivery: true, views: 220,
  },
  {
    id: 1101914069, title: 'Горный велосипед Trek Marlin 4, 29"', price: 950, img: ['/img/ads/trek-marlin.jpg'],
    category: 'hobbi-sport-i-turizm', subcategory: 'velosipedy', region: 'minsk', city: 'Минск', district: 'Первомайский',
    sellerId: 's-dmitry', time: hoursAgo(3), attrs: [['Бренд', 'Trek'], ['Модель', 'Marlin 4'], ['Размер рамы', 'L'], ['Состояние', 'Б/у']],
    desc: 'Катался один сезон, всё родное, регулярное обслуживание.', views: 340,
  },
  {
    id: 1101914065, title: 'MacBook Air M2 8/256, серый', price: 2600, img: ['/img/ads/macbook-air-m2.jpg'],
    category: 'kompyuternaya-tehnika', subcategory: 'noutbuki', region: 'minsk', city: 'Минск',
    sellerId: 's-technohouse', time: hoursAgo(4), attrs: [['Бренд', 'Apple'], ['Процессор', 'M2'], ['ОЗУ', '8 ГБ'], ['SSD', '256 ГБ']],
    desc: 'Ноутбук в идеальном состоянии, циклов зарядки 48. Гарантия магазина 3 месяца.', delivery: true, installment: true, safeDeal: true, views: 870,
  },
  {
    id: 1101914060, title: 'Британский котёнок, 3 месяца', price: 600, img: ['/img/ads/british-cat.jpg', '/img/ads/british-cat-2.jpg'],
    category: 'zhivotnye', subcategory: 'koshki', region: 'brestskaya', city: 'Брест',
    sellerId: 's-elena', time: hoursAgo(5), attrs: [['Порода', 'Британская короткошёрстная'], ['Возраст', '3 месяца'], ['Документы', 'Есть']],
    desc: 'Котёнок привит, приучен к лотку. Отдаём в добрые руки.', views: 560,
  },
  {
    id: 1101914055, title: 'Диван-кровать, серый, 210 см', price: 550, img: ['/img/ads/sofa-gray.jpg'],
    category: 'vse-dlya-doma', subcategory: 'mebel', region: 'minsk', city: 'Минск', district: 'Московский',
    sellerId: 's-anna', time: hoursAgo(6), attrs: [['Тип', 'Диван-кровать'], ['Ширина', '210 см'], ['Состояние', 'Б/у']],
    desc: 'Удобный диван, механизм еврокнижка. Забирать самовывозом.', views: 180,
  },
  {
    id: 1101914050, title: 'Коляска-люлька Reindeer Prestige, 2 в 1', price: 400, img: ['/img/ads/stroller.jpg'],
    category: 'vse-dlya-detej-i-mam', subcategory: 'kolyaski', region: 'grodnenskaya', city: 'Гродно',
    sellerId: 's-elena', time: hoursAgo(8), attrs: [['Тип', 'Люлька + прогулочный блок'], ['Состояние', 'Б/у']],
    desc: 'Коляска после одного ребёнка, всё исправно, есть дождевик и сумка.', views: 240,
  },
  {
    id: 1101914045, title: '2-комнатная квартира, 62 м², центр', price: 145000, img: ['/img/ads/apartment-1.jpg', '/img/ads/apartment-2.jpg'],
    category: 'nedvizhimost', subcategory: 'kvartiry', region: 'minsk', city: 'Минск', district: 'Центральный',
    sellerId: 's-dmitry', time: hoursAgo(9), attrs: [['Комнат', '2'], ['Площадь', '62 м²'], ['Этаж', '4/9'], ['Ремонт', 'Косметический']],
    desc: 'Светлая квартира в центре, рядом метро, школа и магазины. Один собственник.', vip: true, safeDeal: true, views: 2210,
  },
  {
    id: 1101914040, title: 'Пуховик женский зимний, 42 размер', price: 180, img: ['/img/ads/puffer-jacket.jpg'],
    category: 'odezhda-i-obuv', subcategory: 'zhenskij-garderob', region: 'minsk', city: 'Минск',
    sellerId: 's-elena', time: hoursAgo(10), attrs: [['Бренд', 'LAWINTER'], ['Размер', '42'], ['Сезон', 'Зима']],
    desc: 'Носился один сезон, состояние отличное.', delivery: true, views: 130,
  },
  {
    id: 1101914035, title: 'Телевизор Samsung QLED 55", 4K', price: 1400, img: ['/img/ads/tv-samsung.jpg'],
    category: 'elektronika', subcategory: 'televizory', region: 'vitebskaya', city: 'Витебск',
    sellerId: 's-technohouse', time: hoursAgo(11), attrs: [['Бренд', 'Samsung'], ['Диагональ', '55"'], ['Разрешение', '4K']],
    desc: 'Телевизор новый, в упаковке. Гарантия 12 месяцев.', delivery: true, installment: true, views: 410,
  },
  {
    id: 1101914030, title: 'Кухонный гарнитур, 2.4 м, белый', price: 1250, img: ['/img/ads/kitchen-white.jpg'],
    category: 'vse-dlya-doma', subcategory: 'mebel', region: 'brestskaya', city: 'Барановичи',
    sellerId: 's-mebelgrad', time: hoursAgo(13), attrs: [['Ширина', '2.4 м'], ['Фасады', 'МДФ, глянец'], ['Состояние', 'Новый']],
    desc: 'Гарнитур в наличии, возможна доставка по области и сборка.', delivery: true, views: 300, condition: 'new',
  },
  {
    id: 1101914025, title: 'Наушники Sony WH-1000XM4', price: 420, img: ['/img/ads/headphones-sony.jpg'],
    category: 'elektronika', subcategory: 'audio', region: 'minsk', city: 'Минск',
    sellerId: 's-vlad', time: hoursAgo(15), attrs: [['Бренд', 'Sony'], ['Тип', 'Накладные'], ['Состояние', 'Б/у']],
    desc: 'Шумоподавление работает отлично, есть чехол и кабель.', delivery: true, views: 380,
  },
  {
    id: 1101914020, title: 'Перфоратор Bosch GBH 2-26 DRE', price: 320, img: ['/img/ads/drill-bosch.jpg'],
    category: 'vse-dlya-doma', subcategory: 'remont-i-strojka', region: 'minskaya', city: 'Солигорск',
    sellerId: 's-sergey', time: hoursAgo(17), attrs: [['Бренд', 'Bosch'], ['Мощность', '800 Вт'], ['Состояние', 'Б/у']],
    desc: 'Инструмент рабочий, использовался для ремонта квартиры.', views: 190,
  },
  {
    id: 1101914015, title: 'BMW 320i E46, 2003, 2.0 бензин', price: 5200, img: ['/img/ads/bmw-e46.jpg'],
    category: 'avto-i-zapchasti', subcategory: 'avtomobili', region: 'minsk', city: 'Минск',
    sellerId: 's-autoplus', time: hoursAgo(19), attrs: [['Марка', 'BMW'], ['Модель', '320i E46'], ['Год', '2003'], ['Пробег', '320 000 км']],
    desc: 'Машина на ходу, есть небольшие косметические замечания. Торг у капота.', exchange: true, views: 1920,
  },
  {
    id: 1101914010, title: 'Холодильник Whirlpool, 2 м, белый', price: 700, img: ['/img/ads/fridge.jpg'],
    category: 'vse-dlya-doma', subcategory: 'bytovaya-tehnika', region: 'mogilevskaya', city: 'Могилёв',
    sellerId: 's-anna', time: hoursAgo(21), attrs: [['Бренд', 'Whirlpool'], ['Высота', '2 м'], ['Состояние', 'Б/у']],
    desc: 'Холодильник морозит хорошо, без нареканий.', delivery: true, views: 160,
  },
  {
    id: 1101914005, title: 'Деревянные кубики, 36 шт', price: 45, img: ['/img/ads/toys.jpg'],
    category: 'vse-dlya-detej-i-mam', subcategory: 'igrushki', region: 'minsk', city: 'Минск',
    sellerId: 's-elena', time: hoursAgo(23), attrs: [['Возраст', 'от 1 года'], ['Материал', 'Дерево'], ['Состояние', 'Новое']],
    desc: 'Развивающий набор, алфавит и цифры. Новый, в упаковке.', condition: 'new', delivery: true, views: 90,
  },
  {
    id: 1101914000, title: 'Акустическая гитара Yamaha F310', price: 300, img: ['/img/ads/guitar.jpg'],
    category: 'hobbi-sport-i-turizm', subcategory: 'muzykalnye-instrumenty', region: 'grodnenskaya', city: 'Гродно',
    sellerId: 's-dmitry', time: hoursAgo(26), attrs: [['Бренд', 'Yamaha'], ['Модель', 'F310'], ['Состояние', 'Б/у']],
    desc: 'Гитара в хорошем состоянии, свежие струны, чехол в подарок.', views: 210,
  },
  {
    id: 1101913995, title: 'Кроссовки Nike Air Force 1, 42', price: 250, img: ['/img/ads/sneakers.webp'],
    category: 'odezhda-i-obuv', subcategory: 'obuv', region: 'minsk', city: 'Минск',
    sellerId: 's-vlad', time: hoursAgo(28), attrs: [['Бренд', 'Nike'], ['Размер', '42'], ['Состояние', 'Новое']],
    desc: 'Оригинал, новые, примерялись один раз.', condition: 'new', delivery: true, views: 350,
  },
  {
    id: 1101913990, title: 'Ремонт квартир под ключ', price: null, img: ['/img/ads/apartment-2.jpg'],
    category: 'uslugi', subcategory: 'remont', region: 'minsk', city: 'Минск',
    sellerId: 's-technohouse', time: hoursAgo(30), attrs: [['Выезд', 'Бесплатно'], ['Договор', 'Да'], ['Опыт', '12 лет']],
    desc: 'Полный ремонт квартир: от демонтажа до чистовой отделки. Смета и договор.', views: 480,
  },
  {
    id: 1101913985, title: 'Аренда 1-комнатной квартиры на сутки', price: 90, pricePrefix: 'от', img: ['/img/ads/apartment-1.jpg'],
    category: 'nedvizhimost', subcategory: 'arenda-kvartir', region: 'minsk', city: 'Минск', district: 'Центральный',
    sellerId: 's-dmitry', time: hoursAgo(33), attrs: [['Комнат', '1'], ['Площадь', '38 м²'], ['Спальных мест', '3']],
    desc: 'Уютная квартира рядом с метро, всё для проживания есть.', safeDeal: true, views: 620,
  },
  {
    id: 1101913980, title: 'Услуги электрика, выезд по Минску', price: 30, pricePrefix: 'от', img: ['/img/ads/drill-bosch.jpg'],
    category: 'uslugi', subcategory: 'remont', region: 'minsk', city: 'Минск',
    sellerId: 's-sergey', time: hoursAgo(36), attrs: [['Выезд', 'В день обращения'], ['Гарантия', '6 месяцев']],
    desc: 'Замена проводки, установка розеток и автоматов, диагностика.', views: 140,
  },
  {
    id: 1101913975, title: 'Сдам 2-комнатную квартиру на длительный срок', price: 950, img: ['/img/ads/apartment-2.jpg'],
    category: 'nedvizhimost', subcategory: 'arenda-kvartir', region: 'grodnenskaya', city: 'Гродно',
    sellerId: 's-anna', time: daysAgo(2), attrs: [['Комнат', '2'], ['Площадь', '56 м²'], ['Этаж', '5/9']],
    desc: 'Квартира с мебелью и техникой, рядом парк и остановка.', views: 510,
  },
  {
    id: 1101913970, title: 'Водитель категории C, вакансия', price: 2500, img: ['/img/ads/passat-b6.jpg'],
    category: 'rabota-i-biznes', subcategory: 'vakansii', region: 'minsk', city: 'Минск',
    sellerId: 's-autoplus', time: daysAgo(3), attrs: [['Занятость', 'Полная'], ['Опыт', 'от 1 года'], ['Оформление', 'По ТК']],
    desc: 'Требуется водитель категории C, доставка по Беларуси, график 5/2.', views: 780,
  },
];

export const DEMO_ADS: Ad[] = seeds.map((s) => ({
  id: s.id,
  title: s.title,
  price: s.price,
  pricePrefix: s.pricePrefix,
  images: s.img,
  category: s.category,
  subcategory: s.subcategory,
  region: s.region,
  city: s.city,
  district: s.district,
  description: s.desc,
  attributes: s.attrs.map(([label, value]) => ({ label, value })),
  sellerId: s.sellerId,
  publishedAt: s.time,
  views: s.views,
  condition: s.condition ?? 'used',
  delivery: !!s.delivery,
  exchange: !!s.exchange,
  installment: !!s.installment,
  safeDeal: !!s.safeDeal,
  vip: !!s.vip,
  status: s.status ?? 'published',
}));

export const TOTAL_ADS_LABEL = '6 548 811';
