# Keycloak realm

`realm-kratkoai.json` is imported on first start so the realm is usable
immediately rather than assembled by hand in the admin console.

**Do not add comments to that file.** Keycloak parses it into
`RealmRepresentation` with unknown properties rejected, so a `_comment` key
anywhere — including inside a client or a protocol mapper — makes the whole
import fail and the container restart-loop. The explanation lives here instead.

## What it sets up, and why each part matters

**Two clients.**

- `kratkoai-dashboard` is public: the browser runs an Authorization Code +
  PKCE flow and holds no secret, which is what a static export requires.
- `kratkoai-api` is bearer-only. It never performs a login. It exists purely
  so there is an audience to name.

**Two protocol mappers on the dashboard client.** Both are easy to omit and
both fail in confusing ways.

- *audience-kratkoai-api* puts `kratkoai-api` into the token's `aud`. The API
  is configured with `KEYCLOAK_AUDIENCE=kratkoai-api` and rejects tokens
  without it. Omit this mapper and every request returns 401 while the login
  itself appears to work perfectly.
- *organization* puts the user's organisation into the token. The API uses it
  as the tenant. Omit it and every user silently gets a private tenant of
  their own — they log in fine, see an empty dashboard, and nothing indicates
  why.

**Password policy** is 10 characters minimum with history. Brute force
protection locks an account for 15 minutes after 10 failures.

**`registrationAllowed` is false.** Support managers are invited, not
self-registered. Turn it on only if you actually want open sign-up.

## Before importing

`redirectUris` and `webOrigins` contain `kratko.ai` placeholders. Replace them
with your domains before the first start, or fix them in the admin console
afterwards. Keycloak refuses redirect URIs it does not recognise, so a
mismatch here shows up as a failed login with a generic error page.

The `localhost:3000` entries are kept so the dashboard can be run locally
against this realm. Remove them for a production realm.

## After the first start

Create an organisation and put your users in it:

- **Organizations → Create** — one per customer company
- **Users → Add user** — then assign them to that organisation
- **Credentials** — set a password

A user with no organisation gets a private tenant and sees nothing shared.
That is the single most common "it logs in but shows no data" cause.
