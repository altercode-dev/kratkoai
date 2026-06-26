# Фаза 2 — Миграция на Next.js 15

> **Начинать после завершения Фазы 1 (F1–F6 хотя бы).**  
> Директория: `my-clerk-app/` (уже существует в репо, сейчас пустая после удаления тиммейтом)  
> Деплой: **Vercel** (не Cloudflare Worker)

---

## Стек (финальный, согласован с тиммейтом)

| Компонент | Технология | Версия |
|---|---|---|
| Framework | Next.js | 15.3+ |
| UI | React | 19.0 |
| Styling | Tailwind CSS | v4 (CSS-first) |
| UI Kit | shadcn/ui | latest |
| Server state | TanStack Query | v5 |
| Client state | Zustand | v5 |
| Auth | Clerk | v6 |
| Forms | React Hook Form + Zod | v7 + v4 |
| Tables | TanStack Table | v8 |
| Деплой | Vercel | — |

---

## Цветовая система (из анализа тиммейта)

```css
/* app/globals.css — сохранить дизайн текущего dashboard */
@theme {
  --color-background: #0a0c10;
  --color-surface: #111318;
  --color-surface-2: #181c24;
  --color-border: #1f2533;
  --color-accent: #00e5ff;
  --color-accent-2: #7b5ea7;
  --color-green: #00c48c;
  --color-yellow: #f5c542;
  --color-red: #ff4d6a;
  --color-orange: #ff8c42;
  --color-text: #e8eaf2;
  --color-text-2: #8892a4;
  --color-text-3: #6b7a90;   /* ВАЖНО: не #4a5568 — это fail по WCAG */
}
```

---

## Структура файлов (целевая)

```
my-clerk-app/
├── app/
│   ├── layout.tsx                    ← Root layout + ClerkProvider
│   ├── page.tsx                      ← redirect → /dashboard
│   ├── globals.css                   ← Tailwind v4 @theme
│   ├── (auth)/
│   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   └── sign-up/[[...sign-up]]/page.tsx
│   └── (dashboard)/
│       ├── layout.tsx                ← Auth check + nav
│       ├── page.tsx                  ← Chat queue (главная)
│       ├── analytics/page.tsx
│       ├── knowledge/page.tsx
│       └── settings/
│           ├── page.tsx              ← General settings
│           ├── team/page.tsx
│           ├── integrations/page.tsx
│           └── ai/page.tsx
├── components/
│   ├── ui/                           ← shadcn/ui primitives
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── badge.tsx
│   │   ├── dialog.tsx
│   │   ├── command.tsx               ← Command palette
│   │   ├── skeleton.tsx
│   │   ├── toast.tsx
│   │   └── ...
│   └── dashboard/
│       ├── chat-list.tsx
│       ├── chat-item.tsx
│       ├── conversation-view.tsx
│       ├── ai-panel.tsx
│       ├── stats-sidebar.tsx
│       ├── filter-bar.tsx
│       └── command-palette.tsx       ← Ctrl+K
├── hooks/
│   ├── use-chats.ts                  ← TanStack Query
│   ├── use-stats.ts
│   ├── use-knowledge.ts
│   ├── use-bot.ts
│   └── use-websocket.ts              ← WebSocket (когда backend готов)
├── stores/
│   └── ui.ts                         ← Zustand: filter, selectedChat, theme
├── lib/
│   ├── api.ts                        ← fetch wrapper → Worker API
│   ├── auth.ts                       ← Clerk helpers
│   └── utils.ts                      ← cn(), formatDate(), etc.
├── types/
│   └── index.ts                      ← Chat, Message, Stats типы
├── middleware.ts                      ← Clerk route protection
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

---

## API эндпоинты (backend уже работает)

**Base URL:** `https://kratkoai-bot.vladobot20006.workers.dev`  
**Auth:** `Authorization: Bearer <Clerk JWT>`

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/history` | Список чатов |
| POST | `/api/send` | Отправить ответ `{ chatId, text }` |
| GET | `/api/stream` | Polling: lastUpdate timestamp |
| GET | `/api/stats` | Статистика |
| POST | `/api/chat/:id/status` | Сменить статус `{ status }` |
| POST | `/api/chat/:id/regenerate` | Перегенерировать AI ответ |
| GET/POST | `/api/knowledge` | База знаний |
| POST | `/api/bot/connect` | Подключить бота `{ token }` |
| POST | `/api/bot/disconnect` | Отключить бота |
| GET | `/api/bot/status` | Статус бота |

---

## Модель данных Chat

```typescript
// types/index.ts
export type ChatStatus = 'new' | 'processing' | 'resolved' | 'closed' | 'escalated'
export type ChatPriority = 'P1' | 'P2' | 'P3'

export interface ChatMessage {
  role: 'user' | 'manager' | 'system'
  text: string
  aiSuggestion?: string
  aiConfidence?: number  // 0-100
  timestamp: number
}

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
  slaMinutes: number   // P1=30, P2=120, P3=480
}

export interface Stats {
  total: number
  today: number
  byStatus: Record<ChatStatus, number>
  byCategory: Record<string, number>
}
```

---

## Шаги инициализации

### 1. Создать Next.js проект

```bash
cd C:\Users\User\kratkoai
npx create-next-app@latest my-clerk-app --typescript --tailwind --app --src-dir=false
cd my-clerk-app
```

### 2. Установить зависимости

```bash
npm install @clerk/nextjs @tanstack/react-query @tanstack/react-table zustand
npm install react-hook-form @hookform/resolvers zod
npm install sonner  # toast
```

### 3. Инициализировать shadcn/ui

```bash
npx shadcn@latest init
# Выбрать: dark theme, CSS variables: yes

npx shadcn@latest add button input card badge dialog dropdown-menu
npx shadcn@latest add select tabs toast skeleton command table sheet
npx shadcn@latest add tooltip avatar separator scroll-area
```

### 4. `.env.local`

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_YWJvdmUtbWVlcmthdC0yNy5jbGVyay5hY2NvdW50cy5kZXYk
CLERK_SECRET_KEY=sk_test_dx2E1pipZ6jQPKPZ9ThIyFv9XgfGMsd3NEZyVI1JuJ
NEXT_PUBLIC_API_BASE_URL=https://kratkoai-bot.vladobot20006.workers.dev
```

> **НИКОГДА не коммитить `.env.local`** — он в `.gitignore`

### 5. `package.json` — dev команда

```json
"scripts": {
  "dev": "next dev --webpack",  // --webpack обязателен на Windows
  "build": "next build",
  "start": "next start"
}
```

---

## Ключевые компоненты — код

### middleware.ts (Clerk v6)

```typescript
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)'])

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect()
  }
})

export const config = {
  matcher: ['/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico)).*)', '/(api|trpc)(.*)'],
}
```

### lib/api.ts

```typescript
import { useAuth } from '@clerk/nextjs'

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL!

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const { getToken } = useAuth()  // или передавать token как параметр
  const token = await getToken()
  
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options?.headers,
    },
  })
  
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

export const api = {
  getChats: (filters?: { status?: string }) => 
    request<Chat[]>(`/api/history${filters?.status ? `?status=${filters.status}` : ''}`),
  
  sendReply: (chatId: string, text: string) =>
    request('/api/send', { method: 'POST', body: JSON.stringify({ chatId, text }) }),
  
  updateStatus: (chatId: string, status: string) =>
    request(`/api/chat/${chatId}/status`, { method: 'POST', body: JSON.stringify({ status }) }),
  
  getStats: () => request<Stats>('/api/stats'),
  
  getKnowledge: () => request<{ content: string }>('/api/knowledge'),
  
  uploadKnowledge: (content: string) =>
    request('/api/knowledge', { method: 'POST', body: JSON.stringify({ content }) }),
  
  getBotStatus: () => request<{ connected: boolean; username?: string }>('/api/bot/status'),
  
  connectBot: (token: string) =>
    request('/api/bot/connect', { method: 'POST', body: JSON.stringify({ token }) }),
  
  disconnectBot: () =>
    request('/api/bot/disconnect', { method: 'POST' }),
}
```

### stores/ui.ts (Zustand)

```typescript
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UIState {
  selectedChatId: string | null
  filter: 'all' | 'new' | 'processing' | 'escalated' | 'resolved'
  searchQuery: string
  theme: 'dark' | 'light'
  setSelectedChat: (id: string | null) => void
  setFilter: (f: UIState['filter']) => void
  setSearchQuery: (q: string) => void
  setTheme: (t: UIState['theme']) => void
}

export const useStore = create<UIState>()(
  persist(
    (set) => ({
      selectedChatId: null,
      filter: 'all',
      searchQuery: '',
      theme: 'dark',
      setSelectedChat: (id) => set({ selectedChatId: id }),
      setFilter: (filter) => set({ filter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'kratkoai-ui' }  // persist в localStorage автоматически
  )
)
```

---

## Деплой на Vercel

1. Зайти на vercel.com → New Project → Import from GitHub
2. Выбрать репо `altercode-dev/kratkoai`
3. Root Directory: `my-clerk-app`
4. Framework: Next.js (автоопределится)
5. Environment Variables добавить:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
   - `NEXT_PUBLIC_API_BASE_URL`
6. Deploy

> **Важно:** Vercel деплоит только `my-clerk-app/`. Cloudflare Worker продолжает работать параллельно и обслуживает `kratkoai-bot/public/index.html` до тех пор, пока Next.js версия не готова полностью.

---

## Статус задач Фазы 2

- [ ] Инициализировать Next.js + shadcn/ui
- [ ] Настроить Clerk v6 middleware
- [ ] Создать `lib/api.ts` + `stores/ui.ts` + `types/index.ts`
- [ ] Dashboard layout (3 колонки)
- [ ] ChatList компонент с TanStack Query
- [ ] ConversationView + AI panel
- [ ] Settings page (рабочие, persist через Zustand)
- [ ] Analytics page
- [ ] Knowledge base page
- [ ] Command palette (Ctrl+K)
- [ ] Адаптивность (@media breakpoints)
- [ ] ARIA + keyboard navigation
- [ ] Деплой на Vercel
