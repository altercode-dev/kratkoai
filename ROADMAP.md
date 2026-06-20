# KratkoAI — Frontend Roadmap

> **Для новой сессии:** прочитай этот файл + `docs/PHASE1_FIXES.md` + `docs/PHASE2_NEXTJS.md`  
> Рабочий файл сейчас: `kratkoai-bot/public/index.html` (2913 строк, vanilla HTML/JS)

---

## Текущее состояние проекта

| Компонент | Путь | Статус |
|---|---|---|
| Статический фронтенд | `kratkoai-bot/public/index.html` + `api.js` | ✅ Задеплоен на Cloudflare Worker |
| Конфиг | `kratkoai-bot/public/config.js` | ✅ Clerk key вынесен сюда |
| Бэкенд | `kratkoai-bot/src/index.ts` | ✅ Работает (altercode-dev) |
| Next.js (будущее) | `my-clerk-app/` | 🔄 Планируется, пока пустой |

**Worker URL:** `kratkoai-bot.vladobot20006.workers.dev`  
**Репо:** `https://github.com/altercode-dev/kratkoai`  
**Ветка:** `feature/dashboard-frontend` → PR создаётся в main

---

## Что уже сделано

- [x] Статический фронтенд скопирован в `kratkoai-bot/public/`
- [x] `wrangler.jsonc` настроен: assets binding включён
- [x] Hardcoded Worker URL → `window.location.origin`
- [x] Hardcoded Clerk key → `config.js` (`window.KRATKOAI_CONFIG`)
- [x] Дублирующая папка `frontend/` удалена
- [x] PR #2 смерджен в main
- [x] PR #3 открыт (последние фиксы)

---

## Фаза 1 — Критические фиксы в `index.html` (сейчас, 1-2 недели)

Детали: [`docs/PHASE1_FIXES.md`](docs/PHASE1_FIXES.md)

### P0 — Критично (делать первыми)

| # | Задача | Статус | Сложность |
|---|---|---|---|
| F3 | Исправить контраст `--text3` | ⬜ TODO | 5 мин |
| F2 | Убрать мёртвые UI элементы | ⬜ TODO | 10 мин |
| F5 | Auto-scroll к последнему сообщению | ⬜ TODO | 10 мин |
| F4 | Confirmation перед отправкой | ⬜ TODO | 20 мин |
| F6 | Toast: очередь + иконки + close | ⬜ TODO | 30 мин |
| F1 | Настройки: localStorage + backend sync | ⬜ TODO | 2-3 ч |

### P1 — Важно, следующий шаг

| # | Задача | Статус | Сложность |
|---|---|---|---|
| F7 | Skeleton loading (shimmer) | ⬜ TODO | 1-2 ч |
| F8 | Loading spinner при отправке | ⬜ TODO | 30 мин |
| F9 | Стандартизировать кнопки (5→3 стиля) | ⬜ TODO | 1 ч |
| F10 | ARIA + keyboard navigation | ⬜ TODO | 2-3 ч |
| F11 | Адаптивность (@media breakpoints) | ⬜ TODO | 3-4 ч |

---

## Фаза 2 — Миграция на Next.js 15 (2-6 недель после Фазы 1)

Детали: [`docs/PHASE2_NEXTJS.md`](docs/PHASE2_NEXTJS.md)

**Стек:** Next.js 15 + React 19 + Tailwind v4 + shadcn/ui + TanStack Query + Zustand + Clerk v6  
**Деплой:** Vercel (не Cloudflare Worker)  
**Директория:** `my-clerk-app/`

| Задача | Статус | Оценка |
|---|---|---|
| Инициализация проекта + shadcn/ui | ⬜ TODO | 1 день |
| Layout + auth (Clerk v6) | ⬜ TODO | 1-2 дня |
| Chat list + TanStack Query | ⬜ TODO | 2-3 дня |
| Conversation view + AI panel | ⬜ TODO | 2-3 дня |
| Settings (рабочие, с Zustand) | ⬜ TODO | 2-3 дня |
| Analytics page | ⬜ TODO | 1-2 дня |
| Knowledge base page | ⬜ TODO | 1 день |
| Command palette (Ctrl+K) | ⬜ TODO | 1 день |
| Адаптивность + ARIA | ⬜ TODO | 2-3 дня |
| Деплой на Vercel | ⬜ TODO | 1 день |

---

## Фаза 3+ — Масштабирование (месяц 2-3, ждём backend)

Зависит от backend dev (altercode-dev):
- WebSocket через Durable Objects → заменить polling
- RAG pipeline (Vectorize + Workers AI)
- Multi-model AI с fallback chain
- CSAT collection, SLA tracking

Frontend задачи в Фазе 3:
- Real-time presence (кто смотрит тикет)
- Canned responses (шаблоны)
- Internal notes
- Tags / labeling
- Kanban view
- Dark/Light toggle
- i18n (RU, EN, TR)

---

## Правила работы

- **Никогда не коммитить** `my-clerk-app/.env.local` (содержит Clerk secret key)
- **Никогда не коммитить** напрямую в `main` — только через PR
- **Всегда** `git add <конкретные файлы>` — не `git add .`
- **gh CLI:** `"C:\Program Files\GitHub CLI\gh.exe"` (через PowerShell)
- **VPN (Hide.ME)** блокирует GitHub — при таймауте пробовать несколько раз
- **Next.js dev:** `next dev --webpack` (Turbopack не работает на Windows)
