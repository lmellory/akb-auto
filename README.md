# AKB-AVTO — Магазин аккумуляторов, техжидкостей и запчастей

Веб-приложение (PWA + SPA) для подбора и заказа аккумуляторов, моторных масел, антифризов и запчастей для автосервиса и магазина **AKB-AVTO** (г. Тирасполь, ул. Котовского, 65).

## Стек

- **Frontend:** React, TypeScript (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`), Vite, Tailwind CSS
- **Backend / Serverless API:** Vercel Functions (`api/`) + модульная серверная логика (`server/*.mjs`)
- **Хранилище и сессии:** Google OAuth 2.0, подписанные сессии с отзывом (`jti`), Upstash / Vercel KV Redis
- **Интеграции:** TecDoc V2 API (прокси с серверным rate-limit через Redis), PWA Service Worker

## Архитектура проекта

```text
.
├── api/                         # Тонкие Vercel Serverless entrypoint'ы
│   ├── auth/google.js           # OAuth авторизация, сессия и logout
│   ├── orders.js                # Серверный приём заявок и уведомления по ролям/сменам
│   ├── profile.js               # Синхронизация профиля пользователя
│   ├── tecdoc.js                # Прокси запросов к TecDoc API
│   └── telegram/webhook.js      # Webhook Telegram-бота (касты, смены, /start баннер)
│
├── server/                      # Серверная бизнес-логика и безопасность
│   ├── auth.mjs                 # OAuth 2.0, cookie/JWT, Redis-отзыв jti и rate-limit
│   ├── orders.mjs               # Валидация заявок, сохранение в Redis, рассылка по смене
│   ├── profile.mjs              # Версионирование (CAS), `502` при сбое и хранение профиля
│   ├── security.mjs             # Заголовки безопасности, origin-проверки, CSP helpers
│   ├── tecdoc.mjs               # Клиент TecDoc V2 и Redis-лимитер запросов
│   ├── telegram.mjs             # Обработчик команд/кнопок Telegram-бота
│   └── telegramRoles.mjs        # Касты (Создатель, Главный, Админ, Продавец), смены, инвайты
│
├── src/                         # Клиентское приложение
│   ├── App.tsx                  # Корневой роутинг и композиция представлений
│   ├── main.tsx                 # Точка входа React и регистрация SW
│   ├── index.css                # Базовые стили и дизайн-токены
│   ├── hooks/
│   │   ├── useAuthSession.ts    # Состояние авторизации Google, URL cleanup, logout
│   │   └── useProfileStore.ts   # Корзина, гараж, заказы, конфликты версий и Redis-синк
│   ├── utils/
│   │   ├── routing.ts           # Hash/path парсинг маршрутов и фильтров каталога
│   │   ├── profileSync.ts       # 3-way merge профилей и отслеживание удалений
│   │   ├── catalogFilter.ts     # Фильтрация, сортировка и подбор по параметрам
│   │   ├── productParser.ts     # Парсинг характеристик и брендов товаров
│   │   ├── tecdoc.ts            # Клиентские запросы и маппинг моделей TecDoc
│   │   ├── assetUrl.ts          # Базовые URL ассетов (Vercel / GitHub Pages)
│   │   └── *.test.ts            # Unit-тесты утилит (catalog, routing, profileSync, tecdoc)
│   ├── components/              # UI-компоненты страниц и модальных окон
│   ├── constants/
│   │   └── assets.ts            # Маппинг локальных изображений магазина и категорий
│   └── types/
│       └── akb.ts               # Общие TypeScript-типы каталога, профиля и маршрутов
│
├── tests/                       # Интеграционные и контрактовые тесты
│   ├── domain.test.cjs          # Проверка домена и метаданных
│   ├── orders.test.mjs          # Проверка приёма заявок, маршрутизации и rate-limit
│   ├── profile.test.mjs         # Проверка версий (409), сбоев Redis (502) и валидации
│   ├── pwa.test.cjs             # Проверка PWA-манифеста, SW и legacy-ассетов
│   ├── security.test.mjs        # Проверка auth, origin, CSRF, rate-limit и CSP
│   ├── tecdoc.test.mjs          # Серверный тест TecDoc-прокси
│   ├── telegram.test.mjs        # Проверка ролей, смен, инвайтов и Telegram webhook
│   ├── vehicles.test.cjs        # Проверка базы автомобилей
│   └── test_product_photos.py   # Тесты скрипта импорта фото
│
├── tools/                       # Утилиты сборки и обработки данных
│   ├── build-pwa.mjs            # Генерация sw.js и очистка legacy-заглушек на root-сборке
│   ├── dev-tecdoc.mjs           # Локальный dev-прокси для TecDoc
│   └── *.py                     # Скрипты импорта автомобилей, фото и верификации данных
│
├── public/                      # Статика, иконки, manifest.json и legacy-ассеты
└── vercel.json                  # Маршрутизация SPA/API и security headers для Vercel
```

## Переменные окружения

Для локальной API-разработки и деплоя на Vercel:

- `TECDOC_API_KEY` — ключ API TecDoc V2 (хранится только на сервере)
- `GOOGLE_CLIENT_ID` — OAuth Client ID приложения Google
- `GOOGLE_CLIENT_SECRET` — OAuth Client Secret приложения Google
- `AUTH_SESSION_SECRET` — секрет подписи сессионных токенов
- `KV_REST_API_URL` / `UPSTASH_REDIS_REST_URL` — URL Redis для сессий, профилей, заказов и rate-limit
- `KV_REST_API_TOKEN` / `UPSTASH_REDIS_REST_TOKEN` — токен доступа к Redis
- `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` / `TELEGRAM_OWNER_ID` — бот, создатель и рассылка заявок
- `TELEGRAM_WEBHOOK_SECRET` / `TELEGRAM_BOT_USERNAME` — подпись webhook бота в Telegram
- `ORDER_WEBHOOK_URL` / `ORDER_WEBHOOK_SECRET` — опциональный HTTPS-webhook при поступлении заявки
- `AKB_BASE_PATH` — опциональный base path для сборки на GitHub Pages (`/akb-auto/`)

## Команды

```bash
pnpm install --frozen-lockfile
npm run typecheck   # Проверка TypeScript в строгом режиме (tsc --noEmit)
npm test            # Unit-тесты и тесты безопасности / PWA / профиля / TecDoc
npm run build       # Production-сборка Vite + генерация Service Worker (tools/build-pwa.mjs)
```

## Надёжность заявок

- Сервер подтверждает заявку только после записи в Redis. Настройки Telegram/Webhook без Redis недостаточны для приёма заказов.
- Клиент отправляет `Idempotency-Key` (UUID), сохраняет его для повторов после сетевого сбоя. Повтор с тем же содержимым возвращает прежнюю заявку; другое содержимое с тем же ключом — `409`.
- Создание заказа, индекс последних заказов и ключ повтора записываются одним Lua-скриптом. Заказы и ключи повторов хранятся 90 дней; индекс содержит не более 200 записей.
- Назначение сотрудника атомарно. Список в Telegram читает актуальные записи заказов, поддерживая и прежние JSON-записи индекса.
- Повтор запроса не рассылает уведомления заново. Доставка в канал означает доставку сообщения, а не подтверждение заказа сотрудником. Автоматические повторы уведомлений и синхронизация склада не входят в эту реализацию.

## Проверка сессий и лимит TecDoc

- При недоступности Redis проверка действующей сессии и выход отвечают `503`; успешный выход требует подтверждённого отзыва токена. Клиент сохраняет состояние и предлагает повторить выход. Старые сессии без идентификатора отзыва требуют повторного входа.
- Приглашения Telegram погашаются атомарным `GETDEL` и не могут выдать две роли при одновременном использовании.
- По умолчанию допускается не более 1000 реальных обращений к поставщику TecDoc в сутки UTC и 20000 за календарный месяц UTC. Настройки: `TECDOC_DAILY_LIMIT`, `TECDOC_MONTHLY_LIMIT`. Резервирование происходит атомарно в Redis перед обращением к поставщику; кеш и объединённые одинаковые запросы не расходуют дополнительный бюджет. Ошибки поставщика учитываются консервативно; счётчик является защитой приложения, а не точной копией биллинга провайдера. При недоступности счётчика новые обращения запрещены (`503`), при исчерпании бюджета — `429`; каталог магазина остаётся доступен.
