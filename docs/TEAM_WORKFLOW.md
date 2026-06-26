# KratkoAI — Team Workflow

**Last updated:** 2026-06-26  
**Team:** 2 developers  
**Repository:** https://github.com/altercode-dev/kratkoai

---

## Роли

| Роль | Папка | Ответственность |
|------|-------|-----------------|
| **Backend** | `kratkoai-bot/` | API, database, AI, security |
| **Frontend** | `my-clerk-app/` | UI, UX, components, hooks |

---

## Git

### Ветки

```
main      ← Production (merge через PR)
develop   ← Основная работа (отсюда ветвимся)
```

### Как работать

```bash
# 1. Обновить develop
git checkout develop && git pull origin develop

# 2. Создать ветку
git checkout -b backend/my-feature   # или frontend/my-feature

# 3. Работать, коммитить
git add -A
git commit -m "feat(backend): описание"

# 4. Запушить, создать PR → develop
git push origin backend/my-feature
```

### Naming

```
backend/fix-webhook
frontend/add-dark-mode
hotfix/fix-cors-error
```

---

## API Contract

### Когда ОБЯЗАТЕЛЬНО сообщать напарнику:

| Ситуация | Что написать |
|----------|--------------|
| Новый endpoint | "Добавил GET /api/export, возвращает { data: [...] }" |
| Изменение response | "/api/stats теперь возвращает byPriority" |
| Breaking change | "⚠️ Меняю формат /api/send, обсудим?" |

### Текущие endpoints:

```
GET    /health                  ← Health check
GET    /api/history             ← Список чатов
POST   /api/send                ← Отправить ответ
POST   /api/chat/:id/status     ← Обновить статус
POST   /api/chat/:id/regenerate ← Перегенерация AI
GET    /api/stats               ← Статистика
GET    /api/knowledge           ← База знаний
POST   /api/knowledge           ← Сохранить базу знаний
POST   /api/bot/connect         ← Подключить бота
POST   /api/bot/disconnect      ← Отключить бота
GET    /api/bot/status          ← Статус бота
GET    /api/settings            ← Настройки org
POST   /api/settings            ← Сохранить настройки
GET    /api/stream/ai           ← SSE streaming
```

---

## Правила

### Backend (ты):
- ✅ Работать ТОЛЬКО в `kratkoai-bot/`
- ✅ Коммитить с префиксом `feat(backend):`, `fix(backend):`
- ✅ Сообщать при изменениях API
- ❌ НЕ трогать `my-clerk-app/`

### Frontend (напарник):
- ✅ Работать ТОЛЬКО в `my-clerk-app/`
- ✅ Коммитить с префиксом `feat(frontend):`, `fix(frontend):`
- ✅ Создавать issues если нужен новый API
- ❌ НЕ трогать `kratkoai-bot/`

### Оба:
- ❌ НЕ делать push в `main` напрямую
- ✅ ВСЕГДА работать через Pull Request
- ✅ Мержить в `develop` после review

---

## Документы

| Файл | Для кого | Содержание |
|------|----------|------------|
| `HANDOFF.md` | Frontend | Полный гайд для старта |
| `TEAM_WORKFLOW.md` | Оба | Этот файл — правила работы |
| `PRODUCTION_READY_PLAN.md` | Оба | План на 2 недели |

---

*Коротко и по делу. Подробности — в HANDOFF.md для фронтенда.*
