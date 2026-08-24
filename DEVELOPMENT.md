# Running KratkoAI locally

Runs the whole system on a laptop with no Docker, no database to install and
no Yandex Cloud account. Two commands in two terminals.

## Prerequisites

Node 24 or later. Nothing else.

```sh
node --version   # v24 or later
```

If you do not have it: https://nodejs.org — or `brew install node` if you use
Homebrew.

## Run it

**Terminal 1 — the API**

```sh
cd kratkoai-bot
npm ci
npm run dev:api
```

Starts on http://localhost:8080. It boots PostgreSQL in-process, applies the
real migrations, and seeds four demo conversations.

**Terminal 2 — the dashboard**

```sh
cd my-clerk-app
npm install
cp .env.local.example .env.local
npm run dev
```

Open **http://localhost:3000/dashboard/**.

## What is real and what is not

| Real | Substituted |
|---|---|
| Every route, service and repository | Authentication — **bypassed** |
| The PostgreSQL schema and every query (PGlite is PostgreSQL compiled to WASM) | The LLM — canned replies |
| Realtime fan-out, rate limiting, retention | Vector search and the queue — absent |

Nothing you see here says anything about whether the **Yandex adapters** work.
YandexGPT, Qdrant and Message Queue have never contacted a real service — they
are implemented from their documented APIs and verified only against mocked
HTTP.

The dashboard shows an amber banner while the auth bypass is on. That is
deliberate: an invisible bypass is what reaches production by accident. The
API refuses to start with `NODE_ENV=production`.

## Try the full pipeline

Send a customer message as if Telegram delivered it:

```sh
curl -X POST http://localhost:8080/webhook \
  -H "X-Telegram-Bot-Api-Secret-Token: dev-webhook-secret" \
  -H "Content-Type: application/json" \
  -d '{"update_id":777,"message":{"message_id":1,"chat":{"id":5001},
       "from":{"id":5001,"first_name":"Тест"},
       "text":"Когда доставят мой заказ?"}}'
```

Then refresh the dashboard. The conversation appears, categorised, prioritised
and with an AI suggestion.

Send the **same** `update_id` again — it will not duplicate. Change it, and the
new message lands. That is the idempotency fix; it is worth checking yourself,
because the first version of it was wrong.

Other things worth poking at:

```sh
# Settings — this returned 500 on Cloudflare (the open P0)
curl -X POST http://localhost:8080/api/settings -H "Authorization: Bearer dev" \
  -H "Content-Type: application/json" -d '{"theme":"light"}'

# Ticket statistics
curl -s http://localhost:8080/api/stats -H "Authorization: Bearer dev"

# Export everything held for the tenant (GDPR / 152-FZ)
curl -s -H "Authorization: Bearer dev" http://localhost:8080/api/gdpr/export
```

Any token works while the bypass is on. `dev` is as good as any.

## Running the tests

```sh
cd kratkoai-bot
npm run typecheck
npm run test:workers   # runs inside workerd
npm run test:node      # PostgreSQL via PGlite, plus the adapters
```

Two suites because they need different runtimes: `pg` and `ioredis` cannot
load inside workerd, and the Cloudflare test harness cannot run outside it.

## Sharing this with someone else

There is no link to send. The servers bind to localhost, and exposing them
through a tunnel would put an application with authentication disabled on the
public internet.

Have the other person run these same commands. It takes about five minutes and
they get a system they can break without asking anyone.
