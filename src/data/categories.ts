// Дерево категорий — повторяет структуру Куфара: 14 разделов, у каждого есть подразделы.
// slug используется в URL: /l/telefony-i-planshety/mobilnye-telefony

export interface Subcategory {
  slug: string;
  name: string;
}

export interface Category {
  slug: string;
  name: string;
  /** Эмодзи-иконка для плитки на главной (в оригинале — PNG/SVG). */
  icon: string;
  color: string;
  subcategories: Subcategory[];
}

export const CATEGORIES: Category[] = [
  {
    slug: 'avto-i-zapchasti',
    name: 'Авто и запчасти',
    icon: '🚗',
    color: '#e8f3ff',
    subcategories: [
      { slug: 'avtomobili', name: 'Автомобили' },
      { slug: 'moto', name: 'Мотоциклы и скутеры' },
      { slug: 'zapchasti', name: 'Запчасти' },
      { slug: 'shiny-i-diski', name: 'Шины и диски' },
      { slug: 'gruzovye-avto', name: 'Грузовые автомобили' },
    ],
  },
  {
    slug: 'nedvizhimost',
    name: 'Недвижимость',
    icon: '🏢',
    color: '#e9f7ef',
    subcategories: [
      { slug: 'kvartiry', name: 'Квартиры' },
      { slug: 'arenda-kvartir', name: 'Аренда квартир' },
      { slug: 'doma', name: 'Дома и коттеджи' },
      { slug: 'uchastki', name: 'Земельные участки' },
      { slug: 'kommercheskaya', name: 'Коммерческая недвижимость' },
    ],
  },
  {
    slug: 'telefony-i-planshety',
    name: 'Телефоны и планшеты',
    icon: '📱',
    color: '#f0edff',
    subcategories: [
      { slug: 'mobilnye-telefony', name: 'Мобильные телефоны' },
      { slug: 'planshety', name: 'Планшеты' },
      { slug: 'aksessuary', name: 'Аксессуары' },
      { slug: 'umnye-chasy', name: 'Умные часы' },
    ],
  },
  {
    slug: 'kompyuternaya-tehnika',
    name: 'Компьютерная техника',
    icon: '💻',
    color: '#eef3f8',
    subcategories: [
      { slug: 'noutbuki', name: 'Ноутбуки' },
      { slug: 'kompyutery', name: 'Компьютеры' },
      { slug: 'monitory', name: 'Мониторы' },
      { slug: 'komplektuyushchie', name: 'Комплектующие' },
      { slug: 'setevoe-oborudovanie', name: 'Сетевое оборудование' },
    ],
  },
  {
    slug: 'elektronika',
    name: 'Электроника',
    icon: '🎧',
    color: '#fff4e5',
    subcategories: [
      { slug: 'televizory', name: 'Телевизоры' },
      { slug: 'audio', name: 'Аудио и наушники' },
      { slug: 'igry-i-pristavki', name: 'Игры и приставки' },
      { slug: 'foto-i-video', name: 'Фото и видео' },
    ],
  },
  {
    slug: 'vse-dlya-doma',
    name: 'Все для дома',
    icon: '🛋️',
    color: '#fdeef1',
    subcategories: [
      { slug: 'mebel', name: 'Мебель' },
      { slug: 'bytovaya-tehnika', name: 'Бытовая техника' },
      { slug: 'tekstil', name: 'Текстиль и ковры' },
      { slug: 'posuda', name: 'Посуда' },
      { slug: 'remont-i-strojka', name: 'Ремонт и стройка' },
    ],
  },
  {
    slug: 'odezhda-i-obuv',
    name: 'Одежда и обувь',
    icon: '👗',
    color: '#f3e8ff',
    subcategories: [
      { slug: 'zhenskij-garderob', name: 'Женский гардероб' },
      { slug: 'muzhskoj-garderob', name: 'Мужской гардероб' },
      { slug: 'detskaya-odezhda', name: 'Детская одежда' },
      { slug: 'obuv', name: 'Обувь' },
      { slug: 'aksessuary-odezhda', name: 'Аксессуары' },
    ],
  },
  {
    slug: 'vse-dlya-detej-i-mam',
    name: 'Всё для детей и мам',
    icon: '🍼',
    color: '#e8f8f4',
    subcategories: [
      { slug: 'kolyaski', name: 'Коляски' },
      { slug: 'avtokresla', name: 'Автокресла' },
      { slug: 'igrushki', name: 'Игрушки' },
      { slug: 'detskaya-mebel', name: 'Детская мебель' },
    ],
  },
  {
    slug: 'hobbi-sport-i-turizm',
    name: 'Хобби, спорт и туризм',
    icon: '🚲',
    color: '#eaf6e4',
    subcategories: [
      { slug: 'velosipedy', name: 'Велосипеды' },
      { slug: 'trenazhery', name: 'Тренажёры' },
      { slug: 'turizm', name: 'Туризм и отдых' },
      { slug: 'muzykalnye-instrumenty', name: 'Музыкальные инструменты' },
      { slug: 'knigi', name: 'Книги и журналы' },
    ],
  },
  {
    slug: 'zhivotnye',
    name: 'Животные',
    icon: '🐾',
    color: '#fff7e0',
    subcategories: [
      { slug: 'koshki', name: 'Кошки' },
      { slug: 'sobaki', name: 'Собаки' },
      { slug: 'pticy', name: 'Птицы' },
      { slug: 'tovary-dlya-zhivotnyh', name: 'Товары для животных' },
    ],
  },
  {
    slug: 'uslugi',
    name: 'Услуги',
    icon: '🔧',
    color: '#e8f3ff',
    subcategories: [
      { slug: 'remont', name: 'Ремонт и отделка' },
      { slug: 'stroitelstvo', name: 'Строительство' },
      { slug: 'krasota', name: 'Красота и здоровье' },
      { slug: 'obuchenie', name: 'Обучение' },
      { slug: 'gruzoperevozki', name: 'Грузоперевозки' },
    ],
  },
  {
    slug: 'rabota-i-biznes',
    name: 'Работа и бизнес',
    icon: '💼',
    color: '#eef0f3',
    subcategories: [
      { slug: 'vakansii', name: 'Вакансии' },
      { slug: 'rezume', name: 'Резюме' },
      { slug: 'gotovyj-biznes', name: 'Готовый бизнес' },
      { slug: 'oborudovanie', name: 'Оборудование' },
    ],
  },
  {
    slug: 'sad-i-ogorod',
    name: 'Сад и огород',
    icon: '🌿',
    color: '#eef7e2',
    subcategories: [
      { slug: 'rasteniya', name: 'Растения' },
      { slug: 'instrumenty', name: 'Инструменты' },
      { slug: 'mebel-dlya-sada', name: 'Мебель для сада' },
      { slug: 'urozhaj', name: 'Урожай' },
    ],
  },
  {
    slug: 'prochee',
    name: 'Прочее',
    icon: '📦',
    color: '#f2f3f5',
    subcategories: [{ slug: 'raznoe', name: 'Разное' }],
  },
];

export const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((c) => [c.slug, c]));

export function getCategory(slug?: string): Category | undefined {
  return slug ? CATEGORY_BY_SLUG.get(slug) : undefined;
}

export function getSubcategory(categorySlug?: string, subSlug?: string) {
  return getCategory(categorySlug)?.subcategories.find((s) => s.slug === subSlug);
}

/** «Женский гардероб» → «женский гардероб» (для заголовков «Все объявления в …»). */
export function categoryTitle(categorySlug?: string, subSlug?: string): string {
  const sub = getSubcategory(categorySlug, subSlug);
  if (sub) return sub.name;
  return getCategory(categorySlug)?.name ?? 'Все объявления';
}
