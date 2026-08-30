# Deploying KratkoAI to one Russian server

Everything on a single VPS: PostgreSQL, Redis, Qdrant, Keycloak, the API, the
dashboard and automatic TLS. Around **3,000₽/month**, which is the right shape
for a pilot with the first customers.

This is not the Terraform footprint in `../terraform`. That one uses managed
services across three zones behind a load balancer — correct for production,
too expensive and slow to stand up for a pilot. **The application code is
identical**; only connection strings differ. That is what the ports layer was
for.

## What you give up

One box means no redundancy, backups are a nightly `pg_dump` rather than a
managed service, and a reboot is downtime. Fine for ten friendly customers.
Not fine for a launch — move to `../terraform` before that.

## What you need first

**A Russian VPS.** 8GB RAM, 4 vCPU, 80GB disk. Keycloak is a JVM and wants
about 1GB on its own, so 4GB is uncomfortably tight.

| Provider | Rough monthly |
|---|---|
| Timeweb Cloud | ~1,600₽ |
| Selectel | ~2,400₽ |
| VDSina | ~1,400₽ |
| Yandex Cloud Compute | ~4,000₽ |

Any of them satisfies 152-FZ data localisation, which is about *where the data
physically sits*, not which company you buy from.

**Three DNS records**, all pointing at the server's IP:

```
api.kratko.ai    A    <server-ip>
app.kratko.ai    A    <server-ip>
auth.kratko.ai   A    <server-ip>
```

Set these up **before** starting. Caddy requests certificates immediately and
the ACME challenge fails without working DNS.

**A Yandex Cloud account** for YandexGPT. An individual account is enough —
no company required. Create a service account with the
`ai.languageModels.user` role and take an API key.

## Trying it first, on your own machine

Before renting anything, run the whole stack locally. Same images, same
migrations, real Keycloak login — only TLS and the domain are missing.

```sh
cd deploy
docker compose -f docker-compose.yml -f docker-compose.local.yml \
  --env-file .env.local.example up -d --build

# Creates the demo organisation, a user, and sample conversations.
# Without this you reach a login page with nothing to type into it.
./demo-configure.sh
```

Then open **http://localhost:3000/dashboard/** and sign in as
`manager@kratko.ai` / `KratkoDemo2026!`.

Verified from a clean clone of this branch: six services healthy, both
databases created, the demo user signing in and seeing its four
conversations.

Docker is the only prerequisite. To stop:

```sh
docker compose -f docker-compose.yml -f docker-compose.local.yml \
  --env-file .env.local.example down
```

## Deploying

```sh
# On the server
git clone git@github.com:altercode-dev/kratkoai.git
cd kratkoai/deploy

cp .env.example .env
nano .env                      # fill in every blank

docker compose up -d --build
docker compose logs -f
```

First start takes a few minutes: it builds both images, initialises
PostgreSQL, applies migrations, imports the Keycloak realm and obtains
certificates.

## Then, once

**1. Point the realm at your domains.** `keycloak/realm-kratkoai.json` ships
with `kratko.ai` placeholders. Either edit them before the first start, or fix
the dashboard client's redirect URIs in the admin console afterwards.

**2. Create your first organisation and user.** Open
`https://auth.kratko.ai/admin`, sign in with `KEYCLOAK_ADMIN_*`, then:

- Organizations → Create → name it after your customer
- Users → Add user → assign them to that organisation
- Credentials → set a password

The organisation is what the API uses as the tenant. A user without one gets a
private tenant of their own and sees nothing shared.

**3. Connect a Telegram bot.** Sign in to `https://app.kratko.ai`, go to
Settings → Integrations, and paste a token from @BotFather. The webhook is
registered automatically.

**4. Upload a knowledge base.** Dashboard → Knowledge. This is what the AI
grounds its answers in; without it replies are generic.

## Checking it works

```sh
curl https://api.kratko.ai/health

# Watch a real customer message arrive
docker compose logs -f api
```

Then message your bot from Telegram. The conversation should appear in the
dashboard within a second or two, categorised and prioritised.

## Operating it

```sh
docker compose ps                      # what is running
docker compose logs -f api             # follow the API
docker compose restart api             # restart one service
docker compose pull && docker compose up -d --build    # deploy an update
```

**Backups** land in `deploy/backups/` nightly and are kept for two weeks.
Copy them off the server — a backup on the same disk as the database is not a
backup:

```sh
scp server:~/kratkoai/deploy/backups/*.gz ./local-backups/
```

Restoring:

```sh
gunzip -c backups/kratkoai-20260828-030000.sql.gz \
  | docker compose exec -T postgres psql -U kratkoai -d kratkoai
```

**Updating the schema** happens automatically: the `migrate` service runs
before the API starts and the API will not start if it fails.

## Security notes

- PostgreSQL, Redis and Qdrant publish no ports. Only Caddy is reachable from
  outside, on 80 and 443.
- The Keycloak admin console is restricted to `ADMIN_ALLOWED_IPS`. Set it.
- `.env` holds every secret. It is gitignored; keep it that way.
- `ENCRYPTION_KEY` encrypts tenant bot tokens at rest. Changing it makes
  stored tokens unreadable and every tenant must reconnect.
- Enable the provider's firewall and allow only 22, 80 and 443.

## Before real customers

This deployment is 152-FZ compliant on **data localisation** — the data
physically sits in Russia. That is not the whole of 152-FZ:

- File the Roskomnadzor notification as a personal data operator. It is free.
- Publish a privacy policy (согласие на обработку персональных данных).
- Get a lawyer's view on whether the Telegram channel triggers ORI
  registration under 149-FZ art. 10.1.

Telegram remains a foreign hop that cannot be localised: customer messages
reach Telegram's servers before yours. No deployment changes that.

None of the above is legal advice.
