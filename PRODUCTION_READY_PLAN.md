# KratkoAI — Production Ready Plan (2 Weeks)

**Created:** 2026-06-26  
**Deadline:** 2026-07-10  
**Status:** ACTIVE  
**Overall Readiness:** ~55% → Target 100%

---

## Executive Summary

Полный аудит проекта выявил:
- **Backend** (Cloudflare Worker): 95% готов, но есть 10 критических проблем безопасности
- **Frontend** (Next.js 15): 0% — `my-clerk-app/` пустой, есть работающий vanilla HTML dashboard (85%)
- **Тесты**: ~4% покрытия (14 тестов), критически мало
- **Деплой**: 45% — утечка API токена, нет CI/CD
- **Compliance**: 30% — нет GDPR, privacy policy

**Стратегия:** Улучшить существующий vanilla frontend до production + постепенная миграция на Next.js.

---

## 📊 Общая диагностика по агентам

| Агент | Оценка | Критические находки |
|-------|--------|---------------------|
| **Code Reviewer** | 6.5/10 | 10 P0 + 15 P1 + 15 P2 проблем |
| **Tester** | ~4% coverage | 24 из 28 модулей без тестов |
| **Business Analyst** | 65% ready | Frontend — главный блокер, GDPR обязателен |
| **UX Designer** | 6.2/10 | a11y: 3/10, mobile: 2/10, monolith HTML |
| **Deploy Master** | 45% ready | Утечка API токена, нет CI/CD, CORS "* |

---

## 🔴 ТОП-5 ПРИОРИТЕТНЫХ НАПРАВЛЕНИЙ

### 1. 🔒 SECURITY (P0 — Немедленно)
**Время:** 1 день | **Ответственный:** Backend

| # | Проблема | Файл | Действие |
|---|----------|------|----------|
| S-1 | API токен в Git | `deploy.ps1` | Ротировать + удалить из кода |
| S-2 | CORS `origin: "*"` | `src/app.ts` | Ограничить доменами |
| S-3 | Bot tokens в plaintext | `src/services/bot.ts` | Зашифровать |
| S-4 | Webhook без secret | `src/routes/webhook.ts` | Добавить validation |
| S-5 | XSS в formatRichMessage | `src/services/telegram.ts` | Экранировать HTML |
| S-6 | Bot token в URL | `src/routes/bot.ts` | Хешировать |
| S-7 | N+1 queries | `src/db/chats.ts` | Batch queries |
| S-8 | Status reset bug | `src/routes/webhook.ts:116` | Conditional reset |
| S-9 | Global error handler | `src/app.ts` | Добавить onError |
| S-10 | Race condition | `src/services/chats.ts` | D1 INSERT OR IGNORE |

### 2. 🎨 FRONTEND (P0 — Week 1)
**Время:** 5-7 дней | **Ответственный:** Frontend

**Стратегия:** Улучшить существующий vanilla HTML dashboard до production-grade.

| # | Задача | Дни | Описание |
|---|--------|-----|----------|
| F-1 | Settings persistence | 1 | D1 endpoint + frontend save/load |
| F-2 | Mobile responsive | 1 | CSS media queries, touch targets |
| F-3 | Accessibility | 1 | ARIA labels, keyboard nav, focus management |
| F-4 | Error boundaries | 0.5 | Loading states, error UI, retry |
| F-5 | Real-time updates | 1 | Мигрировать polling → WebSocket/SSE |
| F-6 | Code splitting | 0.5 | Разбить монолит HTML на модули |
| F-7 | Production config | 0.5 | Env-specific Clerk key, API URL |

### 3. 🧪 TESTING (P1 — Week 1-2)
**Время:** 3-4 дня | **Ответственный:** Backend

| # | Задача | Дни | Покрытие |
|---|--------|-----|----------|
| T-1 | Auth + webhook tests | 1 | auth.ts, webhook.ts |
| T-2 | AI + guardrails tests | 1 | ai.ts, guardrails.ts |
| T-3 | Chat CRUD + DB tests | 1 | chats.ts, db/*.ts |
| T-4 | Integration tests | 1 | Full flow: webhook → AI → DB |

### 4. 📋 COMPLIANCE (P1 — Week 2)
**Время:** 2-3 дня | **Ответственный:** Backend + Frontend

| # | Задача | Дни | Описание |
|---|--------|-----|----------|
| G-1 | Data export API | 1 | GET /api/export/user/:id |
| G-2 | Data deletion API | 1 | DELETE /api/user/:id |
| G-3 | Privacy policy page | 0.5 | /privacy |
| G-4 | Cookie consent | 0.5 | Banner при первом визите |

### 5. 🚀 DEPLOYMENT (P1 — Week 2)
**Время:** 1-2 дня | **Ответственный:** Backend

| # | Задача | Дни | Описание |
|---|--------|-----|----------|
| D-1 | CI/CD pipeline | 0.5 | GitHub Actions: test → deploy |
| D-2 | Health check endpoint | 0.25 | GET /health |
| D-3 | Structured logging | 0.5 | JSON logs + error tracking |
| D-4 | .env.example | 0.25 | Документация env vars |
| D-5 | Staging environment | 0.5 | wrangler env staging |

---

## 🔧 BACKEND TRACK (Week 1-2)

### Week 1: Security + Code Quality

#### Day 1: Security Hardening (P0)
```
BACK-01: Ротировать Cloudflare API токен (15 мин)
BACK-02: Удалить токен из deploy.ps1, deploy.mjs (15 мин)
BACK-03: Ограничить CORS origins в src/app.ts (30 мин)
BACK-04: Добавить webhook secret validation (1 час)
BACK-05: Зашифровать bot tokens (2 часа)
BACK-06: Исправить status reset bug webhook.ts:116 (30 мин)
BACK-07: Добавить global error handler в app.ts (30 мин)
BACK-08: Экранировать HTML в formatRichMessage (30 мин)
```

#### Day 2: Data Layer Fixes
```
BACK-09: Убрать дублирование Env из index.ts (30 мин)
BACK-10: Убрать дублирование validateUserInput (30 мин)
BACK-11: Убрать дублирование buildSystemPrompt (30 мин)
BACK-12: Убрать дублирование extractPriority (30 мин)
BACK-13: Исправить N+1 в getChats (1 час)
BACK-14: Исправить N+1 в upsertChat (1 час)
BACK-15: Исправить race condition в ensureChatIndex (1 час)
BACK-16: Добавить ON DELETE CASCADE в миграции (30 мин)
```

#### Day 3: API Improvements
```
BACK-17: Использовать Zod schemas из schemas/api.ts (2 часа)
BACK-18: Добавить timeout для Workers AI calls (30 мин)
BACK-19: Использовать sendMessageFormatted вместо sendMessage (30 мин)
BACK-20: Добавить /health endpoint (15 мин)
BACK-21: Переключить stats на D1 GROUP BY (1 час)
BACK-22: Переключить listChats на D1 (1 час)
BACK-23: Добавить structured logging (1 час)
```

#### Day 4-5: Testing
```
BACK-24: Настроить coverage reporting (30 мин)
BACK-25: Создать test helpers/mocks (2 часа)
BACK-26: Написать auth.test.ts (2 часа)
BACK-27: Написать webhook.test.ts (3 часа)
BACK-28: Написать ai.test.ts (2 часа)
BACK-29: Написать guardrails.test.ts (1 час)
BACK-30: Написать chats.test.ts (2 часа)
```

### Week 2: Compliance + Deploy

#### Day 6-7: GDPR Compliance
```
BACK-31: Data export endpoint (3 часа)
BACK-32: Data deletion endpoint (3 часа)
BACK-33: Data retention policy (scheduled handler) (2 часа)
BACK-34: Privacy policy content (1 час)
```

#### Day 8: Deployment
```
BACK-35: Создать .env.example (15 мин)
BACK-36: Создать GitHub Actions workflow (2 часа)
BACK-37: Настроить staging environment (1 час)
BACK-38: Queue consumer config в wrangler.jsonc (15 мин)
BACK-39: Деплой staging + smoke test (1 час)
```

#### Day 9-10: Final Polish
```
BACK-40: Финальный code review (2 часа)
BACK-41: Performance testing (1 час)
BACK-42: Production deploy (1 час)
BACK-43: Post-deploy monitoring (1 час)
```

---

## 🎨 FRONTEND TRACK (Week 1-2)

### Week 1: Core Dashboard Improvements

#### Day 1: Settings + Config
```
FRONT-01: Создать D1 settings table + API endpoint (2 часа)
FRONT-02: Добавить save/load settings в dashboard (2 часа)
FRONT-03: Заменить test Clerk key на env-based (1 час)
FRONT-04: Добавить environment-specific API URL (30 мин)
```

#### Day 2: Mobile Responsive
```
FRONT-05: Добавить @media queries для 768px (3 часа)
FRONT-06: Переделать 3-column layout на responsive (2 часа)
FRONT-07: Увеличить touch targets до 44px (1 час)
FRONT-08: Добавить viewport meta tag (если нет) (15 мин)
```

#### Day 3: Accessibility
```
FRONT-09: Добавить ARIA labels ко всем элементам (3 часа)
FRONT-10: Добавить keyboard navigation (2 часа)
FRONT-11: Исправить color contrast (1 час)
FRONT-12: Добавить skip-to-content link (30 мин)
FRONT-13: Добавить focus-visible styles (30 мин)
```

#### Day 4: Error Handling + UX
```
FRONT-14: Добавить loading skeletons (2 часа)
FRONT-15: Добавить error boundaries (2 часа)
FRONT-16: Добавить retry UI для failed requests (1 час)
FRONT-17: Улучшить toast notifications (1 час)
```

#### Day 5: Real-time + Performance
```
FRONT-18: Мигрировать polling → WebSocket (3 часа)
FRONT-19: Добавить lazy loading для images (1 час)
FRONT-20: Оптимизировать DOM operations (2 часа)
```

### Week 2: Polish + Next.js Foundation

#### Day 6-7: Code Quality
```
FRONT-21: Разбить index.html на модули (3 часа)
FRONT-22: Вынести CSS в отдельный файл (1 час)
FRONT-23: Вынести JS в отдельные модули (2 часа)
FRONT-24: Добавить JSDoc comments (1 час)
```

#### Day 8-9: Next.js Foundation (Parallel Track)
```
FRONT-25: Инициализировать Next.js 15 проект (2 часа)
FRONT-26: Настроить Clerk auth middleware (1 час)
FRONT-27: Создать базовый layout + sidebar (2 часа)
FRONT-28: Создать Chat List page (3 часа)
FRONT-29: Создать Conversation View page (3 часа)
```

#### Day 10: Final Testing
```
FRONT-30: Cross-browser testing (2 часа)
FRONT-31: Mobile testing на реальных устройствах (1 час)
FRONT-32: Accessibility audit (1 час)
FRONT-33: Performance audit (Lighthouse) (1 час)
```

---

## 🔄 WORKFLOW СИНХРОНИЗАЦИИ BACKEND + FRONTEND

### Git Branching Strategy

```
main (production)
├── develop (integration branch)
│   ├── backend/security-fixes
│   ├── backend/data-layer
│   ├── backend/testing
│   ├── backend/compliance
│   ├── frontend/settings
│   ├── frontend/responsive
│   ├── frontend/accessibility
│   ├── frontend/realtime
│   └── frontend/nextjs
```

### Daily Sync Protocol

```
09:00 — Standup (15 мин)
  - Что сделано вчера
  - Что планируется сегодня
  - Блокеры

12:00 — Midday check (async)
  - Обновить статус задач в PRODUCTION_READY_PLAN.md
  - Сообщить о критических изменениях

18:00 — End of day
  - Merge готовых PR в develop
  - Обновить PRODUCTION_READY_PLAN.md
  - План на завтра
```

### API Contract (Backend → Frontend)

Backend должен предоставить frontend следующие API:

| Endpoint | Method | Status | Фронтенд нужен |
|----------|--------|--------|-----------------|
| `/api/history` | GET | ✅ Ready | Chat list |
| `/api/send` | POST | ✅ Ready | Send reply |
| `/api/chat/:id/status` | POST | ✅ Ready | Status update |
| `/api/chat/:id/regenerate` | POST | ✅ Ready | AI regenerate |
| `/api/stats` | GET | ✅ Ready | Dashboard stats |
| `/api/knowledge` | GET/POST | ✅ Ready | Knowledge CRUD |
| `/api/bot/connect` | POST | ✅ Ready | Bot management |
| `/api/bot/disconnect` | POST | ✅ Ready | Bot management |
| `/api/bot/status` | GET | ✅ Ready | Bot status |
| `/api/stream/ai` | GET (SSE) | ✅ Ready | Real-time AI |
| `/api/stream/ws` | WS | ✅ Ready | WebSocket |
| `/health` | GET | ❌ NEW | Health check |
| `/api/settings` | GET/POST | ❌ NEW | Settings |
| `/api/export/user/:id` | GET | ❌ NEW | GDPR export |
| `/api/user/:id` | DELETE | ❌ NEW | GDPR deletion |

### Conflict Resolution Protocol

```
1. Конфликт в API контракте:
   - Backend приоритет (определяет структуру данных)
   - Frontend адаптирует UI под API ответы
   - Обсуждение в Slack/Teams в реальном времени

2. Конфликт в зависимостях:
   - Backend не меняет API без уведомления frontend
   - Frontend не делает breaking changes в запросах
   - Версионирование API если нужно

3. Конфликт в timeline:
   - Ежедневный пересмотр приоритетов
   - Блокеры escalатятся немедленно
   - Откладываем nice-to-have если нужно
```

### PR Review Process

```
1. Backend PR:
   - Автор: Backend developer
   - Reviewer: Frontend developer (для API changes)
   - Tests: Должны проходить
   - Deploy: Auto-deploy to staging

2. Frontend PR:
   - Автор: Frontend developer
   - Reviewer: Backend developer (для API integration)
   - Tests: Visual regression tests
   - Deploy: Auto-deploy to staging

3. Merge policy:
   - Squash merge в develop
   - Rebase merge в main
   - CI must pass before merge
```

### Shared Artifacts

```
ТИПЫ (shared between backend/frontend):
├── types/chat.ts          — Chat, Message, Status interfaces
├── types/stats.ts         — Stats, KPI interfaces
├── types/api.ts           — Request/Response types
├── types/settings.ts      — Settings interface
└── types/gdpr.ts          — GDPR-related types

СХЕМЫ ВАЛИДАЦИИ:
├── schemas/chat.ts        — Zod schemas for chat
├── schemas/settings.ts    — Zod schemas for settings
└── schemas/gdpr.ts        — Zod schemas for GDPR
```

### Integration Testing Schedule

```
День 5: Первый интеграционный тест
  - Frontend подключается к staging backend
  - Проверка всех основных flows
  - Bug fixing

День 8: Второй интеграционный тест
  - Полный regression test
  - Performance testing
  - Security testing

День 10: Финальный smoke test
  - Production deploy
  - End-to-end testing
  - Monitoring check
```

---

## 📅 GANTT CHART (2 Weeks)

### Week 1 (Jun 26 — Jul 2)

| Day | Backend | Frontend | Sync |
|-----|---------|----------|------|
| **D1** (Jun 26) | Security hardening (BACK-01–08) | Settings + Config (FRONT-01–04) | Standup 09:00 |
| **D2** (Jun 27) | Data layer fixes (BACK-09–16) | Mobile responsive (FRONT-05–08) | Standup 09:00 |
| **D3** (Jun 28) | API improvements (BACK-17–23) | Accessibility (FRONT-09–13) | Standup 09:00 |
| **D4** (Jun 29) | Testing setup (BACK-24–26) | Error handling (FRONT-14–17) | Standup 09:00 |
| **D5** (Jun 30) | Testing core (BACK-27–30) | Real-time (FRONT-18–20) | **Integration test** |
| **D6** (Jul 1) | GDPR compliance (BACK-31–34) | Code quality (FRONT-21–24) | Standup 09:00 |
| **D7** (Jul 2) | Deploy prep (BACK-35–38) | Next.js foundation (FRONT-25–29) | Standup 09:00 |

### Week 2 (Jul 3 — Jul 10)

| Day | Backend | Frontend | Sync |
|-----|---------|----------|------|
| **D8** (Jul 3) | Staging deploy (BACK-39) | Next.js pages (FRONT-28–29) | **Integration test** |
| **D9** (Jul 4) | Final review (BACK-40–41) | Final testing (FRONT-30–33) | Standup 09:00 |
| **D10** (Jul 5) | **PRODUCTION DEPLOY** | **PRODUCTION DEPLOY** | **Go/No-Go** |
| **D11** (Jul 6) | Monitoring + fixes | Monitoring + fixes | Post-deploy |
| **D12** (Jul 7) | Buffer day | Buffer day | — |
| **D13** (Jul 8) | Buffer day | Buffer day | — |
| **D14** (Jul 9) | Final polish | Final polish | **Retrospective** |

---

## ✅ ACCEPTANCE CRITERIA (Production Ready)

### Backend Checklist
- [ ] Все P0 security issues исправлены
- [ ] CORS ограничен production доменами
- [ ] Bot tokens зашифрованы
- [ ] Webhook secret validation работает
- [ ] Global error handler добавлен
- [ ] N+1 queries исправлены
- [ ] Race conditions исправлены
- [ ] Test coverage ≥ 60%
- [ ] Health check endpoint работает
- [ ] Structured logging настроен
- [ ] GDPR data export работает
- [ ] GDPR data deletion работает
- [ ] CI/CD pipeline работает
- [ ] Staging environment настроен
- [ ] Production deploy успешен

### Frontend Checklist
- [ ] Settings сохраняются в D1
- [ ] Mobile responsive (375px+)
- [ ] Accessibility (WCAG 2.1 AA)
- [ ] Error boundaries работают
- [ ] WebSocket real-time работает
- [ ] Loading states есть
- [ ] Error UI есть
- [ ] Cross-browser tested
- [ ] Performance score ≥ 80 (Lighthouse)
- [ ] Privacy policy page есть
- [ ] Cookie consent работает

### Integration Checklist
- [ ] Frontend ↔ Backend API работает
- [ ] Auth flow работает end-to-end
- [ ] Chat flow работает end-to-end
- [ ] Knowledge CRUD работает end-to-end
- [ ] Bot management работает end-to-end
- [ ] WebSocket работает end-to-end
- [ ] Error scenarios обрабатываются

---

## 📊 SUCCESS METRICS

| Metric | Target | How to Measure |
|--------|--------|----------------|
| Security issues | 0 P0 | Code review |
| Test coverage | ≥ 60% | vitest --coverage |
| API response time (p95) | < 500ms | Cloudflare Analytics |
| AI response time (p95) | < 5s | Custom metrics |
| Uptime | ≥ 99.5% | Uptime monitoring |
| Error rate | < 1% | Error tracking |
| Lighthouse score | ≥ 80 | Lighthouse audit |
| Mobile usability | Pass | Google Mobile-Friendly Test |

---

## 🚨 RISK REGISTER

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Frontend не готов вовремя | High | Critical | Упрощаем scope, фокус на vanilla HTML |
| Backend breaking changes | Medium | High | API versioning, staging tests |
| AI costs превышают бюджет | Low | Medium | Workers AI free tier, model routing |
| Telegram API changes | Low | High | Pin API version, мониторинг |
| Security vulnerability | Medium | Critical | Security audit, penetration testing |
| Team burnout | Medium | High | Buffer days, realistic scope |

---

## 📞 ESCALATION MATRIX

| Уровень | Кто | Когда | Действие |
|---------|-----|-------|----------|
| L1 | Developer | Блокер < 2 часа | Пытается решить сам |
| L2 | Lead | Блокер > 2 часа | Помогает решить |
| L3 | PM | Блокер > 1 день | Пересмотр приоритетов |
| L4 | Stakeholder | Блокер > 2 дня | Scope reduction |

---

## 📝 NOTES

1. **Главный блокер — Frontend.** Next.js миграция не обязательна для запуска. Существующий vanilla HTML dashboard можно довести до production за 1 неделю.

2. **Backend почти готов.** Основная работа — security hardening и code cleanup. Нет необходимости в major refactoring.

3. **Testing критично.** Без тестов любой деплой — это риск. Минимум 60% покрытия перед production.

4. **GDPR обязателен.** Без privacy policy и data deletion нельзя запускать в EU.

5. **CI/CD обязателен.** Ручной деплой — это точка отказа. GitHub Actions решает проблему.

---

*Документ обновляется ежедневно. Последнее обновление: 2026-06-26.*
