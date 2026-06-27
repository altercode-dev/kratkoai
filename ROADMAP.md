# KratkoAI — Frontend Roadmap

> **Для новой сессии:** прочитай этот файл + `docs/PHASE1_FIXES.md` + `docs/PHASE2_NEXTJS.md`  
> **Активная директория:** `my-clerk-app/` (Next.js 16 дашборд)

---

## Текущее состояние проекта

| Компонент | Путь | Статус |
|---|---|---|
| Статический фронтенд | `kratkoai-bot/public/index.html` | ✅ Задеплоен на Cloudflare Worker |
| Бэкенд | `kratkoai-bot/src/index.ts` | ✅ Работает (altercode-dev) |
| Next.js дашборд | `my-clerk-app/` | ✅ Задеплоен на Vercel |

**Worker URL:** `kratkoai-bot.vladobot20006.workers.dev`  
**Vercel URL:** `https://my-clerk-app-one.vercel.app`  
**Репо:** `https://github.com/altercode-dev/kratkoai`  
**Ветка:** `feature/dashboard-frontend` → PR в main  
**Vercel проект:** `sherkimsans-projects/my-clerk-app`

---

## Что уже сделано

### Фаза 1 — Фиксы `kratkoai-bot/public/index.html` ✅ ПОЛНОСТЬЮ ГОТОВО

- [x] F1 — Настройки: localStorage persistence (`Settings` object)
- [x] F2 — Убраны мёртвые UI элементы
- [x] F3 — Исправлен контраст `--text3`
- [x] F4 — Confirmation перед отправкой
- [x] F5 — Auto-scroll к последнему сообщению
- [x] F6 — Toast: очередь + иконки + close
- [x] F7 — Skeleton loading (shimmer)
- [x] F8 — Loading spinner при отправке
- [x] F9 — Стандартизированы кнопки (btn-danger и др.)
- [x] F10 — ARIA + keyboard navigation
- [x] F11 — Адаптивность (@media breakpoints, mobile back btn)

### Фаза 2 — Next.js 16 дашборд (`my-clerk-app/`) ✅ ФРОНТЕНД ЗАВЕРШЁН

- [x] Инициализация: Next.js 16.2.9 + React 19 + Tailwind v4 + shadcn/ui
- [x] `proxy.ts` (Next.js 16 замена middleware) + Clerk v7 auth
- [x] KratkoAI тема в `globals.css` (цвета из index.html)
- [x] `types/index.ts`, `lib/api.ts`, `lib/utils.ts`, `stores/ui.ts`
- [x] TanStack Query v5 хуки: `use-chats.ts`, `use-stats.ts`
- [x] Zustand v5 UI store с persistence
- [x] Компоненты: `Nav`, `ChatList`, `ChatItem`, `ConversationView`, `StatsSidebar`
- [x] Страницы: `/dashboard`, `/dashboard/analytics`, `/dashboard/knowledge`
- [x] Settings с sidebar layout: General, AI, Integrations, Team
- [x] Auth страницы: `/sign-in`, `/sign-up` (Clerk hosted UI)
- [x] Деплой на Vercel (`https://my-clerk-app-one.vercel.app`)
- [x] Env vars на Vercel: все 5 переменных (новые Clerk ключи)
- [x] AIPanel компонент (AI suggestion drawer)
- [x] Real-time polling — `useStreamPoll` хук, `/api/stream` каждые 5с
- [x] Command palette (Ctrl+K) — 11 команд: Navigate / Filter / View
- [x] Unread badge — цианная точка на Dashboard таб при новых чатах
- [x] Keyboard shortcuts — `R` фокус на reply, `Escape` назад/закрыть AI
- [x] Integrations — реальные API вызовы `connectBot` / `getBotStatus` / `disconnectBot`
- [x] General settings — `autoRefresh` и `compactCards` работают (Zustand persist)
- [x] Compact card mode — плотный список чатов без превью сообщений
- [x] Team page — карточка текущего Clerk пользователя + форма инвайта
- [x] Nicer empty state в ConversationView с подсказкой ⌘K
- [x] `QueryProvider` перенесён в layout — все роуты `/dashboard/*` работают
- [x] Bugfix: Analytics, Knowledge, Integrations, AI Settings больше не крашатся

---

## Фаза 2 — Что ещё осталось

| Задача | Статус | Приоритет |
|---|---|---|
| Весь независимый фронтенд | ✅ DONE | — |
| Подключить backend к новому Clerk instance | ⬜ TODO | **P0 — altercode-dev** |
| ~~Удалить и заменить Vercel token (был показан в чате)~~ | ✅ DONE | — |
| ~~Настроить Vercel GitHub integration (авто-деплой)~~ | ✅ DONE | — |

---

## Важные технические детали

### Next.js 16 отличия от 15
- `middleware.ts` → `proxy.ts` (файл и функция переименованы)
- `export function proxy()` вместо `export function middleware()`
- `--no-turbopack` не существует → используй `--webpack`
- Turbopack включается явно через `--turbopack`

### Clerk v7 отличия
- `afterSignOutUrl` → на `ClerkProvider`, не на `UserButton`
- `clerkMiddleware` всё ещё из `@clerk/nextjs/server` (не изменился)
- Clerk ключи принадлежат аккаунту `sherkim16@gmail.com`

### Деплой воркфлоу

**Cloudflare Worker (бэкенд) — altercode-dev:**
- GitHub интеграция настроена: пуш в репо → Cloudflare авто-деплоит Worker
- Ничего вручную делать не нужно

**Vercel (фронтенд) — sherkim16:**
- GitHub Actions workflow (`.github/workflows/vercel-deploy.yml`) авто-деплоит при пуше в `feature/dashboard-frontend` или `main` (только если изменились файлы в `my-clerk-app/`)
- Ручной деплой при необходимости: `vercel --prod --token <token> --yes` из `my-clerk-app/`
- Env vars менять только через REST API (не через CLI stdin — ломает значения)

### Важные proxy.ts matcher
Нужно добавить `'/__clerk/:path*'` в matcher:
```ts
export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/:path*',   // ← нужно добавить
  ],
}
```

---

## Правила работы

- **Никогда не коммитить** `my-clerk-app/.env.local` (содержит Clerk secret key)
- **Никогда не коммитить** напрямую в `main` — только через PR
- **Всегда** `git add <конкретные файлы>` — не `git add .`
- **gh CLI:** `"C:\Program Files\GitHub CLI\gh.exe"` (через PowerShell)
- **VPN (Hide.ME)** блокирует GitHub — при таймауте пробовать несколько раз
- **Next.js dev:** `next dev --webpack` (нет `--no-turbopack` в Next.js 16)
- **Vercel token** был показан в чате — нужно удалить и создать новый после завершения

---

## Фаза 3+ — Масштабирование (месяц 2-3, ждём backend)

Зависит от altercode-dev:
- WebSocket через Durable Objects → заменить polling
- RAG pipeline (Vectorize + Workers AI)
- Multi-model AI с fallback chain
- CSAT collection, SLA tracking

Frontend задачи Фазы 3:
- Real-time presence (кто смотрит тикет)
- Canned responses (шаблоны)
- Internal notes, Tags / labeling
- Kanban view
- ~~Dark/Light toggle~~ ✅ DONE — `next-themes`, toggle в nav, все компоненты обновлены
- i18n (RU, EN, TR)
