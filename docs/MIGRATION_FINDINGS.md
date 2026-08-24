# Migration Findings

Issues found while reading the codebase for the Cloudflare → Yandex Cloud migration.
Recorded here because several change what the migration has to do, not just how.

Assessed at commit `8fb2a0e`, 20 August 2026.

---

## 1. Every D1 write fails its foreign key check — CONFIRMED

**Severity: critical. Blocks the PostgreSQL port.**

Every dependent table declares a foreign key to `organizations`:

| Table | Constraint | Migration |
|---|---|---|
| `chats` | `org_id REFERENCES organizations(id)` | 0001, rebuilt in 0003 |
| `knowledge_base` | `org_id REFERENCES organizations(id)` | 0001, rebuilt in 0003 |
| `bot_tokens` | `org_id REFERENCES organizations(id)` | 0001, rebuilt in 0003 |
| `organization_settings` | `org_id REFERENCES organizations(id)` | 0002 |

**No code path anywhere in the repository inserts a row into `organizations`.**
The only reference to that table in the entire codebase is its `CREATE TABLE`
in `0001_init.sql`.

D1 enforces foreign keys by default. Reproduced locally against SQLite with
`PRAGMA foreign_keys = ON`, applying migrations 0001–0003 unchanged and then
running the exact inserts the application performs:

```
chats                 -> FOREIGN KEY constraint failed (19)
knowledge_base        -> FOREIGN KEY constraint failed (19)
bot_tokens            -> FOREIGN KEY constraint failed (19)
organization_settings -> FOREIGN KEY constraint failed (19)
```

### Why this went unnoticed

D1 is a secondary store. Cloudflare KV is the primary one — `services/chats.ts`
and `services/knowledge.ts` keep chats and knowledge as JSON blobs in KV with a
hand-maintained index, and D1 is written alongside as a shadow copy. Almost
every D1 call site is guarded and best-effort:

```ts
c.env.DB ? new D1ChatRepository(c.env.DB).upsertChat(chat) : Promise.resolve(),
```

The product therefore works off KV while the D1 mirror stays empty.

`routes/settings.ts` is the one path with **no** KV fallback and no guard, which
is why it surfaces as the known P0 bug *"Frontend: Settings не сохраняются"* in
`PROJECT_STATUS.md`. It is not a frontend bug.

### What it breaks downstream

The empty D1 mirror is read back on paths that prefer it over KV, so the failure
is not confined to writes.

**The bot answers with no knowledge base.** `routes/webhook.ts:90-98`:

```ts
if (!knowledge) {
  if (env.DB) {                                   // always truthy: the binding exists
    knowledge = (await kbDB.get(orgId)).content;  // always "": writes never landed
  } else {
    knowledge = await env.MESSAGES_DB.get(...);   // KV fallback is unreachable
  }
}
```

The `else` branch can never run, because `env.DB` is a bound namespace rather
than a value that becomes absent. So whenever RAG retrieval misses — which
finding 2 makes likely for Russian queries — the model is prompted with an
empty knowledge block while being told *"use ONLY the knowledge base above"*.
`routes/knowledge.ts` GET has the same D1-first shape, so the dashboard shows
an empty knowledge base too.

**Telegram webhooks 500 and retry.** *(See the correction at the end of this
document — the first fix for the resulting duplicates was inadequate.)* `routes/webhook.ts:146-151` puts the
failing D1 upsert inside `Promise.all`, which has no `.catch()` and sits in a
route with no `try`. The rejection propagates to `app.onError`, so Telegram
receives a 500, retries the update, and the KV write runs again — appending the
same customer message to `chat.messages` on each retry.

The same unguarded `Promise.all` pattern is in `routes/chats.ts` (4 sites),
`routes/bot.ts` (3 sites) and `routes/knowledge.ts`.

### To confirm against production

```sh
wrangler d1 execute kratkoai-db --remote --command "SELECT COUNT(*) FROM organizations;"
wrangler d1 execute kratkoai-db --remote --command "SELECT COUNT(*) FROM chats;"
```

If both return 0, the D1 mirror has never held data and there is nothing to
migrate out of it — which simplifies the port considerably.

### Fix

`OrganizationRepository.ensure(orgId)` exists in `src/ports/repositories.ts`
with a D1 implementation. It is deliberately **not yet wired in**, because doing
so changes behaviour and this phase is a pure refactor. Wire it into every write
path during the PostgreSQL port: PostgreSQL enforces foreign keys
unconditionally, so shipping this schema as-is would fail exactly the same way,
but without KV underneath to hide it.

---

## 2. RAG embeddings use an English-only model on Russian text — CONFIRMED

**Severity: high. Degrades answer quality silently.**

`services/rag.ts` embeds both the knowledge base and every incoming query with
`@cf/baai/bge-base-en-v1.5`, an English-only model. KratkoAI's system prompts
are written in Russian and its market is Russian.

Russian text embedded by an English model yields near-meaningless vectors, so
`queryKnowledge()` returns weak matches and the LLM answers without proper
grounding. The failure is invisible in testing: answers still look fluent, they
just are not based on the knowledge base.

**Fix:** switch to a multilingual embedding model during the vector store
migration. The vector index must be rebuilt from source content — embeddings
from different models are not comparable, so existing vectors cannot be reused.

---

## 3. Personal data leaves Russia on two paths — CONFIRMED, FIXED

**Severity: blocker for Russian launch.**

1. **OpenRouter** (`services/ai.ts`) — `routeByComplexity()` sends any message
   over 50 words to `openai/gpt-4o-mini` via OpenRouter. That is the verbatim
   text of customer support conversations crossing to a US API.
2. **Clerk** (`services/auth.ts`, all of `my-clerk-app`) — user names, email
   addresses, organisation membership and sessions are stored on US
   infrastructure.

Both are cross-border transfers of personal data under 152-FZ and both must be
removed before the first Russian customer, independently of where the API runs.

**Fixed.** OpenRouter is replaced by YandexGPT, and Clerk by self-hosted
Keycloak on both sides: `KeycloakIdentityProvider` verifies tokens in the API,
and the dashboard runs an Authorization Code + PKCE flow in the browser. The
`@clerk/nextjs` dependency is removed and no source file references Clerk.

Note this closes the *code* paths only. Telegram remains a foreign hop that
cannot be localised, and that is a product decision rather than an
engineering one — see the migration plan.

---

## 4. Two parallel stores for the same entities — CONFIRMED, FIXED

Chats and knowledge each exist in two places:

| Entity | Primary (KV) | Shadow (D1) |
|---|---|---|
| Chats | `services/chats.ts` — JSON blob + manual index | `d1-chat-repository.ts` |
| Knowledge | `services/knowledge.ts` — two KV keys | `d1-knowledge-repository.ts` |

The KV path carries the product; the D1 path is dual-written and, per finding 1,
never actually succeeds. The KV chat index is also capped at `MAX_CHATS` and
trimmed by hand, which silently drops the oldest chats.

**Fixed.** Both are collapsed onto the chat and knowledge repositories, and
`services/chats.ts` and `services/knowledge.ts` are deleted. The KV blob
pattern was deliberately not ported to Redis: Redis holds cache, tokens, rate
limit counters and pub/sub only.

This removes the `MAX_CHATS` truncation — a test seeds 600 chats and asserts
none are dropped. `lastUpdate` is now derived from `MAX(updated_at)` rather
than kept as a separate counter, so it cannot drift from the data it
describes.

Because the KV fallback is gone, the Cloudflare path now depends entirely on
D1, so the D1 repositories establish the organisation row too (finding 1).
Both platforms work.

---

## 5. Timestamp units are inconsistent — MINOR

`organization_settings.updated_at` stores unix **milliseconds** (`Date.now()`),
while every other table stores unix **seconds** (`unixepoch()`). Any query
comparing the two is wrong. Normalise to seconds during the PostgreSQL port,
or move everything to `timestamptz`.

---

## 6. Vectorize could not erase an organisation's vectors — CONFIRMED, FIXED

`VectorizeStore.deleteByOrg()` throws. Vectorize offers no filtered delete, so
GDPR/152-FZ erasure currently cannot remove an organisation's vectors — the
GDPR deletion path in `routes/gdpr.ts` does not touch the vector index at all.

**Fixed.** The Qdrant adapter deletes by filter, and `routes/gdpr.ts` now
calls `deleteByOrg` during erasure and reports the outcome as
`vectorsDeleted` in the response. On Cloudflare that field is `false`,
because the Vectorize adapter throws — a compliance endpoint must report an
incomplete erasure rather than claim success it cannot deliver.

---

## 7. Retention deleted every tenant's data — CONFIRMED, FIXED

**Severity: critical. Cross-tenant data loss.**

`GdprRepository.getStaleChats(retentionDays, statuses)` took no organisation
id, but `services/retention.ts` calls it inside a loop over organisations:

```ts
for (const orgId of orgIds) {
  const staleChatIds = await gdpr.getStaleChats(retentionDays, statuses); // unscoped
  await gdpr.deleteChatsByIds(staleChatIds);
  for (const chatId of staleChatIds) {
    await cache.delete(`chat:${orgId}:${chatId}`);   // wrong org prefix
  }
}
```

The underlying query filtered only on `status` and `updated_at`. So the first
organisation processed deleted the expired chats of **every** tenant, and the
subsequent cache eviction used one organisation's key prefix against another's
chat ids — leaving orphaned cache entries behind. Later iterations then found
nothing and reported zero, so the logs looked normal.

This never caused damage in production because the D1 writes underneath it
never succeeded (finding 1), so there were no rows to delete. It would have
fired the first time retention ran against a working database.

**Fixed:** `getStaleChats` now takes `orgId` as its first parameter, both
adapters filter on it, and `retention.ts` passes it. Covered by
`test-node/postgres-repositories.spec.ts` — two organisations with expired
chats, asserting each sees only its own.

---


---

## Correction: the first duplicate-message fix did not work

The PostgreSQL port added a unique index on
`(chat_id, role, md5(text), created_at)` and this document claimed it made
replayed Telegram webhooks idempotent. **It did not.**

A real retry re-enters the webhook handler, which stamps `Date.now()` afresh,
so `created_at` differs on every delivery and the index never matches. The
test that appeared to prove otherwise replayed the *same in-memory chat
object*, which preserved its timestamps — it was testing something real, but
not the thing its name claimed.

This was found by running the application locally and posting the same update
three times: three messages were stored.

**Fixed properly** in `routes/webhook.ts` using Telegram's `update_id`, which
is stable across redeliveries. The handler checks a cache key before
processing and sets it only *after* the write succeeds — marking beforehand
would turn a mid-processing crash into a silently dropped customer message,
which is worse than a duplicate from two deliveries genuinely overlapping.

Verified against the running application: three deliveries of one `update_id`
now store one message, and a different `update_id` still lands.

The index is kept as a second line of defence, and its test is renamed to
describe what it actually covers.

**The lesson worth keeping:** every other bug in this document was found by
reading code or running tests. This one survived both and was only caught by
running the thing.
