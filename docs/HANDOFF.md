# KratkoAI — Handoff Document for Frontend Developer

**Date:** 2026-06-26  
**From:** Backend Developer  
**To:** Frontend Developer  
**Repository:** https://github.com/altercode-dev/kratkoai

---

## 👋 Привет!

Этот документ поможет тебе быстро начать работу над фронтендом KratkoAI. Всё уже настроено — нужно только клонировать репозиторий и работать.

---

## 📖 О проекте

**KratkoAI** — AI-powered Telegram support chatbot с веб-дашбордом.

```
Как это работает:
1. Пользователь пишет в Telegram боту
2. Backend получает сообщение через webhook
3. AI (Workers AI / OpenRouter) генерирует ответ
4. Менеджер видит тикет в дашборде
5. Менеджер может одобрить AI ответ или написать свой
6. Ответ отправляется пользователю в Telegram
```

### Стек технологий

| Layer | Technology |
|-------|------------|
| **Backend** | Cloudflare Workers + Hono |
| **Database** | Cloudflare D1 (SQLite) + KV |
| **Vector DB** | Cloudflare Vectorize (RAG) |
| **AI** | Workers AI + OpenRouter |
| **Auth** | Clerk (JWT) |
| **Frontend** | Next.js 16 + React 19 |
| **UI** | shadcn/ui + Tailwind v4 |
| **State** | Zustand + TanStack Query |
| **i18n** | next-intl (EN/RU/TR) |

---

## 🚀 Быстрый старт

### 1. Клонировать репозиторий

```bash
git clone https://github.com/altercode-dev/kratkoai.git
cd kratkoai
```

### 2. Перейти в папку frontend

```bash
cd my-clerk-app
```

### 3. Установить зависимости

```bash
npm install
```

### 4. Создать .env.local

```env
NEXT_PUBLIC_API_BASE_URL=https://kratkoai-bot-git.vladobot20006.workers.dev
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_YWJvdmUtbWVlcmthdC0yNy5jbGVyay5hY2NvdW50cy5kZXYk
```

### 5. Запустить dev сервер

```bash
npm run dev
```

Открой http://localhost:3000 — готово!

---

## 📁 Структура frontend

```
my-clerk-app/
├── app/                          ← Next.js App Router
│   ├── layout.tsx                ← Root layout (ClerkProvider)
│   ├── page.tsx                  ← Landing page
│   ├── globals.css               ← Tailwind + shadcn
│   ├── (auth)/
│   │   ├── sign-in/              ← Страница входа
│   │   └── sign-up/              ← Страница регистрации
│   └── dashboard/
│       ├── page.tsx              ← Главная страница дашборда
│       ├── layout.tsx            ← Layout с sidebar
│       ├── loading.tsx           ← Loading state
│       ├── analytics/            ← Страница аналитики
│       ├── knowledge/            ← Страница базы знаний
│       └── settings/             ← Настройки (5 подстраниц)
│
├── components/
│   ├── dashboard/
│   │   ├── dashboard-page.tsx    ← Основной дашборд
│   │   ├── chat-list.tsx         ← Список чатов (422 строки)
│   │   ├── conversation-view.tsx ← Просмотр диалога (703 строки)
│   │   ├── kanban-board.tsx      ← Kanban доска
│   │   ├── ai-panel.tsx          ← AI панель
│   │   ├── command-palette.tsx   ← Cmd+K
│   │   ├── nav.tsx               ← Навигация
│   │   └── ...
│   └── ui/
│       ├── button.tsx            ← shadcn button
│       └── toast.tsx             ← Toast notifications
│
├── hooks/                        ← TanStack Query hooks
│   ├── use-chats.ts              ← Чаты (getChats, sendReply, updateStatus)
│   ├── use-stats.ts              ← Статистика
│   ├── use-stream-poll.ts        ← Polling
│   └── ...
│
├── stores/                       ← Zustand stores
│   ├── ui.ts                     ← UI state (persist)
│   └── toast.ts                  ← Toast state
│
├── lib/
│   ├── api.ts                    ← API клиент (75 строк)
│   ├── utils.ts                  ← Утилиты
│   └── markdown.ts               ← Markdown рендер
│
├── types/
│   └── index.ts                  ← TypeScript типы
│
└── messages/                     ← i18n
    ├── en.json                   ← English
    ├── ru.json                   ← Русский
    └── tr.json                   ← Türkçe
```

---

## 🔌 API Endpoints

Backend уже работает. Вот все доступные endpoints:

### Auth

Все `/api/*` endpoints требуют JWT токен в header:
```
Authorization: Bearer <clerk_jwt_token>
```

### Endpoints

| Endpoint | Method | Описание | Request | Response |
|----------|--------|----------|---------|----------|
| `/health` | GET | Health check | — | `{ status: "ok", version: "2.0.0" }` |
| `/api/history` | GET | Список чатов | `?status=new&chatId=123` | `{ chats: Chat[] }` |
| `/api/send` | POST | Отправить ответ | `{ chatId: 123, text: "..." }` | `{ ok: true, chat?: Chat }` |
| `/api/chat/:id/status` | POST | Обновить статус | `{ status: "resolved" }` | `{ ok: true }` |
| `/api/chat/:id/regenerate` | POST | Перегенерация AI | — | `{ ok: true, chat?: Chat }` |
| `/api/stats` | GET | Статистика | — | `Stats` |
| `/api/knowledge` | GET | Получить базу знаний | — | `{ content: "..." }` |
| `/api/knowledge` | POST | Сохранить базу знаний | `{ content: "..." }` | `{ ok: true }` |
| `/api/bot/connect` | POST | Подключить бота | `{ token: "..." }` | `{ ok: true }` |
| `/api/bot/disconnect` | POST | Отключить бота | — | `{ ok: true }` |
| `/api/bot/status` | GET | Статус бота | — | `{ connected: bool, username?: string }` |
| `/api/settings` | GET | Получить настройки | — | `Settings` |
| `/api/settings` | POST | Сохранить настройки | `{ theme: "dark", ... }` | `Settings` |
| `/api/stream/ai` | GET | SSE streaming | — | `text/event-stream` |

### Типы данных

```typescript
// Типы уже определены в my-clerk-app/types/index.ts

type ChatStatus = 'new' | 'processing' | 'resolved' | 'closed' | 'escalated'
type ChatPriority = 'P1' | 'P2' | 'P3'

interface Chat {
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

interface ChatMessage {
  role: 'user' | 'manager' | 'system'
  text: string
  aiSuggestion?: string
  aiConfidence?: number
  timestamp: number
}

interface Stats {
  total: number
  today: number
  byStatus: Partial<Record<ChatStatus, number>>
  byCategory: Record<string, number>
}

interface BotStatus {
  connected: boolean
  username?: string
  connectedAt?: number
}

interface KnowledgeBase {
  content: string
}
```

---

## 🌿 Git Workflow

### Ветки

```
main      ← Production (стабильный, не трогаем)
develop   ← Основная работа (отсюда ветвимся)
```

### Как работать

```bash
# 1. Обновить develop
git checkout develop
git pull origin develop

# 2. Создать свою ветку
git checkout -b frontend/my-feature

# 3. Работать ТОЛЬКО в my-clerk-app/
# ...

# 4. Коммитить
git add -A
git commit -m "feat(frontend): описание что сделано"

# 5. Запушить
git push origin frontend/my-feature

# 6. Создать Pull Request на GitHub
# Base: develop ← Compare: frontend/my-feature

# 7. После merge — удалить ветку
git branch -d frontend/my-feature
```

### Naming convention

```
frontend/fix-mobile-layout
frontend/add-dark-mode
frontend/improve-accessibility
frontend/add-analytics-charts
```

### Правила

- **НЕ** менять файлы в `kratkoai-bot/` — это backend
- **НЕ** делать push в `main` напрямую
- **ВСЕГДА** работать через Pull Request
- **КОММИТИТЬ** часто, маленькими частями

---

## 📋 Твои задачи (Frontend)

### Приоритет 1 (Неделя 1)

| # | Задача | Файлы | Описание |
|---|--------|-------|----------|
| F-1 | Settings persistence | `hooks/`, `lib/api.ts` | Подключить `/api/settings` для сохранения настроек |
| F-2 | Mobile responsive | `globals.css`, `components/` | Добавить media queries для мобильных |
| F-3 | Accessibility | `components/` | ARIA labels, keyboard nav, focus management |
| F-4 | Error boundaries | `app/`, `components/` | Loading states, error UI, retry |
| F-5 | Real-time updates | `hooks/use-stream-poll.ts` | Подключить WebSocket/SSE вместо polling |

### Приоритет 2 (Неделя 2)

| # | Задача | Файлы | Описание |
|---|--------|-------|----------|
| F-6 | Privacy policy page | `app/privacy/page.tsx` | Создать страницу /privacy |
| F-7 | Cookie consent | `components/` | Banner при первом визите |
| F-8 | Performance audit | — | Lighthouse score ≥ 80 |
| F-9 | Cross-browser testing | — | Chrome, Firefox, Safari, Edge |
| F-10 | Final polish | — | Bug fixes, UX improvements |

---

## 🔧 Полезные команды

```bash
# Frontend
cd my-clerk-app
npm run dev          # Запуск dev сервера (localhost:3000)
npm run build        # Проверка сборки
npm run lint         # ESLint проверка

# Backend (для справки, НЕ трогать)
cd kratkoai-bot
npm run dev          # Запуск backend (localhost:8788)
npm test             # Тесты
```

---

## 🌍 Environment Variables

### Frontend (.env.local)

```env
# Backend API URL
NEXT_PUBLIC_API_BASE_URL=https://kratkoai-bot-git.vladobot20006.workers.dev

# Clerk Auth (test key, для production нужен pk_live_)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_YWJvdmUtbWVlcmthdC0yNy5jbGVyay5hY2NvdW50cy5kZXYk
```

### Для production (Vercel / Cloudflare Pages)

```env
NEXT_PUBLIC_API_BASE_URL=https://kratkoai-bot-git.vladobot20006.workers.dev
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
```

---

## 🚨 Важные моменты

### 1. API клиент уже настроен

Файл `lib/api.ts` уже содержит все методы для работы с backend:

```typescript
import { createApi } from '@/lib/api'
import { useAuth } from '@clerk/nextjs'

const { getToken } = useAuth()
const api = createApi(getToken)

// Использование
const chats = await api.getChats()
await api.sendReply(chatId, text)
await api.updateStatus(chatId, 'resolved')
```

### 2. Типы уже определены

Файл `types/index.ts` содержит все нужные типы:

```typescript
import type { Chat, Stats, BotStatus, KnowledgeBase } from '@/types'
```

### 3. Hooks уже созданы

```typescript
import { useChats, useSendReply, useUpdateStatus } from '@/hooks/use-chats'
import { useStats } from '@/hooks/use-stats'
```

### 4. i18n уже настроен

```typescript
import { useTranslations } from 'next-intl'

const t = useTranslations('chat')
return <p>{t('selectChat')}</p>
```

Файлы перевода: `messages/en.json`, `messages/ru.json`, `messages/tr.json`

---

## 📞 Контакты

| Вопрос | Канал |
|--------|-------|
| Backend API вопросы | Telegram: @[backend_dev] |
| Архитектурные вопросы | GitHub Discussions |
| Баги | GitHub Issues |
| Срочные вопросы | Telegram: @[backend_dev] |

---

## ✅ Checklist перед первым PR

- [ ] Клонировал репозиторий
- [ ] Установил зависимости (`npm install`)
- [ ] Создал `.env.local`
- [ ] Запустил dev сервер (`npm run dev`)
- [ ] Увидел дашборд в браузере
- [ ] Создал ветку `frontend/my-first-feature`
- [ ] Сделал первое изменение
- [ ] Запушил и создал PR

---

## 🔗 Полезные ссылки

| Ресурс | URL |
|--------|-----|
| GitHub репозиторий | https://github.com/altercode-dev/kratkoai |
| Backend API | https://kratkoai-bot-git.vladobot20006.workers.dev |
| Clerk Dashboard | https://dashboard.clerk.com |
| Cloudflare Dashboard | https://dash.cloudflare.com |

---

*Удачи! Если что-то не работает — пиши, разберемся вместе.*
