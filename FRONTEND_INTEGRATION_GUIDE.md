# Frontend Integration Guide — KratkoAI

## Обзор

- **Backend** (`kratkoai-bot/`) — Cloudflare Worker, Telegram webhook, AI-ответы
- **Frontend** (`my-clerk-app/`) — Next.js 16, React 19, Tailwind CSS

Каждый работает в своей директории. Деплой **только через Cloudflare API**.

---

## 1. Первичная настройка

### Получи код

Код передаётся напрямую от Альтеракода (без GitHub).

### Установка зависимостей frontend

```bash
cd my-clerk-app
npm install
```

### Запуск локально

```bash
npm run dev
```

Frontend будет на http://localhost:3000

---

## 2. Структура проекта

```
kratkoai/                          ← корень проекта
├── kratkoai-bot/                  ← BACKEND (не трогать)
│   ├── src/index.ts               ← вся логика бэкенда
│   ├── wrangler.jsonc             ← конфиг Cloudflare Worker
│   └── package.json
│
├── my-clerk-app/                  ← FRONTEND (ваша директория)
│   ├── app/                       ← Next.js App Router
│   │   ├── layout.tsx             ← корневой layout
│   │   ├── page.tsx               ← главная страница
│   │   ├── (auth)/                ← sign-in, sign-up
│   │   ├── (dashboard)/           ← дашборд
│   │   └── api/                   ← API routes
│   ├── components/                ← UI компоненты
│   ├── lib/                       ← API client, утилиты
│   ├── stores/                    ← Zustand
│   └── package.json
│
└── FRONTEND_INTEGRATION_GUIDE.md  ← этот файл
```

---

## 3. Деплой

### Frontend (Cloudflare Pages)

```bash
# Один раз настроить
export CLOUDFLARE_API_TOKEN="cfut_..."
export CLOUDFLARE_ACCOUNT_ID="5c3fe1901d4e99fe360a1130624c6ae1"

# Каждый деплой
cd my-clerk-app
npm run build
npx wrangler pages deploy .next --project-name=kratkoai
```

### Backend (Cloudflare Workers)

**Только Альтеракод** может деплоить backend:

```bash
cd kratkoai-bot
npx wrangler deploy
```

---

## 4. Backend API Reference

### Base URL

```
https://kratkoai-bot-git.vladobot20006.workers.dev
```

### Endpoints

#### Public (без авторизации)
| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/webhook` | Telegram webhook healthcheck |
| `POST` | `/webhook?token=XXX` | Telegram update |

#### Protected (требуют Clerk JWT)
| Метод | Путь | Описание | Body |
|-------|------|----------|------|
| `GET` | `/api/history` | Список чатов | — |
| `GET` | `/api/history?chatId=XXX` | Сообщения чата | — |
| `POST` | `/api/send` | Отправить ответ | `{ chatId, text }` |
| `POST` | `/api/update-status` | Обновить статус | `{ chatId, status }` |
| `GET` | `/api/stats` | Статистика | — |
| `GET` | `/api/knowledge` | База знаний | — |
| `POST` | `/api/knowledge` | Загрузить базу знаний | `{ content }` |
| `POST` | `/api/bot/connect` | Подключить бота | `{ token }` |
| `POST` | `/api/bot/disconnect` | Отключить бота | — |
| `GET` | `/api/bot/status` | Статус бота | — |

### Headers

```
Authorization: Bearer <clerk_jwt_token>
Content-Type: application/json
```

---

## 5. Аутентификация (Clerk)

### Переменные окружения

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

### Получение JWT токена

```typescript
import { useAuth } from '@clerk/nextjs'

const { getToken } = useAuth()
const token = await getToken()
```

### Использование в запросах

```typescript
const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/history`, {
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
})
```

---

## 6. API Client

Создай `lib/api.ts`:

```typescript
const API_URL = process.env.NEXT_PUBLIC_API_URL

export async function fetchApi(path: string, options: RequestInit = {}) {
  const token = await getToken()
  
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  
  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`)
  }
  
  return response.json()
}

// Примеры использования
export const api = {
  getChats: () => fetchApi('/api/history'),
  getMessages: (chatId: string) => fetchApi(`/api/history?chatId=${chatId}`),
  sendMessage: (chatId: string, text: string) => 
    fetchApi('/api/send', { method: 'POST', body: JSON.stringify({ chatId, text }) }),
  getStats: () => fetchApi('/api/stats'),
}
```

---

## 7. Типы данных

```typescript
interface Chat {
  id: string
  chatId: number
  orgId: string
  senderName: string
  senderUsername: string
  status: 'new' | 'processing' | 'resolved' | 'closed' | 'escalated'
  priority: 'P1' | 'P2' | 'P3'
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
  byStatus: Record<string, number>
  byPriority: Record<string, number>
}
```

---

## 8. Решение проблем

### 401 Unauthorized

Проверь:
1. `Authorization` header передаётся
2. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` правильный
3. Backend secrets установлены (спроси Альтеракода)

### CORS ошибка

Backend настроен на `origin: '*'` — не должно быть проблем.

### "offline banner"

Проверь `NEXT_PUBLIC_API_URL`:
```bash
curl https://kratkoai-bot-git.vladobot20006.workers.dev/webhook
# Должен ответить: OK
```

---

## 9. Контакты

**Альтеракод** (Backend):  
- Прямое сообщение
- По ошибкам — скриншот + описание
