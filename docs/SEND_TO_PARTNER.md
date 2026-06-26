# KratkoAI — Документы для отправки напарнику

**Дата:** 2026-06-26  
**От:** Backend Developer  
**Кому:** Frontend Developer

---

## 📤 ОТПРАВИТЬ СЕЙЧАС

### 1. HANDOFF.md — Главный документ

**Что внутри:** Всё что нужно для старта
- Как клонировать репо
- Как запустить frontend
- API endpoints и типы данных
- Git workflow
- Твои задачи на 2 недели
- Environment variables

**Отправить:** Полностью, как есть.

---

### 2. TEAM_WORKFLOW.md — Правила работы

**Что внутри:** Короткие правила для обоих
- Git branching
- Naming convention
- API contract
- Когда сообщать об изменениях

**Отправить:** Полностью, как есть.

---

### 3. Сообщение для отправки

```
Привет! Репозиторий KratkoAI готов для работы над фронтендом.

📦 Репо: https://github.com/altercode-dev/kratkoai
🌿 Ветка: develop (от неё ветвимся)
📁 Папка: my-clerk-app/

📖 Читай в таком порядке:
1. docs/HANDOFF.md — как начать работу (самый важный)
2. docs/TEAM_WORKFLOW.md — правила работы
3. docs/PRODUCTION_READY_PLAN.md — план на 2 недели

🔗 Backend API уже работает:
https://kratkoai-bot-git.vladobot20006.workers.dev

✅ Что уже сделано:
- Next.js 16 + React 19 проект настроен
- Все компоненты перенесены из feature/dashboard-frontend
- API клиент работает с backend
- i18n (EN/RU/TR) настроен
- Clerk auth работает

📋 Твои задачи (первые):
1. Настроить локальный dev окружение
2. Settings persistence (подключить /api/settings)
3. Mobile responsive (CSS media queries)
4. Accessibility (ARIA labels, keyboard nav)
5. Error boundaries

Есть вопросы — пиши!
```

---

## 📋 ОТПРАВИТЬ ПОЗЖЕ (по мере необходимости)

### 4. PRODUCTION_READY_PLAN.md — План на 2 недели

**Когда отправить:** Когда напарник спросит "что делать дальше?"

**Что внутри:**
- Полный план на 2 недели
- Backend и Frontend треки
- Gantt chart
- Acceptance criteria
- Success metrics

---

### 5. ROADMAP.md — Дорожная карта

**Когда отправить:** Когда напарник спросит "какие планы на будущее?"

**Что внутри:**
- Фазы развития проекта
- Краткосрочные и долгосрочные цели

---

## 📁 Все документы в папке docs/

```
docs/
├── SEND_TO_PARTNER.md              ← Этот файл (что отправлять)
├── HANDOFF.md                      ← Главный документ для напарника
├── TEAM_WORKFLOW.md                ← Правила работы
├── PRODUCTION_READY_PLAN.md        ← План на 2 недели
├── ROADMAP.md                      ← Дорожная карта
├── MERGE_STRATEGY.md               ← Как мержить frontend + backend
├── AI_CHATBOT_ARCHITECTURE_RESEARCH_2025_2026.md  ← Техническое исследование
├── FRONTEND-TECH-REPORT-2025-2026.md              ← Tech stack отчет
├── FRONTEND_INTEGRATION_GUIDE.md   ← Гайд по интеграции
├── FRONTEND_WORKFLOW.md            ← Workflow фронтенда
├── PHASE1_FIXES.md                 ← Фаза 1 исправления
└── PHASE2_NEXTJS.md                ← Фаза 2 Next.js
```

---

## ✅ Checklist перед отправкой

- [ ] Скопировал сообщение выше
- [ ] Приложил ссылку на репо
- [ ] Приложил ссылку на HANDOFF.md
- [ ] Указал backend API URL
- [ ] Перечислил первые задачи
- [ ] Предложил задать вопросы

---

*Отправляй это сообщение напарнику — в нём всё что нужно для старта.*
