import type { Item } from '../types';

export const SKILLS: Item[] = [
  {
    id: 'sk-html', category: 'skill', name: 'Вёрстка с нуля (HTML/CSS)',
    desc: 'Понимаешь, из чего состоит страница, и перестаёшь бояться слова «див».',
    fact: 'HTML — это разметка, а не язык программирования: в нём нет переменных и циклов. Семантические теги (header, nav, main, h1) нужны не для красоты: по ним работают скринридеры и поисковики. Flexbox раскладывает в одну ось, Grid — в две.',
    cost: 140, levelReq: 1, repReq: 0, effects: { locMult: 1.1, tokenMult: 1.03 }, icon: 'sk-html', maxLevel: 1,
  },
  {
    id: 'sk-git', category: 'skill', name: 'Git и GitHub',
    desc: 'Коммитишь мелко и часто, ветки не боишься.',
    fact: 'Коммит — это снимок состояния, а не «сохранение файла». Ветки в Git дешёвые: создавай отдельную на каждую задачу (git checkout -b fix/login). Коммить маленькими порциями: откатывать один маленький коммит куда проще, чем неделю работы.',
    cost: 320, levelReq: 2, repReq: 4, effects: { locMult: 1.08, critChance: 0.03 }, icon: 'sk-git', maxLevel: 1,
  },
  {
    id: 'sk-js', category: 'skill', name: 'JavaScript-база',
    desc: 'Понимаешь, почему код выполняется не в том порядке.',
    fact: 'JavaScript однопоточный, но асинхронный: пока ждём ответ сервера, поток не простаивает. Промис — это «обещание результата позже», async/await — удобная запись работы с ним. await без причины в цикле превращает параллельные запросы в последовательные — и тормозит.',
    cost: 700, levelReq: 3, repReq: 10, effects: { locMult: 1.2, tokenMult: 1.1 }, icon: 'sk-js', maxLevel: 1,
  },
  {
    id: 'sk-debug', category: 'skill', name: 'Отладка по-умному',
    desc: 'Читаешь ошибки и чинишь за минуты, а не за ночь.',
    fact: 'Текст ошибки читают с конца: последняя строка обычно и есть причина. Сделай минимальный воспроизводимый пример — в половине случаев решение найдётся само. git bisect делением пополам находит коммит, который всё сломал.',
    cost: 1600, levelReq: 4, repReq: 18, effects: { orderRiskDelta: 0.06, orderRewardMult: 1.1 }, icon: 'sk-debug', maxLevel: 1,
  },
  {
    id: 'sk-ts', category: 'skill', name: 'TypeScript',
    desc: 'Типы ловят ошибки до того, как их увидит пользователь.',
    fact: 'TypeScript проверяет типы до запуска кода. По данным исследований с переносом кода на TS, около 15 % типичных багов отлавливаются ещё на этапе компиляции. any полностью отключает проверку — используй unknown, если тип действительно неизвестен.',
    cost: 3400, levelReq: 5, repReq: 28, effects: { locMult: 1.15, critChance: 0.04, orderRiskDelta: 0.04 }, icon: 'sk-ts', maxLevel: 1,
  },
  {
    id: 'sk-prompt', category: 'skill', name: 'Промпт-инжиниринг',
    desc: 'Просишь модель так, чтобы она попадала с первого раза.',
    fact: 'Рабочая формула промпта: роль + контекст + задача + формат ответа + 1–3 примера. Примеры (few-shot) дают больший прирост точности, чем вежливость или «очень важно». Проси модель сначала составить план, а потом писать код — так ошибок заметно меньше.',
    cost: 7500, levelReq: 6, repReq: 42, effects: { locMult: 1.25, tokenMult: 1.15 }, icon: 'sk-prompt', maxLevel: 1,
  },
  {
    id: 'sk-context', category: 'skill', name: 'Контекстное окно',
    desc: 'Знаешь, что модель видит только то, что влезло в контекст.',
    fact: 'Модель не «помнит» предыдущие сообщения — она каждый раз читает весь контекст заново. Токен ≈ 0,75 английского слова, и он расходуется и на вход, и на ответ. Если скормить весь проект целиком, важное потонет: передавай только релевантные файлы.',
    cost: 16_000, levelReq: 7, repReq: 58, effects: { critChance: 0.05, tapEnergyDiscount: 0.04, tokenMult: 1.1 }, icon: 'sk-context', maxLevel: 1,
  },
  {
    id: 'sk-terminal', category: 'skill', name: 'Терминал и CLI',
    desc: 'Больше не боишься чёрного окна с мигающим курсором.',
    fact: 'Львиная доля работы вайбкодера — в терминале: cd, ls, grep, curl, npm, git. Почти у любой команды есть --help, а у npm — скрипты в package.json. Если команда не найдена — дело почти всегда в PATH, а не в «сломанном компьютере».',
    cost: 26_000, levelReq: 8, repReq: 72, effects: { orderSpeedMult: 0.85, tapEnergyDiscount: 0.03, locPerTap: 4 }, icon: 'sk-terminal', maxLevel: 1,
  },
  {
    id: 'sk-api', category: 'skill', name: 'Работа с LLM API',
    desc: 'Гоняешь запросы из кода и управляешь параметрами.',
    fact: 'temperature управляет случайностью: 0–0.3 для кода и извлечения фактов, 0.7–1.0 для идей. Стриминг (stream: true) не ускоряет модель, но пользователь видит ответ сразу — ощущаемая задержка падает в разы. Всегда обрабатывай 429: это лимит запросов, нужен повтор с паузой.',
    cost: 42_000, levelReq: 9, repReq: 88, effects: { tokenMult: 1.25, passiveMult: 1.1 }, icon: 'sk-api', maxLevel: 1,
  },
  {
    id: 'sk-deploy', category: 'skill', name: 'Деплой и CI/CD',
    desc: 'Код уезжает в прод по кнопке, а не «по настроению».',
    fact: 'CI — это робот, который на каждый пуш прогоняет линтер и тесты. CD — доводит прошедшую сборку до прода. Платформы вроде Vercel, Netlify и Fly.io деплоят прямо из гита. Секреты (ключи API) хранят в переменных окружения, а не в коде — иначе их увидят все.',
    cost: 68_000, levelReq: 10, repReq: 105, effects: { passiveMult: 1.2, upkeepMult: 0.85 }, icon: 'sk-deploy', maxLevel: 1,
  },
  {
    id: 'sk-rag', category: 'skill', name: 'RAG: поиск по своим данным',
    desc: 'Модель отвечает по твоей базе, а не выдумывает.',
    fact: 'RAG = retrieval + generation. Документы режут на чанки по 300–800 токенов с перекрытием, превращают в векторы (эмбеддинги) и ищут ближайшие по смыслу, а не по словам. Найденные куски кладут в промпт — именно поэтому модель перестаёт фантазировать.',
    cost: 110_000, levelReq: 11, repReq: 128, effects: { tokenMult: 1.2, orderRewardMult: 1.15, critChance: 0.04 }, icon: 'sk-rag', maxLevel: 1,
  },
  {
    id: 'sk-agents', category: 'skill', name: 'AI-агенты',
    desc: 'Собираешь не чат-бота, а работающий конвейер.',
    fact: 'Агент = модель + набор инструментов + цикл «подумай → вызови инструмент → посмотри результат». Давай минимум инструментов и жёсткий лимит шагов, иначе агент уходит в бесконечный цикл. Для денежных и необратимых действий оставляй человека в контуре: модель предлагает, человек нажимает.',
    cost: 220_000, levelReq: 13, repReq: 160, effects: { passiveMult: 1.25, orderSpeedMult: 0.85, orderRiskDelta: 0.05 }, icon: 'sk-agents', maxLevel: 1,
  },
  {
    id: 'sk-testing', category: 'skill', name: 'Тесты и код-ревью',
    desc: 'Ломаешь свой код раньше, чем это сделает пользователь.',
    fact: 'Тест — это исполняемая документация: он фиксирует, как код должен себя вести. Пиши тест на баг до исправления: он упадёт, потом позеленеет, и регрессия больше не пройдёт. На ревью смотрят на риск, а не на стиль — стиль проверяет линтер.',
    cost: 400_000, levelReq: 15, repReq: 200, effects: { orderRiskDelta: 0.08, orderRewardMult: 1.2, critChance: 0.03 }, icon: 'sk-testing', maxLevel: 1,
  },
];

export const HARDWARE: Item[] = [
  {
    id: 'hw-laptop-used', category: 'hardware', name: 'Ноут «Пенёк-3000»',
    desc: 'Греется, шумит, но тянет редактор и двадцать вкладок. Почти.',
    fact: 'Для старта в вайбкодинге хватает любого ноутбука: код пишешь ты и модель, а не видеокарта. Первое, что реально стоит улучшить, — это объём памяти (RAM) и SSD: на жёстком диске сборка проекта ощутимо тормозит.',
    cost: 350, levelReq: 1, repReq: 0, effects: { locPerTap: 1 }, icon: 'hw-laptop-used', maxLevel: 8, costGrowth: 1.85,
  },
  {
    id: 'hw-keyboard', category: 'hardware', name: 'Механическая клавиатура',
    desc: 'Каждый тап отзывается щелчком. Приятно и немного громко.',
    fact: 'Механические переключатели дают тактильную отдачу и снижают число опечаток. Но главное — не клавиатура: выучи горячие клавиши редактора. Переход с мыши на Ctrl+P / Cmd+Shift+F экономит часы в неделю.',
    cost: 1400, levelReq: 2, repReq: 3, effects: { locPerTap: 2, critChance: 0.02 }, icon: 'hw-keyboard', maxLevel: 8, costGrowth: 1.9,
  },
  {
    id: 'hw-monitor', category: 'hardware', name: 'Второй монитор',
    desc: 'Слева — код, справа — чат с моделью. Классика жанра.',
    fact: 'Переключение контекста дорого: после каждого переключения на другую задачу нужно время, чтобы вернуться в поток. Отдельный экран под документацию или чат с моделью убирает это переключение. Но два монитора не заменяют фокус.',
    cost: 4200, levelReq: 3, repReq: 9, effects: { locPerTap: 3, focusRegen: 0.06 }, icon: 'hw-monitor', maxLevel: 8, costGrowth: 1.9,
  },
  {
    id: 'hw-macbook', category: 'hardware', name: 'MacBook на M-серии',
    desc: 'Держит сутки без зарядки и не взлетает при сборке.',
    fact: 'Apple Silicon — это ARM-архитектура, как в смартфонах: высокая производительность на ватт. Плюс Unix-подложка (BSD), поэтому терминал и пакетные менеджеры ведут себя предсказуемо. На x86 такого сочетания обычно нет.',
    cost: 13_000, levelReq: 5, repReq: 20, effects: { locPerTap: 6, locMult: 1.1 }, icon: 'hw-macbook', maxLevel: 8, costGrowth: 1.95,
  },
  {
    id: 'hw-rtx', category: 'hardware', name: 'Станция с RTX',
    desc: 'Локальные модели запускаются без облака и без счетов.',
    fact: 'Для локального запуска модели решают две вещи: объём VRAM и скорость памяти. Квантизация (Q4/Q5) сжимает веса в 3–4 раза, теряя немного качества. Правило простое: модель целиком плюс контекст должны влезть в видеопамять.',
    cost: 48_000, levelReq: 8, repReq: 45, effects: { locPerTap: 14, tokenMult: 1.15 }, icon: 'hw-rtx', maxLevel: 8, costGrowth: 2,
  },
  {
    id: 'hw-cluster', category: 'hardware', name: 'Аренда GPU-кластера',
    desc: 'Тысячи ядер, которые стоят денег каждую секунду.',
    fact: 'Облачные GPU берут поминутно, поэтому экономия здесь та же, что и в коде: меньше холостых прогонов, батчи побольше, логи подробнее. Всегда выставляй лимит бюджета — «забытый» кластер способен съесть месячную выручку за ночь.',
    cost: 190_000, levelReq: 12, repReq: 90, effects: { locPerTap: 40, passiveMult: 1.2 }, icon: 'hw-cluster', maxLevel: 8, costGrowth: 2.05,
  },
  {
    id: 'hw-ups', category: 'hardware', name: 'ИБП и сетевой фильтр',
    desc: 'Скачок напряжения больше не роняет всё, что ты не сохранил.',
    fact: 'Для локального железа ИБП — страховка от дешёвых катастроф: скачок питания убивает блок питания, а вместе с ним и незавершённое обучение модели. Три минуты автономности — это ровно столько, сколько нужно, чтобы сохраниться.',
    cost: 0, costGpu: 4, levelReq: 6, repReq: 30, effects: { energyRegen: 0.35, focusRegen: 0.2 }, icon: 'hw-ups', maxLevel: 1,
  },
  {
    id: 'hw-lambda', category: 'hardware', name: 'Serverless-GPU по требованию',
    desc: 'Ускорители, которые включаются, когда нужны, и выключаются, когда нет.',
    fact: 'Serverless-GPU удобен для пиков нагрузки, но для постоянной работы резервирование на месяц выходит дешевле повременной аренды. Считай оба сценария, прежде чем платить.',
    cost: 0, costGpu: 12, levelReq: 10, repReq: 80, effects: { locPerTap: 30, critChance: 0.03 }, icon: 'hw-lambda', maxLevel: 1,
  },
  {
    id: 'hw-tpu', category: 'hardware', name: 'TPU-под',
    desc: 'Специализированные тензорные ускорители. Не для игр — для батчей.',
    fact: 'ASIC-ускорители выигрывают не пиками, а пропускной способностью на ватт в стабильных нагрузках: обучение и инференс большими батчами. Для одного запроса они не быстрее GPU — их сила в объёме.',
    cost: 0, costGpu: 35, levelReq: 13, repReq: 140, effects: { locMult: 1.15, passiveMult: 1.15 }, icon: 'hw-tpu', maxLevel: 1,
  },
];

export const HOUSING: Item[] = [
  {
    id: 'ho-coworking', category: 'housing', name: 'Подвал коворкинга',
    desc: 'Кофе бесплатный, розетки в дефиците. Дешевле некуда — зато фокус.',
    fact: 'Коворкинг — это не про стол, а про окружение: рядом люди, которые тоже работают. Смена обстановки дом → коворкинг часто возвращает сосредоточенность, которую дома сложно удержать из-за бытовых отвлечений.',
    cost: 800, levelReq: 1, repReq: 2, effects: { focusRegen: 0.35 }, upkeepPerSec: 0.15, icon: 'ho-coworking', maxLevel: 8, costGrowth: 1.9,
  },
  {
    id: 'ho-hostel', category: 'housing', name: 'Хостел «Синтаксис»',
    desc: 'Восемь таких же, как ты, и один общий удлинитель. Фокус и настроение.',
    fact: 'Сон — самый недооценённый инструмент производительности. При недосыпе падают внимание и рабочая память, из-за чего задачи решаются дольше. Ночи «допиливаю ещё чуть-чуть» обычно стоят следующего дня целиком.',
    cost: 3200, levelReq: 2, repReq: 8, effects: { focusRegen: 0.25, moodDecayMult: 0.85, maxMood: 6 }, upkeepPerSec: 0.7, icon: 'ho-hostel', maxLevel: 8, costGrowth: 1.9,
  },
  {
    id: 'ho-flat', category: 'housing', name: 'Однушка у метро',
    desc: 'Своя кухня, свой стол и тишина. Фокус и энергия — рабочий режим.',
    fact: 'Отдельное рабочее место работает как условный рефлекс: сел за стол — мозг понимает, что пора работать. Работа из кровати размывает эту связку, и со временем засыпать становится сложнее.',
    cost: 13_000, levelReq: 4, repReq: 18, effects: { focusRegen: 0.4, energyRegen: 0.9, maxEnergy: 6 }, upkeepPerSec: 2, icon: 'ho-flat', maxLevel: 8, costGrowth: 1.95,
  },
  {
    id: 'ho-loft', category: 'housing', name: 'Лофт с видом на серверную',
    desc: 'Два этажа, хороший свет и стабильный аплинк. Лучший выбор против выгорания.',
    fact: 'Свет и воздух влияют на работоспособность сильнее, чем кажется: при тусклом освещении быстрее устают глаза и падает концентрация. Дневной свет у окна и проветривание — самый дешёвый апгрейд рабочего места.',
    cost: 55_000, levelReq: 6, repReq: 35, effects: { focusRegen: 0.7, moodDecayMult: 0.72, maxMood: 12, moodRegen: 0.02 }, upkeepPerSec: 6, icon: 'ho-loft', maxLevel: 8, costGrowth: 2,
  },
  {
    id: 'ho-villa', category: 'housing', name: 'Вилла на Бали',
    desc: 'Океан в двадцати метрах. Пинг, правда, так себе. Фокус и энергия на максимуме.',
    fact: 'Удалёнка сдвигает главный навык с «присутствия» на письменную коммуникацию. Хорошо написанное сообщение заменяет созвон: контекст, что сделано, что дальше, что нужно от адресата. И обязательно учитывай часовые пояса.',
    cost: 260_000, levelReq: 9, repReq: 70, effects: { focusRegen: 0.85, energyRegen: 1.4, maxEnergy: 12, maxFocus: 8 }, upkeepPerSec: 15, icon: 'ho-villa', maxLevel: 8, costGrowth: 2.05,
  },
  {
    id: 'ho-campus', category: 'housing', name: 'Свой кампус',
    desc: 'Здесь пишут код, спят, едят и спорят про табы. Всё сразу — и аренда тоже.',
    fact: 'Масштабируется не код, а процессы: ревью, общие соглашения, линтеры, автотесты и документация по решениям. Без них команда из пяти человек начинает тратить больше времени на стыковку, чем на разработку.',
    cost: 1_400_000, levelReq: 13, repReq: 140, effects: { focusRegen: 1.5, energyRegen: 2.2, moodDecayMult: 0.6, moodRegen: 0.05, maxEnergy: 20, maxFocus: 15, maxMood: 15 }, upkeepPerSec: 45, icon: 'ho-campus', maxLevel: 5, costGrowth: 2.1,
  },
];

export const STYLE: Item[] = [
  {
    id: 'st-hoodie', category: 'style', name: 'Худи «I ship at night»',
    desc: 'Удобное, тёплое и сразу объясняет окружающим, кто ты.',
    fact: 'Публичность — это навык, а не талант. Короткие регулярные посты о том, что ты делаешь, работают лучше редких «больших» публикаций: аудитория растёт от последовательности, а не от одного удачного выстрела.',
    cost: 500, levelReq: 1, repReq: 1, effects: { moodDecayMult: 0.92, repMult: 1.02 }, icon: 'st-hoodie', maxLevel: 8, costGrowth: 1.8,
  },
  {
    id: 'st-cap', category: 'style', name: 'Кепка «deploy it»',
    desc: 'Напоминание: незадеплоенный код не существует.',
    fact: 'Главный навык вайбкодера — не написать код, а довести его до прода. Правило «если это не выкачено, этого нет» дисциплинирует сильнее, чем ещё один изученный фреймворк.',
    cost: 2200, levelReq: 2, repReq: 6, effects: { critChance: 0.02, moodDecayMult: 0.9, locPerTap: 1 }, icon: 'st-cap', maxLevel: 8, costGrowth: 1.85,
  },
  {
    id: 'st-merch', category: 'style', name: 'Мерч своего проекта',
    desc: 'Люди носят твой логотип. Ты всё ещё не до конца в это веришь.',
    fact: 'Личный бренд для разработчика — это повторяющаяся польза, а не логотип. Пиши о том, что реально решил, показывай код и цифры: такое читают и запоминают, потому что это можно применить у себя.',
    cost: 9000, levelReq: 4, repReq: 15, effects: { repMult: 1.05, moodDecayMult: 0.88, tokenMult: 1.05 }, icon: 'st-merch', maxLevel: 8, costGrowth: 1.85,
  },
  {
    id: 'st-chair', category: 'style', name: 'Нормальное кресло',
    desc: 'Спина перестала напоминать о себе каждый час.',
    fact: 'Эргономика дешёвая и работает: верх монитора — на уровне глаз, локти согнуты примерно под 90°, стопы полностью на полу или на подставке. Боль в запястье и шее почти всегда лечится посадкой, а не таблеткой.',
    cost: 24_000, levelReq: 6, repReq: 32, effects: { focusRegen: 0.22, energyRegen: 0.3 }, icon: 'st-chair', maxLevel: 8, costGrowth: 1.9,
  },
  {
    id: 'st-glasses', category: 'style', name: 'Очки с фильтром синего',
    desc: 'Глаза устают заметно позже, чем раньше.',
    fact: 'Правило 20-20-20: каждые 20 минут смотри на 20 футов (≈6 метров) в течение 20 секунд. Это снижает напряжение глаз при долгой работе за экраном. И чаще моргай — при чтении кода моргание становится реже.',
    cost: 62_000, levelReq: 8, repReq: 55, effects: { focusRegen: 0.3, moodDecayMult: 0.8, maxFocus: 5 }, icon: 'st-glasses', maxLevel: 8, costGrowth: 1.9,
  },
  {
    id: 'st-watch', category: 'style', name: 'Умные часы',
    desc: 'Считают шаги, сон и пульс. Иногда это неприятно, но полезно.',
    fact: 'Измеряемое управляется: трекинг сна и пульса показывает связь между режимом и продуктивностью. Но данные без вывода бесполезны — меняй одно за раз и смотри, что изменилось через неделю.',
    cost: 155_000, levelReq: 10, repReq: 82, effects: { maxEnergy: 10, focusRegen: 0.38, energyRegen: 0.42 }, icon: 'st-watch', maxLevel: 8, costGrowth: 1.95,
  },
];

export const ALL_ITEMS: Item[] = [...SKILLS, ...HARDWARE, ...HOUSING, ...STYLE];
export const ITEMS_BY_ID: Record<string, Item> = Object.fromEntries(ALL_ITEMS.map((i) => [i.id, i]));
export const ITEMS_BY_CATEGORY = { skill: SKILLS, hardware: HARDWARE, housing: HOUSING, style: STYLE } as const;
