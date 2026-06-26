# KratkoAI — Merge Strategy: Frontend + Backend

**Created:** 2026-06-26  
**Status:** ACTIVE

---

## Проблема

Проект имеет **две ветки** с互补ными изменениями:

| Ветка | Backend | Frontend | Комментарий |
|-------|---------|----------|-------------|
| `main` | ✅ Hono модульный (новый) | ❌ Vanilla HTML (старый) | Backend production-ready |
| `feature/dashboard-frontend` | ❌ Монолитный (старый) | ✅ Next.js 16 (новый) | Frontend production-ready |

**Цель:** Объединить лучшее из обеих веток.

---

## Стратегия мержа

### Шаг 1: Взять Frontend из feature/dashboard-frontend

```bash
# Из main ветки
git checkout origin/feature/dashboard-frontend -- my-clerk-app/
```

Это заберет:
- `my-clerk-app/app/` — Next.js App Router (8 pages)
- `my-clerk-app/components/` — 16 компонентов
- `my-clerk-app/hooks/` — 11 hooks
- `my-clerk-app/stores/` — 2 Zustand stores
- `my-clerk-app/lib/` — API client, utils, markdown
- `my-clerk-app/types/` — TypeScript types
- `my-clerk-app/messages/` — i18n (EN/RU/TR)
- `my-clerk-app/package.json` — зависимости

### Шаг 2: Оставить Backend из main

Backend в `main` уже:
- Рефакторирован на Hono модульную архитектуру
- Имеет D1, Vectorize, Workers AI, Durable Objects
- Имеет rate limiting, guardrails, streaming
- Production-ready

### Шаг 3: Обновить Frontend API Client

Frontend API client (`my-clerk-app/lib/api.ts`) должен работать с Hono backend API:

| Frontend Hook | API Call | Backend Route |
|---------------|----------|---------------|
| `useChats()` | `GET /api/history` | `routes/chats.ts` |
| `useSendReply()` | `POST /api/send` | `routes/chats.ts` |
| `useUpdateStatus()` | `POST /api/chat/:id/status` | `routes/chats.ts` |
| `useStats()` | `GET /api/stats` | `routes/stats.ts` |
| — | `GET /api/knowledge` | `routes/knowledge.ts` |
| — | `POST /api/knowledge` | `routes/knowledge.ts` |
| — | `GET /api/bot/status` | `routes/bot.ts` |
| — | `POST /api/bot/connect` | `routes/bot.ts` |

### Шаг 4: Настроить CORS для Frontend

Обновить `src/app.ts`:

```typescript
const ALLOWED_ORIGINS = [
  "https://kratkoai.com",
  "https://app.kratkoai.com",
  // Next.js frontend URLs
  "https://kratkoai-dashboard.pages.dev",
  "http://localhost:3000",  // Next.js dev
];
```

### Шаг 5: Деплой Frontend

**Вариант A: Cloudflare Pages (рекомендуется)**
```bash
cd my-clerk-app
npm run build
npx wrangler pages deploy .next --project-name kratkoai-dashboard
```

**Вариант B: Vercel (уже настроен)**
- В ветке есть `.github/workflows/vercel-deploy.yml`
- Автоматический деплой при push

---

## Конфликты при мерже

### Конфликт 1: Backend файлы

В `feature/dashboard-frontend` backend в монолитном виде (`src/index.ts` 1000+ строк).
В `main` backend рефакторирован в модули.

**Решение:** Использовать backend из `main`, игнорировать backend из `feature/dashboard-frontend`.

```bash
# Не mergить эти файлы из feature/dashboard-frontend:
# kratkoai-bot/src/index.ts (монолит)
# kratkoai-bot/src/services/* (не существуют в той ветке)
# kratkoai-bot/src/routes/* (не существуют в той ветке)
```

### Конфликт 2: package.json

В `main` — backend dependencies (hono, jose, zod)
В `feature/dashboard-frontend` — frontend dependencies (next, react, clerk)

**Решение:** Разделить на два `package.json`:
- `kratkoai-bot/package.json` — backend
- `my-clerk-app/package.json` — frontend

### Конфликт 3: Конфигурация

В `main` — `wrangler.jsonc` с новыми bindings (Vectorize, DO, Queues)
В `feature/dashboard-frontend` — старый `wrangler.jsonc`

**Решение:** Использовать `wrangler.jsonc` из `main`.

---

## Пошаговый план мержа

### Day 1: Подготовка

```bash
# 1. Создать backup
git branch backup-main-$(date +%Y%m%d)

# 2. Создать ветку для мержа
git checkout -b merge/frontend-backend

# 3. Забрать frontend из feature/dashboard-frontend
git checkout origin/feature/dashboard-frontend -- my-clerk-app/

# 4. Забрать документацию
git checkout origin/feature/dashboard-frontend -- ROADMAP.md
git checkout origin/feature/dashboard-frontend -- docs/

# 5. Проверить что backend остался из main
git status
```

### Day 2: Интеграция

```bash
# 1. Обновить CORS в src/app.ts
# (уже сделано в предыдущих изменениях)

# 2. Проверить API совместимость
cd my-clerk-app
npm install
npm run build

# 3. Тестировать локально
# Terminal 1: Backend
cd kratkoai-bot && npm run dev

# Terminal 2: Frontend
cd my-clerk-app && npm run dev
```

### Day 3: Деплой

```bash
# 1. Деплой backend (из main)
cd kratkoai-bot
npx wrangler deploy

# 2. Деплой frontend
cd my-clerk-app
# Вариант A: Cloudflare Pages
npm run build
npx wrangler pages deploy .next --project-name kratkoai-dashboard

# Вариант B: Vercel
git push origin merge/frontend-backend
# Vercel автоматически задеплоит
```

---

## Проверка совместимости API

### Frontend → Backend API Mapping

| Frontend (lib/api.ts) | Backend Route | Совместимость |
|-----------------------|---------------|---------------|
| `getChats()` | `GET /api/history` | ✅ Совместим |
| `sendReply()` | `POST /api/send` | ✅ Совместим |
| `updateStatus()` | `POST /api/chat/:id/status` | ✅ Совместим |
| `regenerate()` | `POST /api/chat/:id/regenerate` | ✅ Совместим |
| `getStats()` | `GET /api/stats` | ⚠️ Проверить формат |
| `pollStream()` | `GET /api/stream` | ⚠️ Проверить формат |
| `getKnowledge()` | `GET /api/knowledge` | ✅ Совместим |
| `saveKnowledge()` | `POST /api/knowledge` | ✅ Совместим |
| `getBotStatus()` | `GET /api/bot/status` | ✅ Совместим |
| `connectBot()` | `POST /api/bot/connect` | ✅ Совместим |
| `disconnectBot()` | `POST /api/bot/disconnect` | ✅ Совместим |

### Типы данных

Frontend types (`my-clerk-app/types/index.ts`):
```typescript
export interface Chat {
  id: string
  chatId: number
  orgId: string
  senderName: string
  status: ChatStatus
  priority: ChatPriority
  category: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
  slaMinutes: number
}
```

Backend types (`src/types/env.ts`):
```typescript
export interface Chat {
  id: string;
  chatId: number;
  orgId: string;
  senderName: string;
  senderUsername: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  slaMinutes: number;
}
```

**Несовместимость:** Frontend не имеет `senderUsername`. Backend должен включать это поле в ответ.

---

## Environment Variables

### Frontend (.env.local)

```env
NEXT_PUBLIC_API_BASE_URL=https://kratkoai-bot-git.vladobot20006.workers.dev
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
```

### Backend (.dev.vars)

```env
TELEGRAM_TOKEN=...
OPENROUTER_API_KEY=...
CLERK_ISSUER=...
CLERK_JWKS_URL=...
```

---

## Risk Mitigation

| Риск | Вероятность | Митигация |
|------|-------------|-----------|
| API несовместимость | Medium | Проверить все endpoints перед деплоем |
| CORS ошибки | High | Обновить ALLOWED_ORIGINS |
| Clerk key mismatch | Medium | Использовать одинаковые keys |
| Build ошибки | Low | Проверить локально перед push |
| D1 schema mismatch | Low | Использовать migrations из main |

---

## Success Criteria

- [ ] Frontend подключается к backend API
- [ ] Auth flow работает end-to-end
- [ ] Chat list загружается
- [ ] Можно отправить ответ
- [ ] Stats отображаются
- [ ] Knowledge base работает
- [ ] Bot management работает
- [ ] Нет CORS ошибок в консоли

---

*Документ обновляется. Последнее обновление: 2026-06-26.*
