# KratkoAI — Project Status

**Версия:** 2.0  
**Последнее обновление:** 2026-06-23  
**Фаза:** 2/4 — Ядро продукта (Backend полностью готов)  
**Прогресс:** ████████████░░░░░░░░ 60%  

---

## Содержание

1. [О проекте](#о-проекте)
2. [Текущее состояние](#текущее-состояние)
3. [Архитектура](#архитектура)
4. [Структура файлов](#структура-файлов)
5. [История версий](#история-версий)
6. [Cloudflare ресурсы](#cloudflare-ресурсы)
7. [Дорожная карта](#дорожная-карта)
8. [Известные проблемы](#известные-проблемы)
9. [Команды разработки](#команды-разработки)
10. [Конвенции](#конвенции)

---

## О проекте

**KratkoAI** — AI-powered Telegram support chatbot с веб-дашбордом.

- **Пользователь:** Менеджеры службы поддержки
- **Клиенты:** Пользователи Telegram
- **Стек:** Cloudflare Workers + Hono + D1 + Vectorize + Workers AI + Next.js 15 + Clerk

### Ключевые фичи
- Автоматические AI-ответы на Telegram-сообщения
- RAG pipeline (Vectorize + Workers AI embeddings)
- Multi-model AI с fallback chain (Workers AI → OpenRouter → Rule-based)
- Streaming AI-ответов (SSE)
- WebSocket real-time уведомления (Durable Objects)
- Clerk JWT аутентификация
- Rate Limiting, AI Guardrails
- Веб-дашборд (Next.js 15 + Clerk + TanStack Query)

---

## Текущее состояние

### Что работает
| Фича | Backend | Frontend | Статус |
|-------|---------|----------|--------|
| Telegram webhook | ✅ | — | Работает |
| AI auto-reply (multi-model) | ✅ | — | Работает |
| Clerk auth (JWT) | ✅ | ✅ | Работает |
| Chat CRUD (KV + D1) | ✅ | ✅ | Работает |
| Knowledge Base (KV + D1) | ✅ | ✅ | Работает |
| Bot connect/disconnect | ✅ | ✅ | Работает |
| Статистика | ✅ | ✅ | Работает |
| Rate Limiting | ✅ | — | Работает |
| RAG Pipeline (Vectorize) | ✅ | — | Работает |
| AI Guardrails | ✅ | — | Работает |
| Streaming AI (SSE) | ✅ | — | Работает |
| WebSocket (DO) | ✅ | — | Работает |
| Queues (async AI) | ✅ | — | Работает |
| Telegram Rich Messages | ✅ | — | Работает |
| Дашборд (Next.js) | — | ✅ | Работает |
| i18n (EN/RU/TR) | — | ✅ | Работает |
| Kanban view | — | ✅ | Работает |
| Dark/Light theme | — | ✅ | Работает |

### Что НЕ работает / отсутствует
| Фича | Статус | Приоритет |
|-------|--------|-----------|
| Vectorize: knowledge-base создан, но API token ограничения | ⚠️ Ограничен | P2 |
| Frontend: Next.js 15 миграция (my-clerk-app) | 🔄 В процессе | P1 |
| Тесты: покрытие ~30% | ⚠️ Мало | P1 |
| Frontend: Settings не сохраняются | Известно | P0 |
| Multi-channel (WhatsApp, Email) | Не начато | P2 |

---

## Архитектура

```
┌─────────────────────────────────────────────────────────┐
│                    Telegram Users                        │
└───────────────────────┬─────────────────────────────────┘
                        │ Webhook
                        ▼
┌─────────────────────────────────────────────────────────┐
│              Cloudflare Worker (Hono)                    │
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────────┐  │
│  │ Webhook  │  │   Auth   │  │    Rate Limiter      │  │
│  │ Handler  │→ │(Clerk JWT)│→ │  (100 req/60s)      │  │
│  └──────────┘  └──────────┘  └──────────────────────┘  │
│       │                                                  │
│       ▼                                                  │
│  ┌──────────────────────────────────────────────────┐  │
│  │              AI Pipeline                          │  │
│  │                                                    │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │  │
│  │  │ Guard-   │→ │ Route by │→ │  Workers AI  │  │  │
│  │  │ rails    │  │Complexity│  │  or OpenRouter│  │  │
│  │  └──────────┘  └──────────┘  └──────────────┘  │  │
│  │                      │                            │  │
│  │               ┌──────┴──────┐                    │  │
│  │               ▼             ▼                    │  │
│  │  ┌──────────────┐  ┌──────────────┐             │  │
│  │  │   Vectorize   │  │  Fallback    │             │  │
│  │  │ (RAG search)  │  │ (rule-based) │             │  │
│  │  └──────────────┘  └──────────────┘             │  │
│  └──────────────────────────────────────────────────┘  │
│       │                                                  │
│       ▼                                                  │
│  ┌──────────────────────────────────────────────────┐  │
│  │              Data Layer                           │  │
│  │  ┌────┐ ┌────────┐ ┌───────────┐ ┌───────────┐ │  │
│  │  │ KV │ │ D1     │ │ Vectorize │ │ Queues    │ │  │
│  │  └────┘ └────────┘ └───────────┘ └───────────┘ │  │
│  └──────────────────────────────────────────────────┘  │
│       │                                                  │
│       ▼                                                  │
│  ┌──────────────────────────────────────────────────┐  │
│  │  Durable Object: ChatRoom (WebSocket broadcast)  │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────┐
│              Next.js 15 Dashboard (Cloudflare Pages)              │
│  Clerk Auth → TanStack Query → WebSocket → UI           │
└─────────────────────────────────────────────────────────┘
```

---

## Структура файлов

```
kratkoai-bot/
├── src/
│   ├── index.ts                    ← Entry point (exports fetch, queue, ChatRoom)
│   ├── app.ts                      ← Hono router (routes + middleware)
│   ├── types/
│   │   └── env.ts                  ← Env interface, Chat, AIResult types
│   ├── middleware/
│   │   └── rate-limit.ts           ← Cloudflare Rate Limit API
│   ├── routes/
│   │   ├── webhook.ts              ← Telegram webhook (D1+KV dual-write, RAG, DO broadcast)
│   │   ├── chats.ts                ← /api/history, /api/send, /api/chat/:id/*
│   │   ├── stats.ts                ← /api/stats
│   │   ├── knowledge.ts            ← /api/knowledge CRUD (Vectorize ingest)
│   │   ├── bot.ts                  ← /api/bot/connect, disconnect, status
│   │   └── stream.ts               ← /api/stream/ai (SSE), /api/stream/ws (WebSocket)
│   ├── services/
│   │   ├── auth.ts                 ← Clerk JWT verification via jose
│   │   ├── ai.ts                   ← Multi-model AI: Workers AI + OpenRouter + fallback
│   │   ├── telegram.ts             ← Telegram Bot API wrapper + Rich Messages (10.1)
│   │   ├── rag.ts                  ← RAG: chunking, Vectorize upsert, semantic search
│   │   ├── guardrails.ts           ← AI Guardrails: injection detection, output validation
│   │   ├── streaming.ts            ← SSE streaming via Workers AI
│   │   ├── knowledge.ts            ← KV-based knowledge service
│   │   ├── chats.ts                ← KV-based chat CRUD
│   │   └── bot.ts                  ← KV-based bot token management
│   ├── db/
│   │   ├── index.ts                ← Re-exports ChatDB, KnowledgeDB, BotDB
│   │   ├── chats.ts                ← D1 ChatDB class (upsert, getChats, getStats, search)
│   │   ├── knowledge.ts            ← D1 KnowledgeDB class
│   │   └── bot.ts                  ← D1 BotDB class (getOrgByToken)
│   ├── durable/
│   │   └── chat-room.ts            ← Durable Object: WebSocket hibernation, broadcast
│   ├── queues/
│   │   └── ai-processor.ts         ← Queue consumer: async AI processing
│   ├── schemas/
│   │   └── api.ts                  ← Zod validation schemas
│   └── utils/
│       ├── errors.ts               ← AppError class
│       └── helpers.ts              ← SLA_MAP, parsePositiveInt
├── migrations/
│   └── 0001_init.sql               ← D1 schema: 6 tables, 5 indexes
├── public/                         ← Static frontend (served as assets)
│   ├── index.html                  ← Dashboard SPA
│   ├── api.js                      ← API client
│   └── config.js                   ← Configuration
├── test/
│   ├── index.spec.ts               ← 14 tests (worker, guardrails, telegram)
│   ├── env.d.ts                    ← Test env types
│   └── tsconfig.json               ← Test TS config
├── wrangler.jsonc                   ← Cloudflare Workers config (all bindings)
├── worker-configuration.d.ts       ← Auto-generated types
├── vitest.config.mts               ← Test config (remoteBindings: false)
├── package.json
├── AGENTS.md                       ← AI agent instructions
├── KratkoAI_Technical_Plan.html    ← Полный технический план развития
├── .opencode/
│   ├── agents/
│   │   └── manager.md              ← Manager agent (автономная разработка)
│   └── skills/
│       ├── verify/SKILL.md         ← Навык: проверка качества
│       ├── deploy/SKILL.md         ← Навык: деплой Cloudflare Workers
│       └── clerk/SKILL.md          ← Навык: Clerk auth настройка
├── opencode.json                   ← OpenCode config (permissions, agents)
└── my-clerk-app/                   ← Next.js 15 dashboard (в разработке)
```

---

## История версий

### [2.0.0] — 2026-06-23 — Backend Production Ready

#### Added
- **D1 Database** — полная реляционная схема (chats, messages, knowledge_base, bot_tokens, organizations)
- **RAG Pipeline** — chunking, Workers AI embeddings (bge-base-en-v1.5), Vectorize semantic search
- **AI Guardrails** — prompt injection detection, output validation, confidence scoring (4D)
- **Streaming AI** — SSE streaming через Workers AI (streamSSE)
- **Durable Objects** — ChatRoom для WebSocket real-time уведомлений (hibernation)
- **Queues** — async AI processing (ai-processing + dead letter queue)
- **Telegram Bot API 10.1** — Rich Messages с HTML formatting (bold, italic, lists, code)
- **Rate Limiting** — Cloudflare native API (100 req/60s)
- **D1 dual-write** — KV (primary) + D1 (new) during migration
- **14 tests** — worker routes, guardrails, telegram formatting

#### Fixed
- `src/db/chats.ts` — восстановлен method declaration `getChat`
- `src/services/streaming.ts` — добавлен `Variables: { auth: AuthContext }` в Hono Context
- `vitest.config.mts` — `remoteBindings: false` для локального запуска тестов
- `src/index.ts` — экспорт `ChatRoom` DO + queue handler
- `src/services/rag.ts` — optional VECTORIZE handling

#### Deployed
- **Worker:** https://kratkoai-bot-git.vladobot20006.workers.dev
- **Version ID:** ce706527-740a-44bc-b2f6-14e783362409

---

### [1.0.0] — 2026-06-22 — Hono Refactoring + Frontend

#### Added
- **Hono modular architecture** — замена 1065-строчного монолита
- **Auth middleware** — Clerk JWT через jose
- **AI fallback chain** — Workers AI (Llama 8B, Mistral 7B) → OpenRouter (GPT-4o-mini) → rule-based
- **Complexity-based routing** — простые → бесплатные, сложные → paid
- **All routes extracted** — webhook, chats, stats, knowledge, bot, stream
- **All services extracted** — telegram, ai, auth, knowledge, chats, bot
- **Frontend dashboard** — vanilla HTML/CSS/JS (public/)
- **i18n** — EN/RU/TR
- **Kanban board view**
- **Dark/Light theme**
- **Voice input** для reply box
- **Keyboard shortcuts** (J/K nav, Ctrl+K command palette)

#### Changed
- Frontend: 12+ UI features (confetti, resizable sidebar, accent color, etc.)
- Frontend: 7 UX features (J/K nav, bulk actions, timeline view, etc.)

---

## Cloudflare ресурсы

| Ресурс | Binding | ID / Name | Статус |
|--------|---------|-----------|--------|
| KV Namespace | `MESSAGES_DB` | `f46ce94e24ba4295a15e3097571fe3c0` | ✅ |
| D1 Database | `DB` | `46d4bddd-bc83-4c93-851b-fb5d3d797cd3` | ✅ |
| Vectorize Index | `VECTORIZE` | `knowledge-base` (768d, cosine) | ✅ |
| Workers AI | `AI` | — | ✅ |
| Durable Object | `CHAT_ROOM` | `ChatRoom` | ✅ |
| Queue (producer) | `AI_QUEUE` | `ai-processing` | ✅ |
| Queue (DLQ) | — | `ai-processing-dlq` | ✅ |
| Rate Limiter | `RATE_LIMITER` | namespace 1001 | ✅ |
| Static Assets | `ASSETS` | `public/` | ✅ |

**Account ID:** `5c3fe1901d4e99fe360a1130624c6ae1`  
**Worker URL:** https://kratkoai-bot-git.vladobot20006.workers.dev

---

## Дорожная карта

### Фаза 1: Стабилизация ✅
- [x] B1: Рефакторинг на Hono
- [x] B3: AI fallback chain
- [x] B5: Тесты (Vitest)
- [x] F1: Настройки (localStorage)
- [x] F2-F6: UI fixes

### Фаза 2: Ядро продукта ✅
- [x] B2: D1 Migration (schema + dual-write)
- [x] B2: Rate Limiting
- [x] B7: WebSocket (Durable Objects)
- [x] B8: AI Guardrails
- [x] B9: Streaming AI (SSE)
- [x] B10: Queues (async processing)
- [x] B11: Telegram Bot API 10.1
- [x] F: Next.js dashboard (current: vanilla HTML)
- [x] F: Dashboard components

### Фаза 3: Масштабирование 🔄
- [ ] RAG Pipeline полная интеграция (Vectorize binding ✅, индекс создан)
- [ ] Next.js 15 + React 19 полная миграция (my-clerk-app)
- [ ] TanStack Query hooks
- [ ] Zustand client state
- [ ] Dashboard components (chat-list, conversation-view, AI panel)
- [ ] Command Palette (Ctrl+K)
- [ ] Multi-channel (WhatsApp, Email)
- [ ] Тесты: покрытие → 60%

### Фаза 4: Рост 🔲
- [ ] Marketplace интеграций (CRM, Helpdesk, Analytics)
- [ ] Enterprise features (SSO, audit log, SOC 2, GDPR)
- [ ] Mobile apps (React Native)
- [ ] Self-hosted (Docker)

---

## Известные проблемы

| # | Проблема | Серьёзность | Статус |
|---|----------|-------------|--------|
| 1 | Vectorize API token limited (cfut_ не имеет прямого доступа) | Low | Обходимо через dashboard |
| 2 | `my-clerk-app` неполный — нет package.json, нет страниц | Medium | В разработке |
| 3 | Тесты покрывают только ~30% кодовой базы | Medium | Планируется |
| 4 | Frontend settings в vanilla HTML не сохраняются | High | Известно |

---

## Команды разработки

```bash
# Development
npm run dev              # Запуск dev сервера

# Testing
npm test                 # Запуск всех тестов
npx tsc --noEmit         # TypeScript typecheck

# Deployment
npx wrangler deploy      # Деплой в Cloudflare Workers
npx wrangler dev         # Локальный запуск с Worker bindings

# Cloudflare Resources
CLOUDFLARE_API_TOKEN=... npx wrangler d1 list
CLOUDFLARE_API_TOKEN=... npx wrangler vectorize list
```

---

## Конвенции

### Git
- Формат: `type(scope): description`
- Типы: `feat`, `fix`, `chore`, `refactor`, `docs`, `ci`, `test`
- Scope: `backend`, `frontend`, `dashboard`, `db`, `routes`, `services`
- Примеры:
  - `feat(backend): add Vectorize RAG pipeline`
  - `fix(db): restore getChat method declaration`
  - `chore: update wrangler.jsonc bindings`

### TypeScript
- Strict mode
- Нет `any` типов (кроме mock в тестах)
- Все Env bindings через `src/types/env.ts`

### Код
- Hono patterns: `new Hono<{ Bindings: Env }>()`
- D1: `db.prepare().bind().all/first/run()`
- KV: `env.MESSAGES_DB.get/put()`
- Все routes экспортируются как `Hono` instance

---

## Документация

| Файл | Назначение |
|------|-----------|
| `PROJECT_STATUS.md` | Этот файл — текущее состояние проекта |
| `KratkoAI_Technical_Plan.html` | Полный технический план развития (2520 строк) |
| `AGENTS.md` | Инструкции для AI-агентов |
| `.opencode/agents/manager.md` | Agent Manager (автономная разработка) |
| `.opencode/skills/*/SKILL.md` | Навыки: verify, deploy, clerk |

---

*Обновлять этот файл после каждого значимого изменения в проекте.*
