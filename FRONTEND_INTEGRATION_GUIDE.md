# Frontend Integration Guide — KratkoAI

## Обзор

Мы работаем в одном репозитории: https://github.com/altercode-dev/kratkoai

- **Backend** (`kratkoai-bot/`) — Cloudflare Worker, Telegram webhook, AI-ответы
- **Frontend** (`my-clerk-app/`) — Next.js 16, React 19, Tailwind CSS

Каждый работает в своей директории. Push в `main` → Cloudflare автоматически деплоит backend. Frontend деплоится отдельно (см. раздел 6).

---

## 1. Первичная настройка

### Клонирование

```bash
git clone https://github.com/altercode-dev/kratkoai.git
cd kratkoai
```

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
kratkoai/                          ← корень репозитория
├── kratkoai-bot/                  ← BACKEND (не трогать)
│   ├── src/index.ts               ← вся логика бэкенда
│   ├── wrangler.jsonc             ← конфиг Cloudflare Worker
│   ├── FRONTEND_HANDOFF.txt       ← полная спецификация API
│   └── package.json
│
├── my-clerk-app/                  ← FRONTEND (ваша директория)
│   ├── app/
│   │   ├── layout.tsx             ← корневой layout
│   │   ├── page.tsx               ← главная страница
│   │   └── globals.css            ← стили
│   ├── public/                    ← статические файлы
│   ├── package.json
│   ├── tsconfig.json
│   └── next.config.ts
│
└── .gitignore
```

**Важно:** не изменяйте файлы в `kratkoai-bot/` — это зона бэкендера.

---

## 3. Ветвление и коммиты

### Правила

1. **Никогда не коммитьте напрямую в `main`**
2. Создавайте ветку для каждой задачи
3. Делайте PR для ревью и merge

### Нейминг веток

```
feature/dashboard-layout
feature/chat-list
feature/ai-suggestion-card
fix/polling-bug
```

### Workflow

```bash
# 1. Создайте ветку из main
git checkout main
git pull
git checkout -b feature/my-feature

# 2. Работайте в my-clerk-app/

# 3. Коммитьте
git add my-clerk-app/
git commit -m "feat: add chat list component"

# 4. Пушьте
git push origin feature/my-feature

# 5. Создайте PR на GitHub → merge в main
```

### Что коммитить

```bash
# Правильно — только ваша директория:
git add my-clerk-app/

# Неправильно — всё подряд:
git add .
```

---

## 4. API Backend

Base URL: `https://kratkoai-bot.vladobot20006.workers.dev`

Полная спецификация: `kratkoai-bot/FRONTEND_HANDOFF.txt`

### Краткая справка по эндпоинтам

| Метод | Эндпоинт | Описание |
|-------|----------|----------|
| GET | `/api/history` | Список чатов (новые сверху) |
| GET | `/api/stream` | Поллинг — timestamp последнего изменения |
| GET | `/api/stats` | Статистика дашборда |
| POST | `/api/send` | Отправить ответ в Telegram |
| POST | `/api/chat/:id/status` | Изменить статус тикета |
| POST | `/api/chat/:id/regenerate` | Перегенерировать AI-ответ |
| GET | `/api/knowledge` | Получить базу знаний |
| POST | `/api/knowledge` | Загрузить базу знаний |
| GET | `/api/bot/status` | Статус подключения бота |
| POST | `/api/bot/connect` | Подключить бота |
| POST | `/api/bot/disconnect` | Отключить бота |

### Аутентификация

Все запросы к `/api/*` требуют заголовок:

```
Authorization: Bearer <Clerk session JWT>
```

JWT из Clerk автоматически определяет организацию. Не отправляйте `?__org_id=` — игнорируется.

### Поллинг (рекомендуемый паттерн)

```typescript
let lastSeen = 0;

async function tick() {
  const { lastUpdate } = await fetch("/api/stream", {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => r.json());

  if (lastUpdate > lastSeen) {
    lastSeen = lastUpdate;
    const { chats } = await fetch("/api/history?limit=500", {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.json());
    // обновить state
  }
}

setInterval(tick, 3_000);
```

### Обработка ошибок

| Статус | Значение | Действие |
|--------|----------|----------|
| 200 | OK | — |
| 400 | Невалидный payload | Исправить запрос |
| 401 | JWT невалиден | Обновить Clerk token |
| 404 | Чат не найден | Показать "не в вашем рабочем пространстве" |
| 409 | Бот занят другой org | Показать конфликт |
| 502 | Telegram недоступен | Retry с экспоненциальной задержкой |
| 503 | KV propagation | Подождать 2с, повторить |

---

## 5. Clerk на фронтенде

### Установка

```bash
npm install @clerk/nextjs
```

### Environment Variables

Создайте `my-clerk-app/.env.local`:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
```

### Провайдер

В `app/layout.tsx` оберните в `ClerkProvider`:

```tsx
import { ClerkProvider } from "@clerk/nextjs";

export default function RootLayout({ children }) {
  return (
    <ClerkProvider>
      <html lang="ru">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

### Получение JWT для API

```typescript
import { useAuth } from "@clerk/nextjs";

const { getToken } = useAuth();

const response = await fetch("https://kratkoai-bot.vladobot20006.workers.dev/api/history", {
  headers: {
    Authorization: `Bearer ${await getToken()}`,
  },
});
```

### Организации (мультитенантность)

```typescript
import { useOrganization } from "@clerk/nextjs";

const { organization } = useOrganization();

// Убедитесь, что org активна перед получением токена:
await clerk.setActive({ organization: organization.id });
const token = await getToken();
```

---

## 6. Деплой frontend

### Вариант A: Vercel (рекомендуется для Next.js)

1. Зайдите на https://vercel.com
2. **Add New Project → Import Git Repository**
3. Выберите `altercode-dev/kratkoai`
4. **Root Directory:** `my-clerk-app`
5. **Framework Preset:** Next.js
6. Добавьте Environment Variables (те же что в `.env.local`)
7. **Deploy**

Автодеплой: push в `main` → Vercel деплоит.

### Вариант B: Cloudflare Pages

1. Cloudflare Dashboard → Workers & Pages → Create application
2. Connect to Git → `altercode-dev/kratkoai`
3. **Root directory:** `my-clerk-app`
4. **Build command:** `npm run build`
5. **Build output:** `.next`
6. Добавьте Environment Variables
7. **Save and Deploy**

---

## 7. Типы данных (TypeScript)

Скопируйте эти типы в свой проект (например, `my-clerk-app/lib/types.ts`):

```typescript
export type TicketStatus = "new" | "processing" | "resolved" | "closed" | "escalated";
export type TicketPriority = "P1" | "P2" | "P3";

export interface ChatMessage {
  role: "user" | "manager";
  text: string;
  aiSuggestion?: string;
  aiConfidence?: number;
  timestamp: number;
}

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

export interface Stats {
  today: number;
  week: number;
  month: number;
  total: number;
  byStatus: Record<TicketStatus, number>;
  byCategory: Record<string, number>;
  byPriority: Record<TicketPriority, number>;
  slaRisk: Array<{ id: string; minutesLeft: number; priority: TicketPriority }>;
  avgResponseTimeMinutes: number;
  avgResponseTimeLabel: string;
}
```

---

## 8. Частые ошибки

### "Пустой список чатов при подключённом боте"

Причина: пользователь не в организации Clerk, JWT содержит `user:<id>` вместо `org_id`.

Решение:
```typescript
await clerk.setActive({ organization: orgId });
const token = await getToken(); // переминтить JWT с org_id
```

### "401 Unauthorized"

Причина: JWT протух или не передан.

Решение: проверьте заголовок `Authorization: Bearer <token>`.

### "Чат не отображается после отправки"

Причина: poll не обновляет state.

Решение: убедитесь, что `lastUpdate` сравнивается и триггерит рефетч.

---

## 9. Контакты

- **Backend dev:** altercode-dev (GitHub)
- **Репозиторий:** https://github.com/altercode-dev/kratkoai
- **Worker URL:** https://kratkoai-bot.vladobot20006.workers.dev
- **API spec:** `kratkoai-bot/FRONTEND_HANDOFF.txt`
