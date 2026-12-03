# AKB — сайт магазина

React + TypeScript + Vite. Актуальный интерфейс находится в `src/`, каталог и фотографии — в `public/akb/`, двигатели — в `public/assets/vehicles/`.

## Запуск

Node.js 22.12 или новее: `corepack pnpm install --frozen-lockfile`, затем `pnpm dev`. Проверки: `pnpm typecheck`, `pnpm test`, `pnpm build`. Просмотр сборки: `pnpm preview`. Vercel использует `vercel.json`.

## Что работает

Каталог 573 позиций, 300 проверенных фото, фильтры в URL, карточки, локальный список деталей с восстановлением, гараж и выбор двигателя. PWA устанавливается через браузер; сборка автоматически создаёт service worker для React, каталога и локальных шрифтов. Изображения и модификации кэшируются после просмотра.

## Подключения

Список деталей — локальный черновик: сайт его не отправляет, оплату не принимает и товар не резервирует. Кнопка подготовки черновика не создаёт заказ и не очищает список. Для заказа позвоните в магазин.

Вход по Google/WebSMS, сервер заказов и синхронизация учёта не подключены. Для них нужны данные поставщиков сервисов и учётной системы магазина. Выбор автомобиля не подтверждает применимость деталей: необходим лицензированный каталог совместимости.

Старая версия HTML/JS сохранена в public для истории и входных страниц. Её Python-сборщик не используется для React-релиза. Источники фото и реестр утверждения — в content/.

GitHub Pages: AKB_BASE_PATH=/akb-auto/ (workflow). Vercel: AKB_BASE_PATH=/ (default). Catalog, media, vehicle variants and PWA share the same deployment base.

## TecDoc API V2
The online catalog at /#/tecdoc uses GET /api/tecdoc. Set TECDOC_API_KEY as a sensitive production environment variable in Vercel (no VITE_ prefix). The provider must allow the Vercel server egress IPs or dynamic IP mode. The current provider trial expires 2026-12-10; renew access before then. API credentials are never bundled into the frontend or returned by the proxy.

Local API: set TECDOC_API_KEY in the shell and run npm run dev:api, then npm run dev. On this workstation the local helper can also read ../../tmp/tecdoc-key.txt; that file must stay outside the repository. Vite dev and preview proxy /api/tecdoc to loopback port 8770. The helper binds only 127.0.0.1. GitHub Pages cannot run server functions and offers a link to the Vercel online catalog.

Features: PC/CV/motorcycle vehicle selection, year/model/engine, category hierarchy, paginated parts, two-stage article/brand search, real provider photos, criteria, OEM, applicability and analogs. Missing provider photos are labelled honestly. Store stock/prices and purchase orders are separate; catalog data does not reserve inventory or confirm fitment without VIN/production-date checks.

Public catalog responses are cached for 10 minutes in bounded process memory and CDN. Rate limiting is per warm function instance (not a distributed quota guarantee); provider account limits remain authoritative. Upstream calls time out after 15 seconds. API routes are excluded from PWA caching and the SPA rewrite.
