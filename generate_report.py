#!/usr/bin/env python3
"""Generate comprehensive KratkoAI analysis report as .docx"""

from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import os

doc = Document()

# ── Styles ──────────────────────────────────────────────
style = doc.styles['Normal']
style.font.name = 'Calibri'
style.font.size = Pt(11)
style.paragraph_format.space_after = Pt(6)
style.paragraph_format.line_spacing = 1.15

for level in range(1, 4):
    h = doc.styles[f'Heading {level}']
    h.font.name = 'Calibri'
    h.font.color.rgb = RGBColor(0x1a, 0x1a, 0x2e)

doc.styles['Heading 1'].font.size = Pt(22)
doc.styles['Heading 2'].font.size = Pt(16)
doc.styles['Heading 3'].font.size = Pt(13)

# ── Helper functions ────────────────────────────────────
def add_table(doc, headers, rows, col_widths=None):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = 'Light Grid Accent 1'
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = h
        for p in cell.paragraphs:
            for r in p.runs:
                r.bold = True
                r.font.size = Pt(10)
    for ri, row in enumerate(rows):
        for ci, val in enumerate(row):
            cell = table.rows[ri + 1].cells[ci]
            cell.text = str(val)
            for p in cell.paragraphs:
                for r in p.runs:
                    r.font.size = Pt(10)
    if col_widths:
        for i, w in enumerate(col_widths):
            for row in table.rows:
                row.cells[i].width = Cm(w)
    return table

def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(text, style='List Bullet')
    p.paragraph_format.left_indent = Cm(1.27 + level * 1.27)
    return p

# ═══════════════════════════════════════════════════════
#  COVER PAGE
# ═══════════════════════════════════════════════════════
for _ in range(6):
    doc.add_paragraph()

title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run('KRATKOAI')
run.font.size = Pt(36)
run.bold = True
run.font.color.rgb = RGBColor(0x00, 0xe5, 0xff)

subtitle = doc.add_paragraph()
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = subtitle.add_run('Полный анализ проекта')
run.font.size = Pt(18)
run.font.color.rgb = RGBColor(0x88, 0x92, 0xa4)

doc.add_paragraph()

meta = doc.add_paragraph()
meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = meta.add_run('Структура · UI/UX · Бизнес-ревью · Конкурентный анализ · План развития')
run.font.size = Pt(11)
run.font.color.rgb = RGBColor(0x4a, 0x55, 0x68)

doc.add_paragraph()
date_p = doc.add_paragraph()
date_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = date_p.add_run('Июнь 2026')
run.font.size = Pt(12)
run.font.color.rgb = RGBColor(0x88, 0x92, 0xa4)

repo = doc.add_paragraph()
repo.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = repo.add_run('github.com/altercode-dev/kratkoai')
run.font.size = Pt(10)
run.font.color.rgb = RGBColor(0x00, 0xe5, 0xff)

doc.add_page_break()

# ═══════════════════════════════════════════════════════
#  TABLE OF CONTENTS (manual)
# ═══════════════════════════════════════════════════════
doc.add_heading('Содержание', level=1)
toc_items = [
    'Часть 1: Структура проекта',
    '  1.1 Архитектура',
    '  1.2 Tech Stack',
    '  1.3 API Endpoints',
    '  1.4 Модель данных (KV)',
    '  1.5 Аутентификация и multi-tenancy',
    '  1.6 Внешние интеграции',
    '  1.7 Конфигурация и переменные окружения',
    '  1.8 Обработка ошибок',
    '  1.9 Деплой',
    'Часть 2: UI/UX Анализ',
    '  2.1 Сильные стороны',
    '  2.2 Критические проблемы',
    '  2.3 Анализ доступности',
    '  2.4 Анализ пользовательских потоков',
    '  2.5 Отсутствующие паттерны',
    'Часть 3: Бизнес-ревью',
    '  3.1 Позиционирование',
    '  3.2 Конкурентный ландшафт',
    '  3.3 Рыночные возможности',
    '  3.4 Финансовая модель',
    '  3.5 SWOT-анализ',
    'Часть 4: План развития',
    '  4.1 Фаза 1: Критические исправления',
    '  4.2 Фаза 2: Ядро продукта',
    '  4.3 Фаза 3: Масштабирование',
    '  4.4 Фаза 4: Рост',
    'Часть 5: Приоритеты по ролям',
]
for item in toc_items:
    p = doc.add_paragraph()
    run = p.add_run(item)
    run.font.size = Pt(11)
    if not item.startswith('  '):
        run.bold = True

doc.add_page_break()

# ═══════════════════════════════════════════════════════
#  PART 1: PROJECT STRUCTURE
# ═══════════════════════════════════════════════════════
doc.add_heading('Часть 1: Структура проекта', level=1)

doc.add_heading('1.1 Архитектура', level=2)
doc.add_paragraph(
    'KratkoAI — AI-powered Telegram support chatbot с веб-дашбордом для '
    'клиентской поддержки. Бэкенд работает как Cloudflare Worker, '
    'получает Telegram updates через webhook, обрабатывает их с помощью AI '
    '(OpenRouter API) и предоставляет REST API для фронтенда.'
)

doc.add_paragraph('Структура репозитория:')
add_table(doc,
    ['Путь', 'Назначение'],
    [
        ['kratkoai-bot/src/index.ts', 'Весь бэкенд в одном файле (1065 строк): роутинг, auth, webhook, AI, KV, REST API'],
        ['kratkoai-bot/public/', 'Статический дашборд (legacy версия)'],
        ['kratkoai-bot/wrangler.jsonc', 'Конфигурация Cloudflare Workers деплоя'],
        ['frontend/index.html', 'Активный фронтенд — vanilla HTML/CSS/JS SPA (2913 строки)'],
        ['frontend/api.js', 'API-клиент модуль (887 строк): retry, polling, events, JWT'],
        ['my-clerk-app/', 'Запланированный Next.js rewrite (пустой — нет исходников)'],
    ],
    col_widths=[6, 12]
)

doc.add_heading('1.2 Tech Stack', level=2)
add_table(doc,
    ['Компонент', 'Технология', 'Детали'],
    [
        ['Runtime', 'Cloudflare Workers', 'V8 isolates, совместимость с Node.js'],
        ['Язык', 'TypeScript', 'Strict mode, ES2024 target'],
        ['База данных', 'Cloudflare KV', 'Key-value хранилище с TTL'],
        ['AI', 'OpenRouter API', 'Модель: openrouter/free (бесплатный tier)'],
        ['Auth', 'Clerk', 'JWT verification, multi-organization'],
        ['Telegram', 'Bot API', 'Webhook-based message relay'],
        ['Frontend', 'Vanilla JS', 'CSS Custom Properties, ES2020+'],
        ['Шрифты', 'Google Fonts', 'JetBrains Mono, Unbounded, Manrope'],
        ['Тесты', 'Vitest', '@cloudflare/vitest-pool-workers'],
        ['Деплой', 'Wrangler', 'wrangler deploy'],
    ],
    col_widths=[4, 4, 10]
)

doc.add_heading('1.3 API Endpoints', level=2)
doc.add_paragraph('Бэкенд предоставляет 15 API endpoints:')

doc.add_heading('Неаутентифицированные', level=3)
add_table(doc,
    ['Метод', 'Путь', 'Описание'],
    [
        ['GET/HEAD', '/webhook, /api/webhook', 'Верификация Telegram webhook'],
        ['POST', '/webhook, /api/webhook', 'Получение Telegram updates'],
        ['OPTIONS', '*', 'CORS preflight'],
    ],
    col_widths=[3, 6, 9]
)

doc.add_heading('Аутентифицированные (требуют Clerk JWT)', level=3)
add_table(doc,
    ['Метод', 'Путь', 'Описание'],
    [
        ['GET', '/api/history', 'Список чатов организации'],
        ['POST', '/api/send', 'Отправка ответа менеджера через Telegram'],
        ['GET', '/api/stream', 'Поллинг: возвращает lastUpdate timestamp'],
        ['GET', '/api/stats', 'Агрегированная статистика дашборда'],
        ['POST', '/api/chat/:id/status', 'Изменение статуса тикета'],
        ['POST', '/api/chat/:id/regenerate', 'Повторная генерация AI-ответа'],
        ['POST', '/api/knowledge', 'Загрузка/обновление базы знаний (макс. 200K символов)'],
        ['GET', '/api/knowledge', 'Получение текущей базы знаний'],
        ['POST', '/api/bot/connect', 'Подключение Telegram-бота к организации'],
        ['POST', '/api/bot/disconnect', 'Отключение бота'],
        ['GET', '/api/bot/status', 'Проверка статуса подключения бота'],
    ],
    col_widths=[3, 6, 9]
)

doc.add_heading('1.4 Модель данных (KV)', level=2)
doc.add_paragraph('Данные хранятся в Cloudflare KV с namespace MESSAGES_DB. Все ключи префиксованы orgId для multi-tenancy.')

add_table(doc,
    ['KV Key Pattern', 'Тип', 'TTL', 'Назначение'],
    [
        ['chat:{orgId}:{chatId}', 'JSON (Chat)', '30 дней', 'Запись чата с сообщениями'],
        ['__index__:{orgId}', 'JSON (KVIndex)', 'Без TTL', 'Индекс ID чатов организации'],
        ['__last_update__:{orgId}', 'String (epoch ms)', 'Без TTL', 'Время последнего обновления (поллинг)'],
        ['__knowledge__:{orgId}', 'String (text)', 'Без TTL', 'База знаний компании'],
        ['__knowledge_updated__:{orgId}', 'String (epoch ms)', 'Без TTL', 'Время обновления KB'],
        ['bot:{orgId}', 'String (token)', 'Без TTL', 'Токен бота, привязанный к org'],
        ['bot_token_index:{token}', 'String (orgId)', 'Без TTL', 'Обратный индекс: token → org'],
    ],
    col_widths=[5, 3, 2.5, 7.5]
)

doc.add_paragraph('Модель Chat:')
add_table(doc,
    ['Поле', 'Тип', 'Описание'],
    [
        ['id', 'string', 'String(chatId)'],
        ['chatId', 'number', 'Telegram chat ID'],
        ['orgId', 'string', 'Tenant namespace (Clerk org ID)'],
        ['senderName', 'string', '"First Last" или "Unknown"'],
        ['senderUsername', 'string', 'Telegram @username'],
        ['status', 'enum', '"new" | "processing" | "resolved" | "closed" | "escalated"'],
        ['priority', 'enum', '"P1" | "P2" | "P3"'],
        ['category', 'string', '"Return" | "Shipping" | "Setup" | "Repair" | "Billing" | "Other"'],
        ['messages', 'ChatMessage[]', 'Массив сообщений'],
        ['createdAt', 'number', 'Epoch milliseconds'],
        ['updatedAt', 'number', 'Epoch milliseconds'],
        ['slaMinutes', 'number', 'P1=30, P2=120, P3=480'],
    ],
    col_widths=[4, 3, 11]
)

doc.add_heading('1.5 Аутентификация и multi-tenancy', level=2)
doc.add_paragraph(
    'Аутентификация через Clerk JWT. Токен проверяется библиотекой jose '
    'против JWKS endpoint Clerk. orgId извлекается из JWT claims '
    '(org_id → organization_id → orgId → o.id → fallback user:{sub}).'
)
doc.add_paragraph(
    'Изоляция тенантов: все KV ключи префиксованы orgId + дополнительная '
    'проверка chat.orgId === auth.orgId. Cross-tenant доступ возвращает 404 '
    '(не 403) для предотвращения enumeration атак.'
)

doc.add_heading('1.6 Внешние интеграции', level=2)

doc.add_heading('Telegram Bot API', level=3)
add_table(doc,
    ['Endpoint', 'Вызывается из', 'Назначение'],
    [
        ['sendMessage', 'handleSend()', 'Отправка ответа менеджера пользователю'],
        ['getMe', 'handleBotConnect(), handleBotStatus()', 'Валидация токена, получение info бота'],
        ['setWebhook', 'handleBotConnect()', 'Регистрация webhook URL'],
        ['deleteWebhook', 'handleBotDisconnect()', 'Удаление webhook'],
    ],
    col_widths=[4, 5, 9]
)

doc.add_heading('OpenRouter AI API', level=3)
doc.add_paragraph(
    'Endpoint: POST https://openrouter.ai/api/v1/chat/completions\n'
    'Модель: openrouter/free (бесплатный tier)\n'
    'Timeout: 20 секунд\n'
    'Системный промпт instructs AI: act as support manager, use ONLY knowledge base, '
    'respond in user language, categorize (Return/Shipping/Setup/Repair/Billing/Other), '
    'assign priority (P1/P2/P3), provide confidence 0-100.\n'
    'Fallback: regex-based urgency detection при недоступности AI.'
)

doc.add_heading('1.7 Конфигурация', level=2)
add_table(doc,
    ['Переменная', 'Обязательна', 'Назначение'],
    [
        ['TELEGRAM_TOKEN', 'Да (fallback)', 'Токен Telegram-бота по умолчанию'],
        ['OPENROUTER_API_KEY', 'Да', 'API ключ для AI инференса'],
        ['CLERK_ISSUER', 'Да', 'Expected JWT issuer для Clerk'],
        ['CLERK_JWKS_URL', 'Да', 'Clerk JWKS endpoint для JWT verification'],
        ['PUBLIC_WEBHOOK_URL', 'Опционально', 'Публичный URL для Telegram webhook'],
    ],
    col_widths=[5, 3, 10]
)

doc.add_paragraph('Hardcoded constants:')
add_table(doc,
    ['Константа', 'Значение', 'Назначение'],
    [
        ['SLA_MAP.P1', '30 минут', 'SLA для urgent/critical тикетов'],
        ['SLA_MAP.P2', '120 минут', 'SLA для normal тикетов'],
        ['SLA_MAP.P3', '480 минут', 'SLA для non-urgent тикетов'],
        ['TTL_SECONDS', '2,592,000 (30 дней)', 'KV TTL для записей чатов'],
        ['MAX_CHATS', '500', 'Максимум чатов на организацию'],
    ],
    col_widths=[4, 4, 10]
)

doc.add_heading('1.8 Обработка ошибок', level=2)
add_table(doc,
    ['HTTP Code', 'Значение', 'Поведение'],
    [
        ['200', 'Успех', ''],
        ['204', 'CORS preflight', ''],
        ['400', 'Validation error', 'Невалидный body, status, chatId'],
        ['401', 'Unauthorized', 'Отсутствующий/невалидный/просроченный JWT'],
        ['404', 'Not found', 'Чат не найден или cross-tenant доступ'],
        ['405', 'Method not allowed', 'GET на webhook endpoint'],
        ['409', 'Conflict', 'Bot token уже привязан к другой org'],
        ['413', 'Too large', 'Knowledge base > 200K символов'],
        ['502', 'Upstream failure', 'Telegram API недоступен'],
        ['503', 'Propagation race', 'KV replication delay / нет tenant binding'],
    ],
    col_widths=[3, 4, 11]
)

doc.add_heading('1.9 Деплой', level=2)
doc.add_paragraph(
    'Worker: kratkoai-bot.vladobot20006.workers.dev\n'
    'Deploy: wrangler deploy\n'
    'Dev: wrangler dev\n'
    'KV Namespace: MESSAGES_DB (f46ce94e24ba4295a15e3097571fe3c0)\n'
    'Static Assets: ./public/ directory\n'
    'Observability: enabled\n'
    'Node.js compat: enabled'
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════
#  PART 2: UI/UX ANALYSIS
# ═══════════════════════════════════════════════════════
doc.add_heading('Часть 2: UI/UX Анализ', level=1)

doc.add_heading('2.1 Сильные стороны', level=2)
add_table(doc,
    ['Аспект', 'Оценка', 'Описание'],
    [
        ['Тёмная тема', 'Отлично', '3 уровня поверхностей (#0a0c10 → #111318 → #181c24), семантические цвета, noise texture overlay'],
        ['3-колоночный layout', 'Отлично', '300px sidebar | 1fr center | 340px right — максимальная информативность'],
        ['AI-панель', 'Отлично', 'Интуитивный workflow: review → edit → send. Cyan accent border, confidence badge'],
        ['Аутентификация', 'Хорошо', 'Triple CDN fallback (jsdelivr → unpkg → skypack), role-based access, debug messaging'],
        ['Анимации', 'Хорошо', 'Pulse для live indicator, spring для toasts, каскадные fadeUp для sidebar секций'],
        ['Иконки', 'Хорошо', 'Consistent inline SVG, stroke-based 24x24, Telegram icon узнаваем'],
        ['Bot connection flow', 'Отлично', 'Multi-step: token → webhook → verification с diagnostic tools'],
    ],
    col_widths=[4, 3, 11]
)

doc.add_heading('2.2 Критические проблемы', level=2)

add_table(doc,
    ['Проблема', 'Серьёзность', 'Описание', 'Влияние'],
    [
        ['Настройки нерабочие', 'Критично', 'Все тоглы и инпуты — cosmetic, не сохраняются', 'Потеря доверия пользователя'],
        ['Нет доступности', 'Критично', 'WCAG 2.1 Level A: 0 tabindex, 0 ARIA, 0 keyboard nav', 'Невозможность использования скринридерами'],
        ['Нет адаптивности', 'Критично', '0 @media запросов, фиксированная 3-колоночная сетка', 'Desktop-only, нет mobile/tablet'],
        ['Мёртвые UI-элементы', 'Высоко', '"Add Client" → "Not available yet", CSAT "N/A"', 'Отталкивает пользователей'],
        ['Нет skeleton loading', 'Средне', 'Все loading states — текст "Loading..."', 'Худшее perceived performance'],
        ['Контраст текста', 'Высоко', '--text3 (#4a5568) не проходит WCAG AA (~2.6:1)', '30-40% текста плохо читаемы'],
        ['Нет confirmation', 'Высоко', 'Отправка сообщения одним кликом без подтверждения', 'Риск случайной отправки'],
        ['Нет auto-scroll', 'Средне', 'Длинные диалоги — пользователь не видит новые сообщения', 'Ухудшение UX'],
        ['Toast перезапись', 'Средне', 'Один toast, нет очереди, нет close кнопки, иконка всегда ✓', 'Потеря уведомлений'],
        ['5 стилей кнопок', 'Средне', 'btn, btn-primary, btn-outline, client-btn, modal-btn', 'Непоследовательность'],
    ],
    col_widths=[4, 2.5, 6, 5.5]
)

doc.add_heading('2.3 Анализ доступности (WCAG 2.1)', level=2)

doc.add_paragraph('Контрастность цветов:')
add_table(doc,
    ['Элемент', 'Foreground', 'Background', 'Соотношение', 'WCAG'],
    [
        ['Body text', '#e8eaf2', '#0a0c10', '~15.2:1', 'AAA ✓'],
        ['Secondary text', '#8892a4', '#111318', '~5.3:1', 'AA ✓'],
        ['Muted text (--text3)', '#4a5568', '#0a0c10', '~2.6:1', 'FAIL ✗'],
        ['Muted on surface', '#4a5568', '#111318', '~3.0:1', 'FAIL ✗'],
        ['Stat labels (9px)', '#4a5568', '#181c24', '~2.3:1', 'FAIL ✗'],
        ['Cyan accent', '#00e5ff', '#0a0c10', '~11.4:1', 'AAA ✓'],
    ],
    col_widths=[4, 3, 3, 3, 3]
)

doc.add_paragraph()
add_table(doc,
    ['Категория', 'Оценка (1-10)', 'Комментарий'],
    [
        ['Semantic HTML', '3/10', 'div-based интерфейс, minimal native elements'],
        ['ARIA Usage', '1/10', '0 ARIA attributes на 2913 строках'],
        ['Keyboard Navigation', '2/10', '0 tabindex, 0 keyboard handlers (кроме Enter на invite)'],
        ['Color Contrast', '5/10', 'Основной текст OK, muted text FAIL'],
        ['Screen Reader', '2/10', 'Нет landmark regions, live regions, skip nav'],
        ['Общий балл', '2.5/10', 'Провал WCAG 2.1 Level A'],
    ],
    col_widths=[5, 3, 10]
)

doc.add_heading('2.4 Анализ пользовательских потоков', level=2)

doc.add_heading('Sign-in flow', level=3)
doc.add_paragraph(
    '1. Пользователь видит auth overlay с логотипом и Clerk sign-in widget.\n'
    '2. Clerk SDK загружается с CDN (triple fallback).\n'
    '3. Если mount не работает после 5 retries — redirect на Clerk hosted sign-in.\n'
    '4. После sign-in overlay исчезает, дашборд загружается.\n'
    'Оценка: Устойчивый, но нет loading indicator кроме текста.'
)

doc.add_heading('Chat viewing & replying flow', level=3)
doc.add_paragraph(
    '1. Клик по тикету в left sidebar → conversation + AI suggestion загружаются.\n'
    '2. Review AI suggestion в нижней панели.\n'
    '3. Edit → textarea → "Save & Send" или просто "Send via Telegram".\n'
    '4. Optionally "Regenerate" для нового AI-ответа.\n'
    'Оценка: Чёткий и линейный, но нет confirmation dialog и auto-scroll.'
)

doc.add_heading('Settings management flow', level=3)
doc.add_paragraph(
    'КРИТИЧЕСКАЯ ПРОБЛЕМА:\n'
    '1. Все тоглы toggles — purely visual, не сохраняют состояние.\n'
    '2. Инпуты с hardcoded defaults — изменения теряются при переключении вкладок.\n'
    '3. Единственное рабочее действие — "Save Knowledge Base".\n'
    '4. Bot connection flow — functional (multi-step).\n'
    '5. Team management — delegated to Clerk Organizations.\n'
    'Оценка: Создаёт впечатление конфигурируемости, но ломает доверие.'
)

doc.add_heading('2.5 Отсутствующие паттерны', level=2)
missing = [
    'Command Palette / Spotlight Search (Ctrl+K)',
    'Keyboard Shortcuts (1-5 для фильтров, R для reply, E для edit)',
    'Skeleton/Placeholder Loading',
    'Real-time Presence (кто просматривает тикет)',
    'Drag-and-drop (ticket reordering, priority)',
    'Infinite Scroll (вместо фиксированного limit=50)',
    'Toast Queue (стек уведомлений)',
    'Undo/Redo (особенно для send actions)',
    'Dark/Light Theme Toggle',
    'Date Range Picker (вместо Day/Week/Month)',
    'Ticket Merge/Split',
    'Canned Responses / Templates',
    'Internal Notes (visible only to managers)',
    'Tagging System (custom labels)',
    'Loading spinners / progress indicators',
]
for item in missing:
    add_bullet(doc, item)

doc.add_page_break()

# ═══════════════════════════════════════════════════════
#  PART 3: BUSINESS REVIEW
# ═══════════════════════════════════════════════════════
doc.add_heading('Часть 3: Бизнес-ревью', level=1)

doc.add_heading('3.1 Позиционирование', level=2)
doc.add_paragraph(
    'KratkoAI = AI-powered Telegram support bot с веб-дашбордом для '
    'малых команд поддержки.\n\n'
    'Уникальное ценностное предложение: AI-ассистент для поддержки + '
    'Telegram бот + веб-дашборд + доступная цена.\n\n'
    'Целевая аудитория: SMB компании (5-50 сотрудников), которые '
    'используют Telegram для клиентской поддержки и хотят автоматизировать '
    'обработку обращений с помощью AI.'
)

doc.add_heading('3.2 Конкурентный ландшафт', level=2)
doc.add_paragraph('Проанализировано 12 конкурентов:')

add_table(doc,
    ['Конкурент', 'AI-First', 'Telegram', 'Dashboard', 'Цена (вход)', 'Целевая аудитория'],
    [
        ['GPTBots.ai', 'Да', 'Нет', 'Да', '$0 → $649/мес', 'Enterprise teams'],
        ['Botpress', 'Да', 'Нет', 'Да', '$495/мес', 'Developers, enterprises'],
        ['Flozic.ai', 'Да', 'Да', 'Да', '$0 → $19/мес', 'SMB, e-commerce'],
        ['Teleform', 'Нет', 'Да', 'Да', '$0 → $5.99/мес', 'Small biz, marketers'],
        ['SendPulse', 'Нет', 'Нет', 'Да', '$0 → $9.60/мес', 'Marketers, SMB'],
        ['SYNTX AI', 'Да', 'Да', 'Да', 'Free tier', 'Content creators'],
        ['HoneyChat', 'Да', 'Да', 'Да', '$4.99/мес', 'Consumer, companion'],
        ['Jadve AI', 'Да', 'Да', 'Да', 'Free tier', 'Power users'],
        ['BotRun', 'Да', 'Да', 'Нет', 'Unknown', 'Non-technical'],
        ['Chatfuel', 'Нет', 'Нет', 'Да', '~$15/мес', 'SMB, e-commerce'],
        ['ManyChat', 'Нет', 'Нет', 'Да', '$0 → $15/мес', 'Marketers'],
        ['KratkoAI', 'Да', 'Да', 'Да', '?', 'SMB поддержка'],
    ],
    col_widths=[3, 2, 2, 2, 3, 5]
)

doc.add_heading('3.3 Рыночные возможности', level=2)
opportunities = [
    'Нет доминирующего "personal AI assistant" продукта на Telegram — HoneyChat = компаньон, Jadve = тонкая обёртка. Полнофункциональный ассистент с dashboard и productivity features не представлен.',
    'Прайсинг-лакуна — Enterprise ($495-649/мес) vs Consumer ($5-10/мес). Mid-tier продукт ($9.99-19.99/мес) с реальным AI + dashboard не занят.',
    'Нет конкурента,.combine: AI assistant + Telegram bot + Web dashboard + Content generation + Memory + Доступная цена.',
    'Рынок AI chatbot: $19.6B к 2028 (31% CAGR). Telegram: 10M+ ботов. 29% потребителей предпочитают messaging для связи с бизнесом.',
]
for opp in opportunities:
    add_bullet(doc, opp)

doc.add_heading('3.4 Финансовая модель (рекомендация)', level=2)
add_table(doc,
    ['План', 'Цена', 'Лимиты', 'Целевая аудитория'],
    [
        ['Free', '$0', '50 сообщений/день, 1 бот, базовые AI функции', 'Trial, personal use'],
        ['Pro', '$9.99/мес', 'Безлимит, 3 бота, все AI-модели, analytics', 'Индивидуальные предприниматели'],
        ['Business', '$19.99/мес', 'Безлимит, 10 ботов, team (5 чел.), priority support', 'Малые команды поддержки'],
        ['Enterprise', 'Custom', 'Unlimited, API access, SLA, dedicated support', 'Крупные компании'],
    ],
    col_widths=[3, 3, 7, 5]
)

doc.add_heading('3.5 SWOT-анализ', level=2)

doc.add_heading('Сильные стороны (Strengths)', level=3)
for s in [
    'Уникальная ниша (AI support + Telegram + dashboard)',
    'Низкие инфраструктурные расходы (Cloudflare Workers + KV = ~$0-5/мес)',
    'Простота развертывания (один webhook, одна команда деплоя)',
    'Multi-tenancy из коробки (Clerk organizations)',
    'Современный стек (TypeScript, Cloudflare edge computing)',
    'AI-in-the-loop workflow (auto-categorization, suggested replies)',
]:
    add_bullet(doc, s)

doc.add_heading('Слабые стороны (Weaknesses)', level=3)
for w in [
    'Монолитный код (1065 строк бэкенд, 2913 строк фронтенд)',
    'Нет тестов (placeholder тесты)',
    'AI модель openrouter/free — нестабильная, без гарантий',
    'Нет платёжной системы',
    'KV TTL 30 дней — данные теряются',
    'Лимит 500 чатов на организацию',
    'Нет rate limiting',
    'Desktop-only фронтенд',
    'Нерабочие настройки',
]:
    add_bullet(doc, w)

doc.add_heading('Возможности (Opportunities)', level=3)
for o in [
    'Растущий рынок AI chatbot ($19.6B к 2028)',
    'Прайсинг-лакуна в mid-tier сегменте',
    'Multi-model AI (GPT-4o, Claude, DeepSeek) как feature',
    'RAG pipeline для enterprise knowledge bases',
    'Multi-channel расширение (WhatsApp, Email, Instagram)',
    'Marketplace интеграций (CRM, Helpdesk)',
    'Self-hosted опция для enterprise',
]:
    add_bullet(doc, o)

doc.add_heading('Угрозы (Threats)', level=3)
for t in [
    'Крупные конкуренты (GPTBots, Botpress, ManyChat) с большими бюджетами',
    'Telegram может изменить Bot API политики',
    'AI API pricing может измениться (OpenRouter)',
    'Клиенты могут перейти на self-hosted AI (local LLM)',
    'Compliance требования (SOC 2, GDPR) могут ограничить рост',
]:
    add_bullet(doc, t)

doc.add_page_break()

# ═══════════════════════════════════════════════════════
#  PART 4: DEVELOPMENT PLAN
# ═══════════════════════════════════════════════════════
doc.add_heading('Часть 4: План развития', level=1)

# ── Phase 1 ──
doc.add_heading('4.1 Фаза 1: Критические исправления (0-2 недели)', level=2)

doc.add_heading('Backend', level=3)
add_table(doc,
    ['#', 'Задача', 'Приоритет', 'Описание'],
    [
        ['B1', 'Разбить index.ts на модули', 'P0', 'handlers/, ai/, db/, auth/ — 1065 строк в одном файле невозможно поддерживать'],
        ['B2', 'Добавить rate limiting', 'P0', 'Нет защиты от abuse, любой может ддосить API'],
        ['B3', 'Исправить AI fallback chain', 'P0', 'openrouter/free нестабильный, добавить primary + fallback models'],
        ['B4', 'Увеличить TTL чатов', 'P0', '30 дней = потеря данных клиентов'],
        ['B5', 'Написать тесты', 'P0', 'Сейчас placeholder "Hello World", каждый деплой = риск'],
        ['B6', 'Добавить /api/me endpoint', 'P0', 'Фронтенд его ожидает (пустая папка app/api/me/)'],
    ],
    col_widths=[1, 5, 2, 10]
)

doc.add_heading('Frontend', level=3)
add_table(doc,
    ['#', 'Задача', 'Приоритет', 'Описание'],
    [
        ['F1', 'Сделать настройки рабочими', 'P0', 'Persist в localStorage + sync с backend'],
        ['F2', 'Убрать мёртвые UI элементы', 'P0', '"Add Client", CSAT "N/A" — скрыть/удалить'],
        ['F3', 'Исправить контраст --text3', 'P0', '#4a5568 → минимум #6b7a90 для WCAG AA'],
        ['F4', 'Confirmation перед отправкой', 'P0', '"Are you sure?" перед handleSend()'],
        ['F5', 'Auto-scroll к последнему сообщению', 'P0', 'scrollIntoView() после рендера'],
        ['F6', 'Toast: очередь + иконки + close', 'P1', 'Toast queue, contextual icons, close button'],
    ],
    col_widths=[1, 5, 2, 10]
)

# ── Phase 2 ──
doc.add_heading('4.2 Фаза 2: Ядро продукта (2-6 недель)', level=2)

doc.add_heading('Backend', level=3)
add_table(doc,
    ['#', 'Задача', 'Приоритет', 'Описание'],
    [
        ['B7', 'WebSocket вместо polling', 'P1', 'Сейчас 3-сек polling, нужен real-time'],
        ['B8', 'Cursor-based pagination', 'P1', 'Вместо фиксированного limit=50'],
        ['B9', 'Multi-model AI support', 'P2', 'GPT-4o, Claude, DeepSeek — выбор модели'],
        ['B10', 'Knowledge Base v2: chunking', 'P2', 'RAG pipeline вместо raw text blob'],
    ],
    col_widths=[1, 5, 2, 10]
)

doc.add_heading('Frontend', level=3)
add_table(doc,
    ['#', 'Задача', 'Приоритет', 'Описание'],
    [
        ['F7', 'Skeleton loading screens', 'P1', 'Shimmer placeholder вместо "Loading..."'],
        ['F8', 'Loading spinner при отправке', 'P1', 'Вместо opacity: 0.5'],
        ['F9', 'Стандартизация кнопок', 'P1', '2-3 варианта вместо 5'],
        ['F10', 'ARIA + tabindex + keyboard nav', 'P1', 'Базовая доступность'],
        ['F11', 'Адаптивность (@media)', 'P1', '1024px tablet, 768px mobile breakpoints'],
        ['F12', 'Dark/Light toggle', 'P2', 'CSS custom properties + system preference'],
        ['F13', 'Command Palette (Ctrl+K)', 'P2', 'Поиск + действия + навигация'],
        ['F14', 'Keyboard shortcuts', 'P2', '1-5 фильтры, R reply, E edit, Esc close'],
        ['F15', 'Infinite Scroll', 'P2', 'Вместо фиксированного limit=50'],
        ['F16', 'Canned Responses', 'P1', 'Шаблоны ответов для агентов'],
        ['F17', 'Internal Notes', 'P1', 'Видимые только менеджерам'],
        ['F18', 'Ticket Tags', 'P1', 'Произвольные лейблы'],
    ],
    col_widths=[1, 5, 2, 10]
)

# ── Phase 3 ──
doc.add_heading('4.3 Фаза 3: Масштабирование (6-12 недель)', level=2)

doc.add_heading('Backend', level=3)
add_table(doc,
    ['#', 'Задача', 'Приоритет', 'Описание'],
    [
        ['B11', 'CSAT collection', 'P1', 'Автоматический опрос после решения'],
        ['B12', 'SLA tracking', 'P1', 'Таймеры, эскалация, уведомления'],
        ['B13', 'RAG pipeline (embeddings)', 'P1', 'Chunking + vector search вместо raw text'],
        ['B14', 'Multi-channel: WhatsApp, Email', 'P2', 'Помимо Telegram'],
        ['B15', 'Workflow Automation', 'P2', 'Триггеры, условия, действия'],
        ['B16', 'API v2 + WebSocket', 'П1', 'REST + real-time events'],
        ['B17', 'Webhooks (outbound)', 'P2', 'Отправка событий во внешние системы'],
        ['B18', 'Integrations: CRM, Helpdesk', 'P2', 'HubSpot, AmoCRM, Zendesk'],
    ],
    col_widths=[1, 5, 2, 10]
)

doc.add_heading('Frontend', level=3)
add_table(doc,
    ['#', 'Задача', 'Приоритет', 'Описание'],
    [
        ['F19', 'Real-time presence', 'P2', 'Кто просматривает тикет'],
        ['F20', 'Drag-and-drop', 'P3', 'Смена статуса/приоритета'],
        ['F21', 'Typing indicator', 'P2', 'При генерации AI-ответа'],
        ['F22', 'Custom Views (saved filters)', 'P2', 'Как в Zendesk'],
        ['F23', 'Macros', 'P2', 'Комбинации действий'],
        ['F24', 'Kanban View', 'P2', 'Column-based drag-and-drop'],
        ['F25', 'Date Range Picker', 'P2', 'Кастомный период для analytics'],
        ['F26', 'Localization (RU, EN, TR)', 'P2', 'Интернационализация'],
    ],
    col_widths=[1, 5, 2, 10]
)

# ── Phase 4 ──
doc.add_heading('4.4 Фаза 4: Рост (12+ недель)', level=2)
add_table(doc,
    ['#', 'Задача', 'Категория', 'Описание'],
    [
        ['4.1', 'A/B testing framework', 'Бизнес', 'Тестирование гипотез'],
        ['4.2', 'Referral program', 'Бизнес', 'Привлечение через рекомендации'],
        ['4.3', 'Content marketing', 'Маркетинг', 'Blog, YouTube, Telegram channel'],
        ['4.4', 'Community', 'Маркетинг', 'Discord/Telegram community'],
        ['4.5', 'SOC 2 Type II', 'Enterprise', 'Compliance для крупных клиентов'],
        ['4.6', 'GDPR/CCPA', 'Enterprise', 'Data privacy compliance'],
        ['4.7', 'Self-hosted (Docker)', 'Enterprise', 'On-premise деплой'],
        ['4.8', 'Mobile apps (React Native)', 'Продукт', 'iOS + Android'],
        ['4.9', 'Voice messages support', 'Функционал', 'Аудио-сообщения'],
        ['4.10', 'AI model fine-tuning', 'Функционал', 'Кастомизация на данных клиента'],
    ],
    col_widths=[1, 5, 3, 9]
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════
#  PART 5: PRIORITIES BY ROLE
# ═══════════════════════════════════════════════════════
doc.add_heading('Часть 5: Приоритеты по ролям', level=1)

doc.add_heading('Backend (разработчик 1)', level=2)

doc.add_heading('СЕЙЧАС — P0 (неделя 1-2)', level=3)
add_table(doc,
    ['#', 'Задача', 'Почему сейчас'],
    [
        ['B1', 'Рефакторинг index.ts на модули', '1065 строк в одном файле = невозможно поддерживать'],
        ['B5', 'Написать тесты', 'Без тестов каждый деплой = риск сломать'],
        ['B3', 'AI fallback chain', 'Если free model лежит — весь бот не работает'],
    ],
    col_widths=[1, 6, 11]
)

doc.add_heading('СЕЙЧАС — P1 (неделя 2-4)', level=3)
add_table(doc,
    ['#', 'Задача', 'Когда'],
    [
        ['B4', 'Увеличить TTL чатов', 'Неделя 3'],
        ['B6', 'Добавить /api/me endpoint', 'Неделя 3'],
        ['B2', 'Добавить rate limiting', 'Неделя 4'],
    ],
    col_widths=[1, 6, 11]
)

doc.add_heading('ПЕРСПЕКТИВА (месяц 2-3)', level=3)
add_table(doc,
    ['#', 'Задача', 'Когда'],
    [
        ['B7', 'WebSocket вместо polling', 'Фаза 2'],
        ['B8', 'Cursor-based pagination', 'Фаза 2'],
        ['B9', 'Multi-model AI', 'Фаза 3'],
        ['B10', 'RAG pipeline', 'Фаза 3'],
        ['B11-B12', 'CSAT + SLA tracking', 'Фаза 3'],
        ['B13-B18', 'Multi-channel, Webhooks, Integrations', 'Фаза 3-4'],
    ],
    col_widths=[2, 6, 10]
)

doc.add_heading('Frontend (разработчик 2)', level=2)

doc.add_heading('СЕЙЧАС — P0 (неделя 1-2)', level=3)
add_table(doc,
    ['#', 'Задача', 'Почему сейчас'],
    [
        ['F1', 'Сделать настройки рабочими', 'Пользователь меняет → сбрасывается → теряет доверие'],
        ['F2', 'Убрать мёртвые UI элементы', '"Not available yet" отталкивает'],
        ['F3', 'Исправить контраст --text3', '~30% текста не проходит WCAG AA'],
    ],
    col_widths=[1, 6, 11]
)

doc.add_heading('СЕЙЧАС — P1 (неделя 2-4)', level=3)
add_table(doc,
    ['#', 'Задача', 'Зачем'],
    [
        ['F4', 'Confirmation перед отправкой', 'Риск случайной отправки сообщения'],
        ['F5', 'Auto-scroll', 'Длинные диалоги — не видно новые сообщения'],
        ['F6', 'Toast: очередь + иконки + close', 'Потеря уведомлений'],
        ['F7', 'Skeleton loading', 'Худшее perceived performance'],
        ['F8', 'Loading spinner при отправке', 'Непонятно, работает ли система'],
        ['F9', 'Стандартизация кнопок', '5 стилей → 2-3'],
        ['F10', 'ARIA + tabindex', 'Базовая доступность'],
    ],
    col_widths=[1, 6, 11]
)

doc.add_heading('ПЕРСПЕКТИВА (месяц 2-3)', level=3)
add_table(doc,
    ['#', 'Задача', 'Когда'],
    [
        ['F11', 'Адаптивность (@media)', 'Фаза 1-2'],
        ['F12', 'Dark/Light toggle', 'Фаза 2'],
        ['F13', 'Command Palette', 'Фаза 2'],
        ['F14', 'Keyboard shortcuts', 'Фаза 2'],
        ['F15', 'Infinite Scroll', 'Фаза 2'],
        ['F16', 'Canned Responses', 'Фаза 2'],
        ['F17', 'Internal Notes', 'Фаза 2'],
        ['F18', 'Ticket Tags', 'Фаза 2'],
        ['F19-F26', 'Real-time, Drag-drop, Kanban, i18n', 'Фаза 3'],
    ],
    col_widths=[2, 6, 10]
)

doc.add_page_break()

# ═══════════════════════════════════════════════════════
#  COMPETITIVE DETAIL
# ═══════════════════════════════════════════════════════
doc.add_heading('Приложение: Детали конкурентов', level=1)

competitors = [
    {
        'name': 'GPTBots.ai',
        'url': 'https://www.gptbots.ai',
        'category': 'Enterprise No-Code AI Agent Platform',
        'features': 'Visual drag-and-drop Agent Builder, Knowledge Base (PDF/DOC/CSV/XLS), Custom LLM (BYOK), Multi-Agent orchestration, Telegram/Discord/Slack/WhatsApp/Live Chat, SOC 2 Type II',
        'pricing': 'Free: $0 (100 credits/mo), Business: $649/mo (10K credits), Enterprise: Custom',
        'strengths': 'Most feature-rich builder, multi-LLM support, strong enterprise features',
        'weaknesses': 'Expensive for individuals, complex for simple use cases',
    },
    {
        'name': 'Botpress',
        'url': 'https://botpress.com',
        'category': 'Open-Source AI Agent Platform',
        'features': 'Visual builder for complex conversation flows, LLM integration, Knowledge base training, Database sync, API/SDK, Enterprise security',
        'pricing': 'Pay-as-you-go: Custom, Team: $495/mo (20 bots), Enterprise: Custom',
        'strengths': 'Open-source option, highly customizable, strong developer ecosystem',
        'weaknesses': 'Steep learning curve, expensive team plan',
    },
    {
        'name': 'Flozic.ai',
        'url': 'https://www.flozic.ai',
        'category': 'No-Code Telegram Bot Builder',
        'features': 'AI replies (GPT-4o, Claude 3.5, Gemini), Knowledge base grounding, 1000+ app integrations, Visual workflow builder, Intent/language detection, Human handoff, SOC 2, GDPR, CCPA',
        'pricing': 'Free: 1000 events/mo, Paid: From $19/mo',
        'strengths': 'Strong AI integration, affordable, 5-min setup, excellent Telegram focus',
        'weaknesses': 'Limited to Telegram/WhatsApp ecosystem, smaller brand recognition',
    },
    {
        'name': 'Teleform',
        'url': 'https://www.teleform.io',
        'category': 'Telegram-First Chatbot Builder',
        'features': 'Fast no-code bot creation, Human switching, Analytics dashboard, Targeted broadcasts, Auto-labeling',
        'pricing': 'Free: 30 conversions/mo, Pro: $5.99/mo, Premium: $9.99/mo, Unlimited: $49.99/mo',
        'strengths': 'Very affordable, Telegram-native, simple to use',
        'weaknesses': 'Limited AI capabilities, no multi-channel, basic feature set',
    },
    {
        'name': 'SYNTX AI',
        'url': 'https://syntx.ai',
        'category': 'Multi-Model AI Platform',
        'features': '90+ AI models, Text/image/video/music generation, Telegram bot + web app, ChatGPT/Sora/Suno integration',
        'pricing': 'Free: 5 tokens, Pro plans monthly/annual, Enterprise: 15+ subscriptions',
        'strengths': 'Multi-model (text/image/video/music), Telegram-native',
        'weaknesses': 'Token system confusing, not business-focused',
    },
    {
        'name': 'HoneyChat',
        'url': 'https://honeychat.bot',
        'category': 'AI Companion Bot',
        'features': '50+ curated characters, Long-term semantic memory (ChromaDB), Voice messages 15 languages, AI photo generation, AI video clips, Telegram + Web App sync',
        'pricing': 'Free: 20 messages/day, Paid: From $4.99/mo via Telegram Stars',
        'strengths': 'Best-in-class companion experience, memory, voice/photos',
        'weaknesses': 'Niche audience, not productivity-focused',
    },
]

for c in competitors:
    doc.add_heading(c['name'], level=3)
    doc.add_paragraph(f'URL: {c["url"]}')
    doc.add_paragraph(f'Категория: {c["category"]}')
    doc.add_paragraph(f'Фичи: {c["features"]}')
    doc.add_paragraph(f'Цены: {c["pricing"]}')
    doc.add_paragraph(f'Сильные стороны: {c["strengths"]}')
    doc.add_paragraph(f'Слабые стороны: {c["weaknesses"]}')

# ═══════════════════════════════════════════════════════
#  SAVE
# ═══════════════════════════════════════════════════════
output_path = os.path.join(os.path.dirname(__file__), 'KratkoAI_Comprehensive_Report.docx')
doc.save(output_path)
print(f'Report saved to: {output_path}')
