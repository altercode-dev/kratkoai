/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║           KratkoAI — Frontend Integration Module                ║
 * ║                   api.js  v2.0 (Chat model)                    ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  Подключение:                                                    ║
 * ║    <script src="api.js"></script>                                ║
 * ║                                                                  ║
 * ║  Настройка:                                                      ║
 * ║    KratkoAPI.init('https://your-worker.workers.dev')             ║
 * ║                                                                  ║
 * ║  Все методы возвращают Promise.                                  ║
 * ║  Формат данных описан в разделе "DATA SHAPES" ниже.              ║
 * ╚══════════════════════════════════════════════════════════════════╝
 *
 * ── DATA SHAPES ────────────────────────────────────────────────────
 *
 * Chat {
 *   id:              string        // String(chatId), e.g. "12345"
 *   chatId:          number        // Telegram chat_id (внутренний)
 *   senderName:      string        // "Mikhail V."
 *   senderUsername:  string        // "@misha" или ""
 *   status:          string        // new | processing | resolved | closed | escalated
 *   priority:        string        // P1 | P2 | P3
 *   category:        string        // Return | Shipping | Setup | Repair | Billing | Other
 *   messages:        ChatMessage[] // история сообщений
 *   createdAt:       number        // Unix ms — время создания чата
 *   updatedAt:       number        // Unix ms — время последнего изменения
 *   slaMinutes:      number        // Лимит: P1=30, P2=120, P3=480
 * }
 *
 * ChatMessage {
 *   role:           "user" | "manager"
 *   text:           string        // текст сообщения
 *   aiSuggestion?:  string        // AI-предложение (только для user)
 *   aiConfidence?:  number        // 0–100 (только для user)
 *   timestamp:      number        // Unix ms
 * }
 *
 * Stats {
 *   today:      number
 *   week:       number
 *   month:      number
 *   total:      number
 *   byStatus:   { new, processing, resolved, closed, escalated }
 *   byCategory: { Return: N, Shipping: N, ... }
 *   byPriority: { P1: N, P2: N, P3: N }
 *   slaRisk:    Array<{ id, minutesLeft, priority }>
 *   avgResponseTimeMinutes: number
 *   avgResponseTimeLabel:  string   // "12m" или "1h 23m"
 * }
 *
 * Knowledge {
 *   content:      string    // полный текст базы знаний
 *   size:         number    // кол-во символов
 *   updatedAt:    number    // Unix ms последнего обновления
 *   hasKnowledge: boolean   // загружена ли база
 * }
 */

const KratkoAPI = (() => {

  // ─── Internal state ───────────────────────────────────────────────

  let _base = '';           // URL воркера без слэша на конце
  let _lastUpdate = 0;      // timestamp последнего события с сервера
  let _pollTimer = null;    // setInterval handle
  let _listeners = {};      // { eventName: [callback, ...] }
  let _tokenGetter = null;  // async () => token string (set via setTokenGetter)

  const VALID_STATUSES = ['new', 'processing', 'resolved', 'closed', 'escalated'];

  // ─── Event emitter (внутренний) ───────────────────────────────────

  function _emit(event, data) {
    (_listeners[event] || []).forEach(fn => { try { fn(data); } catch(e) { console.error('[KratkoAPI] Listener error:', e); } });
  }

  // ─── HTTP helper ──────────────────────────────────────────────────

  // Telegram-dependent endpoints: backend has a 15s timeout and returns 502
  // on upstream failure. Treat as transient and retry with backoff.
  const _TELEGRAM_PATHS = ['/api/send', '/api/bot/connect', '/api/bot/disconnect', '/api/bot/status'];
  function _isTelegramPath(path) {
    return _TELEGRAM_PATHS.some(p => path === p || path.startsWith(p + '?'));
  }
  function _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  async function _fetchOnce(path, options) {
    const headers = { ...(options.headers || {}) };
    if (!headers['Content-Type'] && options.body) {
      headers['Content-Type'] = 'application/json';
    }

    if (_tokenGetter) {
      try {
        const token = await _tokenGetter();
        if (token) {
          headers['Authorization'] = 'Bearer ' + token;
        } else {
          console.warn('[KratkoAPI] Token getter returned null for', path);
        }
      } catch(e) {
        console.warn('[KratkoAPI] Failed to get auth token:', e.message);
      }
    }

    const { headers: _h, ...restOptions } = options;
    return fetch(_base + path, { ...restOptions, headers });
  }

  async function _request(path, options = {}) {
    if (!_base) throw new Error('KratkoAPI: вызовите init() перед использованием');

    let res = await _fetchOnce(path, options);

    // 401: refresh the Clerk JWT and retry exactly once before giving up.
    if (res.status === 401) {
      let retried = false;
      if (_tokenGetter) {
        try {
          const fresh = await _tokenGetter();
          if (fresh) {
            res = await _fetchOnce(path, options);
            retried = true;
          }
        } catch(_) { /* fall through to emit */ }
      }
      if (res.status === 401) {
        _emit('auth:required', { path, status: 401 });
        const err = await res.json().catch(() => ({ error: 'Unauthorized' }));
        throw Object.assign(new Error(err.error || 'Unauthorized (401)'), { status: 401, __auth: true });
      }
      if (retried) console.log('[KratkoAPI] Recovered after token refresh for', path);
    }

    // 502 from Telegram-dependent endpoints is transient — retry with backoff.
    if (res.status === 502 && _isTelegramPath(path)) {
      const delays = [1000, 2000, 4000];
      for (const d of delays) {
        await _sleep(d);
        res = await _fetchOnce(path, options);
        if (res.status !== 502) break;
      }
    }

    // 503 right after /api/bot/connect: KV propagation race — single 2s retry.
    if (res.status === 503 && _isTelegramPath(path)) {
      await _sleep(2000);
      res = await _fetchOnce(path, options);
    }

    // 403 may still occur for legitimate role/permission denials.
    // Cross-tenant access now returns 404 (no longer 403).
    if (res.status === 403) {
      const err = await res.json().catch(() => ({ error: 'Forbidden' }));
      _emit('forbidden', { path, status: 403, message: err.error || 'Forbidden (403)' });
      throw Object.assign(new Error(err.error || 'Forbidden (403)'), { status: 403, __forbidden: true });
    }

    if (res.status === 502) {
      const err = await res.json().catch(() => ({ error: 'Bad Gateway' }));
      throw Object.assign(new Error(err.error || 'Upstream unavailable (502)'), { status: 502, __upstream: true });
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      const msg = err.error || `HTTP ${res.status}`;
      const meta = { status: res.status };
      if (res.status === 404) meta.__notFound = true;
      if (res.status === 409) meta.__conflict = true;
      if (res.status === 413) meta.__tooLarge = true;
      throw Object.assign(new Error(msg), meta);
    }
    return res.json();
  }

  // ─── Polling loop ─────────────────────────────────────────────────

  let _consecutiveErrors = 0;  // track repeated poll failures

  async function _poll() {
    try {
      // /api/stream returns { lastUpdate } — always fetch fresh token via _request
      const streamData = await _request('/api/stream');
      const lastUpdate = streamData.lastUpdate || streamData.last_update || 0;

      if (lastUpdate > _lastUpdate) {
        console.log('[KratkoAPI] New activity detected:', lastUpdate, '(prev:', _lastUpdate, ')');
        _lastUpdate = lastUpdate;
        _consecutiveErrors = 0; // reset error counter on successful poll

        // Fetch ALL recent chats (not just "since") to avoid race conditions
        // where a message arrived between the stream check and history fetch
        const historyData = await _request('/api/history?limit=50');
        const chats = historyData.chats || historyData.tickets || [];

        if (chats.length > 0) {
          _emit('tickets:new', chats);
        }
        _emit('update', { lastUpdate });
      }

      _emit('poll:ok', {});
      _consecutiveErrors = 0;
    } catch (e) {
      _consecutiveErrors++;
      console.warn('[KratkoAPI] Poll error #' + _consecutiveErrors + ':', e.message || e);

      // Don't spam — only emit error event every 3rd failure
      if (_consecutiveErrors % 3 === 1) {
        _emit('poll:error', e);
      }

      // After 10 consecutive errors, slow down polling to avoid hammering
      if (_consecutiveErrors >= 10 && _pollTimer) {
        clearInterval(_pollTimer);
        _pollTimer = setInterval(_poll, 15000); // 15s instead of 3s
        console.warn('[KratkoAPI] Too many poll errors, slowing to 15s interval');
      }
    }
  }

  // ═════════════════════════════════════════════════════════════════
  //  PUBLIC API
  // ═════════════════════════════════════════════════════════════════

  return {

    /**
     * init(workerUrl, options?)
     * ─────────────────────────
     * Инициализирует модуль. Вызывать ОДИН раз при загрузке страницы.
     *
     * @param {string} workerUrl  — URL воркера, напр. 'https://xyz.workers.dev'
     * @param {object} [options]
     * @param {number} [options.pollInterval=3000]  — интервал поллинга, мс
     * @param {boolean} [options.autoStart=true]    — автоматически стартовать поллинг
     *
     * @returns {Promise<Stats>}  — первоначальная статистика
     *
     * @example
     * const stats = await KratkoAPI.init('https://my-worker.workers.dev');
     * console.log(stats.today); // кол-во чатов сегодня
     */
    async init(workerUrl, options = {}) {
      _base = workerUrl.replace(/\/$/, '');
      const { pollInterval = 3000, autoStart = true } = options;

      // Первоначальная загрузка
      const stats = await this.getStats();

      if (autoStart) this.startPolling(pollInterval);
      _emit('ready', { workerUrl: _base, stats });
      return stats;
    },

    /**
     * on(event, callback)
     * ────────────────────
     * Подписка на события.
     *
     * События:
     *   'ready'          — { workerUrl, stats }        — после init()
     *   'tickets:new'    — Chat[]                       — новые чаты от поллинга
     *   'update'         — { lastUpdate }               — любое изменение на сервере
     *   'poll:ok'        — {}                           — успешный цикл поллинга
     *   'poll:error'     — Error                        — ошибка сети
     *   'auth:required'  — { path, status }             — 401 получен, нужен sign-in
     *
     * @example
     * KratkoAPI.on('tickets:new', chats => {
     *   chats.forEach(c => renderChatInSidebar(c));
     *   showToast(`📩 ${chats.length} новых чата`);
     * });
     *
     * KratkoAPI.on('poll:error', () => setStatusOffline());
     * KratkoAPI.on('poll:ok',   () => setStatusOnline());
     * KratkoAPI.on('auth:required', () => showSignInOverlay());
     */
    on(event, callback) {
      if (!_listeners[event]) _listeners[event] = [];
      _listeners[event].push(callback);
    },

    /**
     * setTokenGetter(getter)
     * ────────────────────────
     * Регистрирует функцию для получения Clerk JWT-токена.
     * Модуль автоматически добавит Authorization: Bearer <token>
     * ко всем запросам к /api/*.
     *
     * @param {function} getter — async () => string|null
     *
     * @example
     * // После загрузки Clerk:
     * KratkoAPI.setTokenGetter(async () => {
     *   return window.Clerk?.session?.getToken();
     * });
     */
    setTokenGetter(getter) {
      _tokenGetter = getter;
    },

    /**
     * off(event, callback?)
     * ──────────────────────
     * Отписка. Без callback — удаляет все слушатели события.
     */
    off(event, callback) {
      if (!callback) { _listeners[event] = []; return; }
      _listeners[event] = (_listeners[event] || []).filter(fn => fn !== callback);
    },

    /**
     * startPolling(interval?)
     * ────────────────────────
     * Запускает автообновление. Вызывается автоматически из init(),
     * но можно вызвать вручную после stopPolling().
     *
     * @param {number} [interval=3000] — мс
     */
    startPolling(interval = 3000) {
      if (_pollTimer) clearInterval(_pollTimer);
      _consecutiveErrors = 0; // reset backoff on explicit start
      _pollTimer = setInterval(_poll, interval);
    },

    /**
     * stopPolling()
     * ──────────────
     * Останавливает поллинг (например, когда страница не в фокусе).
     *
     * @example
     * document.addEventListener('visibilitychange', () => {
     *   document.hidden ? KratkoAPI.stopPolling() : KratkoAPI.startPolling();
     * });
     */
    stopPolling() {
      if (_pollTimer) { clearInterval(_pollTimer); _pollTimer = null; }
    },

    // ─── Chats (was Tickets) ──────────────────────────────────────

    /**
     * getChats(filters?)
     * ──────────────────
     * Загружает список чатов. (Алиас getTickets для обратной совместимости)
     *
     * @param {object} [filters]
     * @param {number}  [filters.limit=50]    — макс. кол-во (до 100)
     * @param {number}  [filters.since]        — только новее этого timestamp ms
     * @param {string}  [filters.status]       — new | processing | resolved | closed | escalated
     * @param {number}  [filters.chatId]       — фильтр по Telegram chat_id
     *
     * @returns {Promise<Chat[]>}
     *
     * @example
     * // Все новые чаты
     * const chats = await KratkoAPI.getChats({ status: 'new' });
     *
     * // Последние 10
     * const recent = await KratkoAPI.getChats({ limit: 10 });
     */
    async getChats(filters = {}) {
      const params = new URLSearchParams();
      // Backend rejects non-numeric limit/since (falls back to defaults).
      // Drop them client-side too so URLs stay clean.
      if (filters.limit != null) {
        const n = Number(filters.limit);
        if (Number.isFinite(n) && Math.trunc(n) === n && n > 0) params.set('limit', String(n));
      }
      if (filters.since != null) {
        const n = Number(filters.since);
        if (Number.isFinite(n) && Math.trunc(n) === n && n >= 0) params.set('since', String(n));
      }
      if (filters.status && VALID_STATUSES.includes(filters.status)) {
        params.set('status', filters.status);
      }
      if (filters.chatId != null) params.set('chatId', String(filters.chatId));
      const qs = params.toString() ? `?${params}` : '';
      const data = await _request(`/api/history${qs}`);
      // Backend returns both `chats` and `tickets` keys (same array)
      return data.chats || data.tickets || [];
    },

    /** @deprecated Use getChats() instead */
    async getTickets(filters = {}) {
      return this.getChats(filters);
    },

    /**
     * sendReply(chatId, text)
     * ──────────────────────────
     * Отправляет ответ менеджера в Telegram и переводит чат в статус 'resolved'.
     *
     * @param {string|number} chatId  — chatId (number or string)
     * @param {string} text          — текст ответа
     *
     * @returns {Promise<{ ok: boolean, chat: Chat, ticket: Chat }>}
     *
     * @example
     * // Менеджер нажал "Send"
     * const { chat } = await KratkoAPI.sendReply(12345, 'Ваш заказ уже в пути!');
     * updateChatUI(chat); // статус станет 'resolved'
     */
    async sendReply(chatId, text) {
      const trimmed = String(text ?? '').trim();
      if (!trimmed) throw new Error('Reply text cannot be empty');
      const numericChatId = Number(chatId);
      const payloadChatId = Number.isFinite(numericChatId) ? numericChatId : String(chatId);
      return _request('/api/send', {
        method: 'POST',
        body: JSON.stringify({ chatId: payloadChatId, text: trimmed }),
      });
    },

    /**
     * setStatus(chatId, status)
     * ────────────────────────────
     * Меняет статус чата без отправки в Telegram.
     * Используй для: взял в работу → 'processing', эскалировал → 'escalated' и т.д.
     *
     * @param {string|number} chatId
     * @param {'new'|'processing'|'resolved'|'closed'|'escalated'} status
     *
     * @returns {Promise<{ ok: boolean, chat: Chat, ticket: Chat }>}
     *
     * @example
     * await KratkoAPI.setStatus(12345, 'processing');
     */
    async setStatus(chatId, status) {
      if (!VALID_STATUSES.includes(status)) {
        throw new Error('Invalid status: ' + status + '. Must be one of: ' + VALID_STATUSES.join(', '));
      }
      return _request(`/api/chat/${chatId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
    },

    // ─── Stats ──────────────────────────────────────────────────────

    /**
     * getStats()
     * ───────────
     * Возвращает агрегированную статистику для верхних карточек и правой панели.
     *
     * @returns {Promise<Stats>}
     *
     * @example
     * const s = await KratkoAPI.getStats();
     *
     * // Верхние карточки
     * document.querySelector('.stat-value.cyan').textContent = s.today;
     * document.querySelector('.stat-value.green').textContent = s.week;
     * document.querySelector('.stat-value.yellow').textContent = s.month;
     *
     * // SLA Risk (красная пилюля в nav)
     * if (s.slaRisk.length > 0) {
     *   slaNav.textContent = `${s.slaRisk.length} SLA Risk`;
     * }
     */
    async getStats() {
      return _request('/api/stats');
    },

    // ─── Knowledge Base ─────────────────────────────────────────────

    /**
     * getKnowledge()
     * ───────────────
     * Получает текущую базу знаний компании (для отображения в Settings).
     *
     * @returns {Promise<Knowledge>}
     *
     * @example
     * const kb = await KratkoAPI.getKnowledge();
     * if (kb.hasKnowledge) {
     *   textarea.value = kb.content;
     *   statusEl.textContent = `Загружено: ${kb.size} символов`;
     * } else {
     *   statusEl.textContent = 'База знаний не загружена';
     * }
     */
    async getKnowledge() {
      return _request('/api/knowledge');
    },

    /**
     * uploadKnowledge(content)
     * ─────────────────────────
     * Загружает или обновляет базу знаний компании.
     * После загрузки ИИ будет отвечать строго по этому тексту.
     *
     * Принимает: plaintext (рекомендуется), markdown, или скопированный текст из Word/PDF.
     * Лимит: 200 000 символов (~150 страниц).
     *
     * @param {string} content — полный текст базы знаний
     * @returns {Promise<{ ok: boolean, size: number, updatedAt: number }>}
     *
     * @example
     * // Вариант 1: из <textarea> в Settings
     * const text = document.getElementById('knowledgeTextarea').value;
     * await KratkoAPI.uploadKnowledge(text);
     * showToast('База знаний обновлена!');
     *
     * // Вариант 2: из загруженного .txt/.md файла
     * fileInput.addEventListener('change', async (e) => {
     *   const file = e.target.files[0];
     *   const text = await file.text();
     *   const result = await KratkoAPI.uploadKnowledge(text);
     *   showToast(`Загружено ${result.size} символов`);
     * });
     */
    async uploadKnowledge(content) {
      if (!content || !content.trim()) throw new Error('Содержимое не может быть пустым');
      if (content.length > 200000) {
        throw new Error('База знаний превышает лимит 200 000 символов (текущий: ' + content.length + ')');
      }
      return _request('/api/knowledge', {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
    },

    /**
     * uploadKnowledgeFromFile(file)
     * ──────────────────────────────
     * Удобная обёртка: принимает File object из <input type="file">,
     * читает его как текст и загружает в базу знаний.
     *
     * Поддерживаемые форматы: .txt, .md, .csv, и любой plaintext.
     * Для .docx и .pdf — сначала скопируй текст вручную в textarea.
     *
     * @param {File} file — объект File из input[type=file]
     * @returns {Promise<{ ok: boolean, size: number, updatedAt: number }>}
     *
     * @example
     * fileInput.addEventListener('change', async (e) => {
     *   try {
     *     const result = await KratkoAPI.uploadKnowledgeFromFile(e.target.files[0]);
     *     showToast(`✓ Загружено: ${result.size} символов`, 'var(--green)');
     *   } catch(err) {
     *     showToast('Ошибка: ' + err.message, 'var(--red)');
     *   }
     * });
     */
    async uploadKnowledgeFromFile(file) {
      if (!file) throw new Error('Файл не выбран');
      const content = await file.text();
      return this.uploadKnowledge(content);
    },

    // ─── AI Regenerate ─────────────────────────────────────────────

    /**
     * regenerate(chatId)
     * ────────────────────
     * Запрашивает у backend новую AI-генерацию ответа для чата.
     * Backend пересоздаёт AI suggestion для последнего сообщения пользователя
     * и возвращает обновлённый чат.
     *
     * @param {string|number} chatId — Telegram chat_id
     *
     * @returns {Promise<{ ok: boolean, chat: Chat, ticket: Chat }>}
     */
    async regenerate(chatId) {
      return _request(`/api/chat/${chatId}/regenerate`, {
        method: 'POST',
      });
    },

    // ─── Telegram Bot Connect ─────────────────────────────────────

    /**
     * getBotStatus()
     * ────────────────
     * Проверяет, подключён ли Telegram бот к текущему workspace.
     *
     * @returns {Promise<{ connected: boolean, botUsername?: string, connectedAt?: number }>}
     *
     * @example
     * const status = await KratkoAPI.getBotStatus();
     * if (status.connected) console.log('Bot:', status.botUsername);
     */
    async getBotStatus() {
      const result = await _request('/api/bot/status');
      if (result && result.connected && result.bot && !result.botUsername) {
        result.botUsername = result.bot.username || '';
      }
      return result;
    },

    /**
     * connectBot(botToken, webhookUrl?)
     * ────────────────────────────────
     * Подключает Telegram бота к текущему workspace.
     * Backend устанавливает webhook на этот токен и сохраняет его в KV.
     *
     * @param {string} botToken — токен от @BotFather (например "123456:ABC-DEF...")
     * @param {string} [webhookUrl] — явный webhook URL (если не передан, backend попытается определить автоматически)
     * @returns {Promise<{ ok: boolean, botUsername: string }>}
     *
     * @example
     * // Автоматический URL (backend определяет сам):
     * const result = await KratkoAPI.connectBot('7123456789:AAH...');
     *
     * // Явный URL (рекомендуется, если backend не может определить):
     * const result = await KratkoAPI.connectBot('7123456789:AAH...', 'https://my-worker.workers.dev/api/webhook');
     */
    async connectBot(botToken, webhookUrl) {
      if (!botToken || !botToken.trim()) throw new Error('Bot token is required');
      const payload = { botToken: botToken.trim() };
      if (webhookUrl && webhookUrl.trim()) {
        payload.webhookUrl = webhookUrl.trim();
      }
      const result = await _request('/api/bot/connect', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      // Backend now returns { ok, bot: { id, username, ... }, webhookUrl }.
      // Surface botUsername at the top level for callers that still read it.
      if (result && result.bot && !result.botUsername) {
        result.botUsername = result.bot.username || '';
      }
      return result;
    },

    /**
     * checkWebhookInfo(botToken)
     * ─────────────────────────
     * Проверяет статус webhook через Telegram Bot API напрямую.
     * Не требует авторизации к нашему бэкенду.
     *
     * @param {string} botToken — токен от @BotFather
     * @returns {Promise<object>} — ответ Telegram getWebhookInfo
     *
     * @example
     * const info = await KratkoAPI.checkWebhookInfo('7123456789:AAH...');
     * console.log('Webhook URL:', info.url);
     * console.log('Last error:', info.last_error_message);
     */
    async checkWebhookInfo(botToken) {
      if (!botToken || !botToken.trim()) throw new Error('Bot token is required');
      const url = `https://api.telegram.org/bot${botToken.trim()}/getWebhookInfo`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Telegram API error: ${res.status}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.description || 'Telegram API returned error');
      return data.result;
    },

    /**
     * setWebhookDirect(botToken, webhookUrl)
     * ───────────────────────────────────────
     * Sets webhook by calling Telegram Bot API DIRECTLY from the browser.
     * Bypasses the backend entirely — useful when the backend returns 502.
     *
     * @param {string} botToken — токен от @BotFather
     * @param {string} webhookUrl — полный URL (HTTPS) для webhook
     * @param {object} [options]
     * @param {boolean} [options.dropPendingUpdates=false] — сбросить очередь ожидающих обновлений
     * @param {string[]} [options.allowedUpdates] — типы обновлений (default: ['message'])
     * @returns {Promise<object>} — { ok: true, description: '...', result: true }
     */
    async setWebhookDirect(botToken, webhookUrl, options = {}) {
      if (!botToken || !botToken.trim()) throw new Error('Bot token is required');
      if (!webhookUrl || !webhookUrl.trim()) throw new Error('Webhook URL is required');
      if (!webhookUrl.startsWith('https://')) throw new Error('Webhook URL must be HTTPS');

      const params = new URLSearchParams({
        url: webhookUrl.trim(),
        drop_pending_updates: String(!!options.dropPendingUpdates),
      });
      if (options.allowedUpdates) {
        params.set('allowed_updates', JSON.stringify(options.allowedUpdates));
      }

      const url = `https://api.telegram.org/bot${botToken.trim()}/setWebhook?${params}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Telegram API error: ${res.status}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.description || 'Telegram returned error setting webhook');
      return data;
    },

    /**
     * deleteWebhookDirect(botToken)
     * ───────────────────────────────────
     * Removes webhook by calling Telegram Bot API directly.
     * Use this to clean up when disconnecting the bot.
     *
     * @param {string} botToken
     * @returns {Promise<object>}
     */
    async deleteWebhookDirect(botToken) {
      if (!botToken || !botToken.trim()) throw new Error('Bot token is required');
      const url = `https://api.telegram.org/bot${botToken.trim()}/deleteWebhook`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Telegram API error: ${res.status}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.description || 'Telegram returned error deleting webhook');
      return data;
    },

    /**
     * disconnectBot()
     * ─────────────────
     * Отключает Telegram бот от текущего workspace.
     * Backend удаляет webhook и убирает токен из KV.
     *
     * @returns {Promise<{ ok: boolean }>}
     *
     * @example
     * await KratkoAPI.disconnectBot();
     * showToast('Bot disconnected');
     */
    async disconnectBot() {
      return _request('/api/bot/disconnect', {
        method: 'POST',
      });
    },

    // ─── Helpers ────────────────────────────────────────────────────

    /**
     * getLastUserMessage(chat)
     * ───────────────────────────
     * Возвращает последнее сообщение от пользователя в чате.
     * Утилита для извлечения данных из Chat-модели.
     *
     * @param {Chat} chat
     * @returns {ChatMessage|null}
     *
     * @example
     * const msg = KratkoAPI.getLastUserMessage(chat);
     * if (msg) {
     *   console.log(msg.text, msg.aiSuggestion, msg.aiConfidence);
     * }
     */
    getLastUserMessage(chat) {
      if (!chat.messages || !Array.isArray(chat.messages)) return null;
      for (let i = chat.messages.length - 1; i >= 0; i--) {
        if (chat.messages[i].role === 'user') return chat.messages[i];
      }
      return null;
    },

    /**
     * getManagerReplies(chat)
     * ──────────────────────────
     * Возвращает массив всех ответов менеджера в чате.
     *
     * @param {Chat} chat
     * @returns {ChatMessage[]}
     */
    getManagerReplies(chat) {
      if (!chat.messages || !Array.isArray(chat.messages)) return [];
      return chat.messages.filter(m => m.role === 'manager');
    },

    /**
     * formatTicketForUI(chat)
     * ──────────────────────────
     * Преобразует Chat в набор готовых строк для вставки в HTML.
     * Совместим со старым кодом — извлекает данные из messages[].
     *
     * @param {Chat} chat
     * @returns {{
     *   id, chatId, senderName, senderUsername,
     *   text, aiSuggestion, aiConfidence,
     *   category, categoryEmoji,
     *   status, statusLabel, statusClass,
     *   priority, priorityClass,
     *   timeLabel,          // "09:42"
     *   dateLabel,          // "сегодня" | "вчера" | "12 апр"
     *   slaLabel,           // "2h SLA" или "ПРОСРОЧЕН"
     *   slaExpired,         // boolean
     *   isResolved,         // boolean
     *   managerReply,       // string|null — последний ответ менеджера
     *   messages,           // ChatMessage[] — все сообщения
     * }}
     *
     * @example
     * const ui = KratkoAPI.formatTicketForUI(chat);
     * el.innerHTML = `
     *   <span class="ticket-id">#${ui.id}</span>
     *   <span class="ticket-time">${ui.timeLabel}</span>
     *   <span class="status-badge ${ui.statusClass}">${ui.statusLabel}</span>
     *   <span class="category-tag">${ui.categoryEmoji} ${ui.category}</span>
     * `;
     */
    formatTicketForUI(chat) {
      const statusMap = {
        new:        { label: 'New',        cls: 'new' },
        processing: { label: 'Processing', cls: 'processing' },
        resolved:   { label: 'Resolved',   cls: 'resolved' },
        closed:     { label: 'Closed',     cls: 'closed' },
        escalated:  { label: 'Escalated',  cls: 'escalated' },
      };
      const priorityClass = {
        P1: 'high', P2: 'medium', P3: 'low',
      };
      const categoryEmoji = {
        Return: '↩', Shipping: '📦', Setup: '🔧',
        Repair: '⚙', Billing: '💳', Other: '💬',
      };

      const st = statusMap[chat.status] || { label: chat.status, cls: '' };
      const now = Date.now();
      const timestamp = chat.createdAt || chat.updatedAt || now;
      const elapsed = (now - timestamp) / 60000;
      const slaLeft = (chat.slaMinutes || 120) - elapsed;
      const slaExpired = slaLeft <= 0;

      const d = new Date(timestamp);
      const today = new Date();
      const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
      let dateLabel;
      if (d.toDateString() === today.toDateString()) dateLabel = 'сегодня';
      else if (d.toDateString() === yesterday.toDateString()) dateLabel = 'вчера';
      else dateLabel = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

      let slaLabel;
      if (chat.status === 'resolved' || chat.status === 'closed') {
        slaLabel = 'Закрыт';
      } else if (slaExpired) {
        slaLabel = 'ПРОСРОЧЕН';
      } else if (slaLeft < 60) {
        slaLabel = `${Math.round(slaLeft)}m SLA`;
      } else {
        slaLabel = `${Math.round(slaLeft / 60)}h SLA`;
      }

      // Extract data from the last user message (Chat model)
      const lastUserMsg = this.getLastUserMessage(chat);
      const managerReplies = this.getManagerReplies(chat);
      const lastManagerReply = managerReplies.length > 0 ? managerReplies[managerReplies.length - 1] : null;

      return {
        id:              chat.id,
        chatId:          chat.chatId,
        senderName:      chat.senderName,
        senderUsername:  chat.senderUsername,
        text:            lastUserMsg ? lastUserMsg.text : '',
        aiSuggestion:    lastUserMsg ? lastUserMsg.aiSuggestion : null,
        aiConfidence:    lastUserMsg ? lastUserMsg.aiConfidence : null,
        category:        chat.category,
        categoryEmoji:   categoryEmoji[chat.category] || '💬',
        status:          chat.status,
        statusLabel:     st.label,
        statusClass:     st.cls,
        priority:        chat.priority,
        priorityClass:   priorityClass[chat.priority] || 'low',
        timeLabel:       d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        dateLabel,
        slaLabel,
        slaExpired,
        isResolved:      chat.status === 'resolved' || chat.status === 'closed',
        managerReply:    lastManagerReply ? lastManagerReply.text : null,
        messages:        chat.messages || [],
      };
    },

    /**
     * escHtml(str)
     * ─────────────
     * Экранирует HTML-символы. Всегда используй при вставке данных от пользователя.
     *
     * @param {string} str
     * @returns {string}
     */
    escHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    },

  };

})();

// Экспорт для использования как ES-модуль (опционально)
if (typeof module !== 'undefined') module.exports = KratkoAPI;
