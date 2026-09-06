# Релиз «Вайбкодер» v1.1.0 — Android и iOS

Документ описывает, что уже сделано в проекте и что осталось сделать человеку
для публикации в Google Play и App Store.

## Что уже сделано

- ✅ Установлены `@capacitor/core`, плагины `@capacitor/preferences`,
  `@capacitor/haptics`, `@capacitor/status-bar` и `@capacitor-community/admob`
  (реклама), добавлены платформы `android/` и `ios/`.
- ✅ Иконки и сплэши для обеих платформ сгенерированы из `assets/`
  (`npm run brand` пересоздаёт их; исходники — `scripts/generate-brand.mjs`).
- ✅ Feature-графика для Google Play: `assets/store/feature-graphic.png`.
- ✅ Версия 1.1.0: `package.json`, `android/app/build.gradle` (versionCode 1),
  iOS `MARKETING_VERSION`.
- ✅ Ориентация зафиксирована портретной (AndroidManifest + Info.plist).
- ✅ Android: схема подписи из `android/keystore.properties` (файл подставляется
  локально, в git не попадает); без него release собирается неподписанным.
- ✅ npm-скрипты: `npm run sync` (сборка+копирование в платформы),
  `npm run android:release`, `npm run ios:open`, `npm run typecheck`, `npm run brand`.

## Android — как собрать

Разово:
1. Поставить JDK 17+ и Android SDK (platform 35, build-tools 35, platform-tools),
   либо Android Studio — он всё установит сам. Прописать `JAVA_HOME` и
   `ANDROID_HOME` (или создать `android/local.properties` со строкой
   `sdk.dir=...`).

   На этой машине всё уже установлено (портативно, без админ-прав):
   - JDK 21: `D:\kirill\tools\jdk-21.0.12.1+1`
   - Android SDK: `D:\kirill\tools\android-sdk` (platform-tools, platform 35,
     build-tools 35)
   - `android/local.properties` уже указывает на SDK.
   Для сборки из консоли достаточно задать `JAVA_HOME`:
   `set "JAVA_HOME=D:\kirill\tools\jdk-21.0.12.1+1"`.

2. Релизный ключ уже создан: `android/vibecoder-release.jks`, алиас
   `vibecoder`, пароли лежат в `android/keystore.properties` (файл в git не
   попадает). **Сохраните jks и пароли в надёжное место (менеджер паролей +
   резервная копия): потеря ключа означает, что обновление приложения не
   выпустить.** Срок действия — 10 000 дней. Если ключ нужен новый:

   ```bash
   keytool -genkeypair -v -keystore android/vibecoder-release.jks ^
     -alias vibecoder -keyalg RSA -keysize 2048 -validity 10000
   ```

3. `android/keystore.properties` (если пересоздаёте ключ — обновите):

   ```properties
   storeFile=vibecoder-release.jks
   storePassword=ПАРОЛЬ_ХРАНИЛИЩА
   keyAlias=vibecoder
   keyPassword=ПАРОЛЬ_КЛЮЧА
   ```

Каждый релиз:

```bash
npm run android:release
```

Артефакты: `android/app/build/outputs/bundle/release/app-release.aab` (заливается
в Play Console) и `android/app/build/outputs/apk/release/app-release.apk`
(прямая установка / тест на устройстве).

Публикация: Play Console → создать приложение → заполнить карточку
(см. «Тексты для сторов» ниже) → загрузить AAB во внутреннее тестирование →
затем в продакшен. Google Play сам переподпишет app bundle (Play App Signing).

## iOS — как собрать (нужен Mac с Xcode 15+)

Исходники iOS-платформы уже в репозитории (`ios/`), версия и ориентация
проставлены. На Mac:

```bash
npm install
npm run sync            # соберёт dist и скопирует в ios/App/App/public
cd ios && pod install   # подтянет плагины (CocoaPods)
open App.xcworkspace
```

Дальше в Xcode:
1. Target App → Signing & Capabilities → выбрать свою команду (Team).
2. Product → Archive → Distribute App → App Store Connect → Upload.
3. В App Store Connect создать приложение с bundle id `app.vibecoder.idle`,
   заполнить карточку (тексты ниже), приложить скриншоты (6.7" и 5.5" или
   только 6.9"/6.5" — Xcode умеет экспортировать через `xcrun simctl io booted
   screenshot`).

## Что заменить перед релизом (важно!)

0. **Data Safety в Play Console:** игра не собирает персональные данные сама;
   единственный сборщик — рекламный SDK AdMob (идентификатор рекламы).
   В анкете Data Safety укажите: «Данные собираются → ID устройства/рекламы →
   назначение: реклама», остальное — «не собирается». В App Store — то же
   самое в «Конфиденциальность приложения» (ATT-запрос появится автоматически
   при включённой персонализации AdMob).

1. **AdMob** — два места:
   - `android/app/src/main/AndroidManifest.xml`: `meta-data
     com.google.android.gms.ads.APPLICATION_ID` — сейчас стоит тестовый App ID
     Google (`ca-app-pub-3940256099942544~3347511713`). Замените на свой App ID
     из кабинета AdMob (формат `ca-app-pub-XXXXX~YYYYY`, с «~»). Без этого
     элемента приложение падает при запуске.
   - `src/game/platform.ts`, константа `TEST_IDS`: тестовые ID рекламных
     блоков (формат `.../...`, с «/»). Получите реальные блоки (rewarded) и
     подставьте; там же при желании уберите `initializeForTesting: true`.
     Пока стоят тестовые значения, реклама показывается тестовой и дохода
     не приносит, но приложение работает стабильно.
2. **Покупки** — `@revenuecat/purchases-capacitor` не подключён: банк
   корректно показывает «покупки недоступны». Для включения IAP поставьте
   пакет, добавьте плагин (`npx cap sync`), настройте ключ RevenueCat в
   `capacitor.config.ts` и товары в App Store Connect / Play Billing.
3. **Политика конфиденциальности** — обязательна для обоих сторов: заготовка
   в `docs/PRIVACY_POLICY.md`, разместите её по постоянному URL (GitHub Pages
   подойдёт) и укажите ссылку в консолях.
4. **Скриншоты** — сделайте на устройстве/эмуляторе: минимум телефон 6.7"
   для Play и 6.9" для App Store; желательно добавить 7"-планшет и баннер.

## Тексты для сторов

**Название:** Вайбкодер: путь к успеху
**Короткое описание (Play, до 80):** Idle-игра про путь вайбкодера: от чат-жокея
до основателя AI-стартапа. Тапай, учись, зарабатывай токены.
**Полное описание (Play):** см. первый абзац README + список механик (комбо,
отдых, ежедневные награды, пивот-престиж, реальные факты о вайбкодинге).
**Подзаголовок (iOS, до 30):** Idle про путь вайбкодера
**Ключевые слова (iOS, до 100):** idle,кликер,кодинг,программист,стартап,айти,бизнес,симулятор,инкрементал
**Категория:** Игры / Симуляторы (iOS: Games → Simulation; Play: Simulation / Idle)
**Возрастной рейтинг:** 3+ / Everyone.

## Чек-лист перед каждой новой версией

1. Поднять версию: `package.json` → `version`, `android/app/build.gradle` →
   `versionCode +1` и `versionName`, iOS `MARKETING_VERSION` (и
   `CURRENT_PROJECT_VERSION +1`).
2. `npm run typecheck && npm run sync`.
3. Собрать и прогнать на реальном устройстве (тихий запуск, офлайн-доход,
   реклама, покупки — если включены).
