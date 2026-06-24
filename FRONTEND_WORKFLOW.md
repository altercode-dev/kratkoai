# KratkoAI — Frontend Developer Guide

**Для:** Фронтенд-разработчик (Next.js dashboard)  
**Последнее обновление:** 2026-06-23

---

## Содержание

1. [Быстрый старт](#быстрый-старт)
2. [Архитектура проекта](#архитектура-проекта)
3. [Как работаем вместе](#как-работаем-вместе)
4. [Backend API Reference](#backend-api-reference)
5. [Аутентификация (Clerk)](#аутентификация-clerk)
6. [Решение проблем](#решение-проблем)
7. [Деплой](#деплой)
8. [FAQ](#faq)

---

## Быстрый старт

### Клонируй и запусти

```bash
# Клонируй репозиторий
git clone https://github.com/altercode-dev/kratkoai.git
cd kratkoai

# Frontend (Next.js dashboard)
cd my-clerk-app
npm install
npm run dev

# Backend (Cloudflare Worker) — только для справки
cd ../kratkoai-bot
npm install
npm test  # 14 тестов должны пройти
```

### Переменные окружения для Frontend

Создай `.env.local` в `my-clerk-app/`:

```env
# Clerk (получить из https://dashboard.clerk.com)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Backend API URL
NEXT_PUBLIC_API_URL=https://kratkoai-bot.vladobot20006.workers.dev

# WebSocket URL
NEXT_PUBLIC_WS_URL=wss://kratkoai-bot.vladobot20006.workers.dev
```

---

## Архитектура проекта

```
┌─────────────────────────────────────────────────────┐
│                 Твоя зона ответственности            │
│                                                     │
│   my-clerk-app/                                     │
│   ├── app/            ← Next.js App Router          │
│   │   ├── layout.tsx  ← Root layout + ClerkProvider  │
│   │   ├── page.tsx    ← Redirect → /dashboard        │
│   │   ├── (auth)/     ← Sign-in, Sign-up             │
│   │   ├── (dashboard)/ ← Все страницы дашборда       │
│   │   └── api/        ← Server-side routes            │
│   ├── components/     ← UI компоненты                │
│   ├── hooks/          ← TanStack Query hooks         │
│   ├── lib/            ← API client, утилиты          │
│   ├── stores/         ← Zustand (client state)       │
│   └── types/          ← TypeScript типы              │
│                                                     │
├─────────────────────────────────────────────────────┤
│                 Backend (моя зона)                   │
│                                                     │
│   kratkoai-bot/                                     │
│   ├── src/index.ts   ← Entry point                  │
│   ├── src/app.ts     ← Hono router                  │
│   ├── src/routes/    ← API handlers                  │
│   ├── src/services/  ← AI, Telegram, RAG             │
│   ├── src/db/        ← D1 database layer             │
│   └── wrangler.jsonc ← Cloudflare config             │
│                                                     │
│   URL: https://kratkoai-bot.vladobot20006.workers.dev│
│                                                     │
├─────────────────────────────────────────────────────┤
│              Cloudflare (общие ресурсы)              │
│                                                     │
│   ⚠️ ТЕБЕ НУЖНА ПОМОЩЬ АЛЬТЕРАКОД-а для:            │
│   • Деплоя Worker (wrangler deploy)                  │
│   • Настройки D1, Vectorize, Queues                  │
│   • Secrets (CLERK_ISSUER, CLERK_JWKS_URL)           │
│   • Любыx изменений в wrangler.jsonc                 │
│                                                     │
└─────────────────────────────────────────────────────┘
```

### Разделение ответственности

| Что | Кто | Как |
|-----|-----|-----|
| **Frontend код** (React, Next.js, стили) | **Ты** | Коммит в `my-clerk-app/`, деплой на Vercel |
| **Backend код** (Hono, AI, DB) | **Альтеракод** | Коммит в `kratkoai-bot/`, деплой на Cloudflare |
| **Clerk настройка** | **Альтеракод** | Cloudflare Worker secrets |
| **Vercel деплой** | **Ты** | GitHub → Vercel автоматически |
| **Cloudflare деплой** | **Альтеракод** | `wrangler deploy` |
| **Ошибки бэкенда** | **Ты → Альтеракод** | Скриншот + описание |
| **Ошибки фронтенда** | **Ты** | Исправляешь сам |

---

## Как работаем вместе

### Цикл работы

```
1. Ты пишешь/тестируешь frontend
   ↓
2. Видишь ошибку → определяешь это backend или frontend?
   ↓
3a. Frontend ошибка → Исправляешь сам
3b. Backend ошибка → Пишешь мне (Альтеракод) со скриншотом
   ↓
4. Я фикшу backend → деплою → говорю тебе
   ↓
5. Ты обновляешь код → тестуешь
```

### Как отличить backend ошибку от frontend

| Симптом | Скорее всего | Что делать |
|---------|-------------|------------|
| **401 Unauthorized** с `/api/*` | Backend: нет Clerk secrets | Написать мне |
| **CORS ошибка** | Backend: не настроен CORS | Написать мне |
| **500 Internal Server Error** | Backend: баг в Worker | Написать мне со скриншотом |
| **"offline banner"** | Backend: secrets не установлены | Написать мне |
| React hydration error | Frontend | Исправить сам |
| Next.js build error | Frontend | Исправить сам |
| Tailwind не работает | Frontend | Исправить сам |
| Clerk "SDK failed to load" | Frontend: не установлен `@clerk/nextjs` | `npm install @clerk/nextjs` |

### Как писать мне об ошибке

Отправляй **скриншот** + **текст**:

```
Backend bug: /api/chats возвращает 401

Симптомы:
- Открываю дашборд → вижу offline banner
- В консоли: "401 Unauthorized" на /api/history
- Clerk JWT передаётся (вижу в Network tab)

Скриншот: [прикрепить]

Нужно: Установить CLERK_ISSUER и CLERK_JWKS_URL secrets
```

---

## Backend API Reference

### Базовый URL

```
https://kratkoai-bot.vladobot20006.workers.dev
```

### Все эндпоинты

#### Public (без авторизации)
| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/webhook` | Telegram webhook healthcheck |
| `GET` | `/api/webhook` | Telegram webhook healthcheck |
| `POST` | `/webhook?token=XXX` | Telegram update (секретный токен в query) |

#### Protected (требуют Clerk JWT)
| Метод | Путь | Описание | Body |
|-------|------|----------|------|
| `GET` | `/api/history` | Список чатов org | — |
| `GET` | `/api/history?chatId=XXX` | Сообщения конкретного чата | — |
| `POST` | `/api/send` | Отправить ответ менеджера | `{ chatId: string, text: string }` |
| `POST` | `/api/update-status` | Обновить статус чата | `{ chatId: string, status: "new"\|"processing"\|"resolved"\|"closed"\|"escalated" }` |
| `GET` | `/api/stats` | Статистика org | — |
| `GET` | `/api/knowledge` | Получить базу знаний | — |
| `POST` | `/api/knowledge` | Загрузить базу знаний | `{ content: string }` |
| `POST` | `/api/bot/connect` | Подключить Telegram бота | `{ token: string, url?: string }` |
| `POST` | `/api/bot/disconnect` | Отключить бота | — |
| `GET` | `/api/bot/status` | Статус подключения бота | — |
| `GET` | `/api/stream/ai` | SSE streaming AI ответа | query: `message` |

#### Headers для Protected routes

```
Authorization: Bearer <clerk_jwt_token>
Content-Type: application/json
```

### Ответы

#### Успех
```json
{
  "chats": [...],
  "total": 42,
  "today": 5
}
```

#### Ошибка
```json
{
  "error": "Unauthorized"
}
```

### Статусы чатов

| Статус | Описание |
|--------|----------|
| `new` | Новый, ожидает ответа |
| `processing` | В обработке |
| `resolved` | Решён |
| `closed` | Закрыт |
| `escalated` | Эскалирован |

### Приоритеты

| Приоритет | SLA | Описание |
|-----------|-----|----------|
| `P1` | 30 мин | Срочно / критично |
| `P2` | 2 часа | Обычный |
| `P3` | 8 часов | Не срочный |

### Категории

`Return` | `Shipping` | `Setup` | `Repair` | `Billing` | `Other`

---

## Аутентификация (Clerk)

### Как это работает

```
1. Пользователь логинится через Clerk (sign-in widget)
2. Clerk выдаёт JWT токен
3. Frontend передаёт токен в Backend: Authorization: Bearer <token>
4. Backend проверяет токен через Clerk JWKS URL
5. Из токена извлекается userId и orgId
```

### Токены

Получить токены из Clerk Dashboard:
1. Открой https://dashboard.clerk.com
2. Выбери приложение (adequate-pup-2)
3. API Keys → скопируй:
   - `Publishable key` → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `Secret key` → `CLERK_SECRET_KEY`

### Backend Secrets (только альтеракод)

Эти secrets установлены **только в Cloudflare Worker**:

| Secret | Значение | Описание |
|--------|----------|----------|
| `CLERK_ISSUER` | `https://adequate-pup-2.clerk.accounts.dev` | Issuer URL для JWT проверки |
| `CLERK_JWKS_URL` | `https://adequate-pup-2.clerk.accounts.dev/.well-known/jwks.json` | JWKS endpoint для проверки ключей |

**Если видишь 401 Unauthorized** → скорее всего эти secrets не установлены. Напиши мне.

### Organizations

Clerk Organizations = multi-tenancy:
- Каждая org имеет свой набор чатов
- `orgId` из JWT используется для фильтрации данных
- OrganizationSwitcher в UI для переключения org

---

## Решение проблем

### 401 Unauthorized

**Причина:** Backend не может проверить Clerk JWT.

**Решение:**
1. Проверь в Network Tab что `Authorization` header передаётся
2. Проверь что `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` правильный
3. Если всё ок → напиши мне, скорее всего нужно обновить secrets

### CORS ошибка

**Причина:** Backend не разрешает запросы с твоего домена.

**Решение:** Напиши мне. CORS настроен в `app.ts`:
```typescript
app.use('/api/*', cors({ origin: '*' }))
```
В production нужно будет указать конкретный домен Vercel.

### Clerk "SDK failed to load"

**Причина:** `@clerk/nextjs` не установлен или неправильно настроен.

**Решение:**
```bash
npm install @clerk/nextjs
```

Проверь `app/layout.tsx`:
```tsx
import { ClerkProvider } from '@clerk/nextjs'

export default function RootLayout({ children }) {
  return (
    <ClerkProvider>
      {children}
    </ClerkProvider>
  )
}
```

### "offline banner" / "offline" статус

**Причина:** Frontend не может достучаться до Backend.

**Решение:**
1. Проверь `NEXT_PUBLIC_API_URL` в `.env.local`
2. Открой URL в браузере: `https://kratkoai-bot.vladobot20006.workers.dev/webhook`
3. Должен ответить `OK`
4. Если нет → напиши мне

### Next.js build error

**Решение:**
```bash
# Очисти кэш
rm -rf .next node_modules
npm install
npm run build
```

---

## Деплой

### Frontend (Cloudflare Pages)

**Твой деплой** — через Cloudflare Pages API. Тебе нужен API токен.

#### Получение токена (один раз)

1. Попроси меня (Альтеракод) создать токен **или** создай сам:
   - Попроси Альтеракода добавить тебя как **Member** в Cloudflare аккаунт
   - Или попроси создать токен с правами `Cloudflare Pages: Edit`
2. Получи от меня:
   - **Account ID:** `5c3fe1901d4e99fe360a1130624c6ae1`
   - **API Token:** `cfut_...`

#### Настройка (один раз)

```bash
# Установи переменные окружения
export CLOUDFLARE_API_TOKEN="cfut_..."
export CLOUDFLARE_ACCOUNT_ID="5c3fe1901d4e99fe360a1130624c6ae1"

# Создай Pages проект (один раз)
cd my-clerk-app
npx wrangler pages project create kratkoai-dashboard
```

#### Деплой

```bash
# Сбилдь проект
npm run build

# Деплой на Cloudflare Pages
npx wrangler pages deploy .next --project-name=kratkoai-dashboard
```

#### Автодеплой через GitHub (рекомендуется)

Можно настроить автоматический деплой:
1. В Cloudflare Dashboard → Pages → `kratkoai-dashboard`
2. Settings → Builds & deployments
3. Connect to Git → GitHub → выбери `altercode-dev/kratkoai`
4. Настрой:
   - **Framework:** Next.js
   - **Build command:** `cd my-clerk-app && npm install && npm run build`
   - **Build output:** `my-clerk-app/.next`
   - **Root directory:** `my-clerk-app`

После этого каждый push в `main` → автоматический деплой.

### Backend (Cloudflare Workers)

**Только альтеракод** может деплоить:

```bash
cd kratkoai-bot
npx wrangler deploy
```

**НЕ ПЫТАЙСЯ** запустить `wrangler deploy` — у тебя нет доступа к Cloudflare аккаунту.

### Если нужен деплой бэкенда

Напиши мне:
```
Нужен деплой бэкенда: [описание изменений]
```

Я:
1. Проверю изменения
2. Запущу `npm test` (14 тестов)
3. Запущу `npx wrangler deploy`
4. Скажу тебе когда готово

---

## FAQ

### Где брать информацию об API?

1. Читай `kratkoai-bot/src/routes/*.ts` — там все эндпоинты
2. Смотри `kratkoai-bot/src/schemas/api.ts` — Zod schemas
3. Открывай Network Tab в браузере при тестировании

### Как тестировать без бэкенда?

Мокай API ответы:
```typescript
// lib/api.ts
export const api = {
  async getChats() {
    // Временный мок
    return [
      { id: '1', senderName: 'Test', status: 'new', priority: 'P2' }
    ]
  }
}
```

### Как добавить новый API endpoint?

1. Опиши что нужно в чате со мной
2. Я создам endpoint в `kratkoai-bot/src/routes/`
3. Обновлю `PROJECT_STATUS.md`
4. Скажу тебе URL и формат запроса
5. Ты подключаешь к UI

### Могу ли я менять файлы в kratkoai-bot/?

**Можешь** читать для понимания API.  
**НЕ МЕНЯЙ** без согласования — это может сломать backend.

### Как посмотреть ошибки Worker?

Попроси меня — я могу посмотреть через:
```bash
npx wrangler tail  # Live logs
```

### Где посмотреть что нового?

Открой `PROJECT_STATUS.md` — там вся актуальная информация о проекте.

---

## Контакты

**Альтеракод** (Backend):  
- GitHub: [@altercode-dev](https://github.com/altercode-dev)
- Репо: https://github.com/altercode-dev/kratkoai

**Как связаться:**
1. GitHub Issues: заведи issue в репозитории
2. GitHub Discussions
3. Прямое сообщение

---

*Этот документ обновляется после каждого значимого изменения в Backend API.*
