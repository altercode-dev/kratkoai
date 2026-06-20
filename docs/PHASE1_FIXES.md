# Фаза 1 — Детали фиксов для `index.html`

> Файл: `kratkoai-bot/public/index.html` (2913 строк)  
> Все правки делаются в этом файле. После каждого блока фиксов — коммит + пуш + PR обновляется автоматически.

---

## Порядок выполнения

```
F3 → F2 → F5 → F4 → F6 → F1 → F7 → F8 → F9 → F10 → F11
```

---

## F3 — Исправить контраст `--text3` ⬜ TODO

**Проблема:** Цвет `--text3: #4a5568` даёт контраст 2.6:1 на тёмном фоне — WCAG FAIL (нужен минимум 4.5:1)  
**Решение:** Изменить на `#6b7a90` (подтверждено анализом тиммейта)

**Что менять:**
```css
/* Найти в <style> блоке index.html */
--text3: #4a5568;
/* Заменить на */
--text3: #6b7a90;
```

**Где искать:** CSS переменные в начале `<style>` блока, примерно строка 30-50.

---

## F2 — Убрать мёртвые UI элементы ⬜ TODO

**Проблема:** Кнопка "Add Client" ведёт в "Not available yet", CSAT показывает "N/A", SLA-значения не работают — отталкивают пользователей.

**Что убирать:**
1. Кнопку **"Add Client"** (или заменить на `display: none`)
2. Блок **CSAT "N/A"** в карточках тикетов
3. SLA-значения где показывается "N/A" или заглушка

**Как искать в файле:**
```
grep: "Add Client"
grep: "CSAT"
grep: "N/A"
grep: "not available"
```

---

## F5 — Auto-scroll к последнему сообщению ⬜ TODO

**Проблема:** При открытии чата и получении новых сообщений пользователь не видит последнее сообщение — приходится скроллить вручную.

**Решение:** После рендера сообщений вызывать `scrollIntoView`:

```js
// После функции рендера сообщений (renderMessages или аналог)
function scrollToLastMessage() {
  const messages = document.querySelectorAll('.message-item'); // уточнить селектор
  if (messages.length > 0) {
    messages[messages.length - 1].scrollIntoView({ behavior: 'smooth', block: 'end' });
  }
}
```

**Когда вызывать:**
- После `renderChatMessages()` (или аналогичной функции)
- После получения новых сообщений через polling

**Как искать место вставки:**
```
grep: "renderMessages\|renderChat\|innerHTML.*message\|messages.forEach"
```

---

## F4 — Confirmation перед отправкой ⬜ TODO

**Проблема:** Один клик = сообщение улетело пользователю. Нет возможности отменить.

**Решение:** Добавить `confirm()` перед `handleSend()`:

```js
// Найти функцию handleSend() и обернуть:
async function handleSend() {
  const messageText = document.getElementById('replyInput').value.trim(); // уточнить id
  if (!messageText) return;
  
  const confirmed = confirm(`Отправить сообщение клиенту?\n\n"${messageText.slice(0, 100)}${messageText.length > 100 ? '...' : ''}"`);
  if (!confirmed) return;
  
  // ... существующий код отправки
}
```

**Как искать:**
```
grep: "handleSend\|function send\|sendMessage\|/api/send"
```

> **Примечание:** В будущей Next.js версии заменим на модальное окно через shadcn/ui `<Dialog>`. Сейчас нативный `confirm()` — быстро и достаточно.

---

## F6 — Toast: очередь + иконки + close ⬜ TODO

**Проблема:** Сейчас один toast перезаписывает другой, нет иконок, нет кнопки закрытия.

**Как найти текущий toast:**
```
grep: "showToast\|toast\|notification"
```

**Решение:** Заменить текущую функцию `showToast` на систему с очередью:

```js
// Заменить существующую функцию showToast на:
const toastQueue = [];
let toastContainer;

function getToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    toastContainer.style.cssText = `
      position: fixed; bottom: 24px; right: 24px;
      display: flex; flex-direction: column; gap: 8px;
      z-index: 9999; pointer-events: none;
    `;
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

function showToast(message, type = 'info', duration = 4000) {
  const icons = { success: '✓', error: '✗', warning: '△', info: 'ℹ' };
  const colors = {
    success: '#00c48c',
    error: '#ff4d6a',
    warning: '#f5c542',
    info: '#00e5ff'
  };

  const toast = document.createElement('div');
  toast.style.cssText = `
    display: flex; align-items: center; gap: 10px;
    padding: 12px 16px; border-radius: 8px;
    background: #181c24; border: 1px solid #1f2533;
    border-left: 3px solid ${colors[type]};
    color: #e8eaf2; font-size: 14px; min-width: 260px; max-width: 360px;
    pointer-events: all; box-shadow: 0 4px 16px rgba(0,0,0,0.4);
    animation: toastIn 0.25s ease;
  `;
  toast.innerHTML = `
    <span style="color:${colors[type]};font-weight:700;font-size:16px">${icons[type]}</span>
    <span style="flex:1">${message}</span>
    <button onclick="this.parentElement.remove()" style="
      background:none;border:none;color:#6b7a90;cursor:pointer;
      font-size:18px;line-height:1;padding:0 2px;
    ">×</button>
  `;

  const container = getToastContainer();
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastOut 0.25s ease forwards';
    setTimeout(() => toast.remove(), 250);
  }, duration);
}
```

**CSS анимации добавить в `<style>`:**
```css
@keyframes toastIn {
  from { opacity: 0; transform: translateX(20px); }
  to   { opacity: 1; transform: translateX(0); }
}
@keyframes toastOut {
  from { opacity: 1; transform: translateX(0); }
  to   { opacity: 0; transform: translateX(20px); }
}
```

---

## F1 — Настройки: localStorage + backend sync ✅ DONE

**Проблема:** Все тоглы и инпуты в Settings — косметические. При перезагрузке сбрасываются. Нет сохранения.

**Как найти настройки:**
```
grep: "toggle\|classList.toggle\|settings\|.on\b"
```

**Стратегия:**

### Шаг 1 — Определить все настройки
Пройтись по Settings табу и составить список:
- Тоглы (on/off): AI auto-reply, notifications, dark mode, etc.
- Инпуты: response language, bot name, etc.

### Шаг 2 — Создать систему хранения

```js
const Settings = {
  DEFAULTS: {
    aiAutoReply: true,
    notifications: true,
    language: 'ru',
    // добавить все настройки по мере обнаружения
  },

  load() {
    try {
      const saved = JSON.parse(localStorage.getItem('kratkoai_settings') || '{}');
      return { ...this.DEFAULTS, ...saved };
    } catch {
      return { ...this.DEFAULTS };
    }
  },

  save(settings) {
    localStorage.setItem('kratkoai_settings', JSON.stringify(settings));
  },

  get(key) {
    return this.load()[key];
  },

  set(key, value) {
    const current = this.load();
    current[key] = value;
    this.save(current);
  }
};
```

### Шаг 3 — Подключить тоглы

```js
// Вместо onclick="this.classList.toggle('on')"
// Использовать:
function toggleSetting(element, key) {
  const isOn = element.classList.toggle('on');
  Settings.set(key, isOn);
  // При необходимости sync с backend:
  // KratkoAPI.updateSettings({ [key]: isOn }).catch(console.error);
}
```

### Шаг 4 — Инициализация при загрузке

```js
function initSettings() {
  const settings = Settings.load();
  
  // Применить каждый тогл
  document.querySelectorAll('[data-setting]').forEach(el => {
    const key = el.dataset.setting;
    if (settings[key]) el.classList.add('on');
    else el.classList.remove('on');
  });
  
  // Применить инпуты
  document.querySelectorAll('[data-setting-input]').forEach(el => {
    const key = el.dataset.settingInput;
    if (settings[key] !== undefined) el.value = settings[key];
  });
}
// Вызвать при DOMContentLoaded
```

> **Backend sync:** Пока бэкенд не имеет `/api/settings` endpoint — сохраняем только в localStorage. Когда altercode-dev добавит endpoint — добавим sync.

---

## F7 — Skeleton loading ✅ DONE

**Проблема:** При загрузке списка чатов показывается "Loading..." — плохой UX.

**Решение:** Shimmer placeholder вместо текста:

```js
function renderChatListSkeleton(count = 8) {
  return Array.from({ length: count }, () => `
    <div class="skeleton-card" style="
      height: 72px; border-radius: 8px;
      background: linear-gradient(90deg, #111318 25%, #181c24 50%, #111318 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
      margin-bottom: 8px;
    "></div>
  `).join('');
}
```

**CSS:**
```css
@keyframes shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

---

## F8 — Loading spinner при отправке ⬜ TODO

**Проблема:** При отправке ответа кнопка просто делается `opacity: 0.5` — пользователь не понимает, идёт ли отправка.

**Решение:**
```js
// В handleSend():
sendBtn.disabled = true;
sendBtn.innerHTML = '<span class="spinner"></span> Отправка...';

// После успеха/ошибки:
sendBtn.disabled = false;
sendBtn.innerHTML = 'Отправить';
```

**CSS спиннер:**
```css
.spinner {
  display: inline-block;
  width: 14px; height: 14px;
  border: 2px solid rgba(255,255,255,0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  vertical-align: middle;
}
@keyframes spin { to { transform: rotate(360deg); } }
```

---

## F9 — Стандартизировать кнопки ⬜ TODO

**Проблема:** 5 разных стилей кнопок → визуальный хаос.

**Целевые классы (3 варианта):**
```css
.btn-primary   { background: #00e5ff; color: #0a0c10; }
.btn-secondary { background: transparent; border: 1px solid #1f2533; color: #e8eaf2; }
.btn-danger    { background: transparent; border: 1px solid #ff4d6a; color: #ff4d6a; }
```

**Процесс:** Найти все `<button>` и кнопкоподобные элементы, привести к одному из 3 классов.

---

## F10 — ARIA + keyboard navigation ⬜ TODO

**Минимальный набор:**
- Все кнопки: `<button>` вместо `<div onclick>`
- Иконки без текста: `aria-label="Описание"`
- Список тикетов: `role="list"` + `role="listitem"`
- Живые обновления: `aria-live="polite"` на контейнере новых сообщений
- Модалки: `role="dialog"` + `aria-modal="true"`
- Навигация табами: `role="tablist"` + `role="tab"` + `aria-selected`

---

## F11 — Адаптивность ⬜ TODO

**Текущее:** 0 `@media` запросов. Desktop-only.

**Минимальные breakpoints:**
```css
/* Tablet (≤1024px): скрыть правую панель статистики */
@media (max-width: 1024px) {
  .stats-sidebar { display: none; }
  /* основной layout: 2 колонки */
}

/* Mobile (≤768px): одна колонка, нижняя навигация */
@media (max-width: 768px) {
  .chat-list-sidebar { display: none; }
  /* показывать только активный чат или список */
}
```

---

## Процесс работы

1. Открыть `kratkoai-bot/public/index.html`
2. Найти нужное место через grep/поиск по ключевым словам (указаны в каждом разделе)
3. Сделать правку
4. Обновить статус задачи в этом файле (`⬜ TODO` → `✅ DONE`)
5. Коммит: `git add kratkoai-bot/public/index.html && git commit -m "fix(frontend): F3 — fix contrast --text3"`
6. Push: ветка обновится, PR подтянет изменения автоматически

**Шаблоны коммит-сообщений:**
```
fix(frontend): F3 — fix --text3 contrast #4a5568 → #6b7a90
fix(frontend): F2 — remove dead UI (Add Client, CSAT N/A)
fix(frontend): F5 — auto-scroll to last message
fix(frontend): F4 — add confirmation before send
fix(frontend): F6 — toast queue with icons and close button
fix(frontend): F1 — persist settings in localStorage
```
