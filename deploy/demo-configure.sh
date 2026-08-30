#!/usr/bin/env bash
# Point the Keycloak realm at the current demo URLs and make sure the demo
# organisation, user and sample conversations exist.
#
# Separate from demo.sh because the tunnel URLs change on every restart, and
# Keycloak rejects any redirect URI it has not been told about — a mismatch
# shows up as a login that fails with a generic error page.
#
#   ./demo-configure.sh                       localhost stack (default)
#   ./demo-configure.sh <auth-url> <app-url>  tunnelled stack
#
# Also usable against the plain localhost stack from docker-compose.local.yml,
# which otherwise comes up with no user at all — you reach a login page and
# have nothing to type into it.

set -euo pipefail
cd "$(dirname "$0")"

AUTH_URL="${1:-http://localhost:8081}"
APP_URL="${2:-http://localhost:3000}"

# Which stack to seed. Overridable so the same script serves the local and
# tunnelled variants.
COMPOSE_ARGS="${COMPOSE_ARGS:--f docker-compose.yml -f docker-compose.local.yml --env-file .env.local.example}"
ADMIN_USER="${KEYCLOAK_ADMIN_USER:-admin}"
ADMIN_PASS="${KEYCLOAK_ADMIN_PASSWORD:-localdev123}"

api() { curl -s -H "Authorization: Bearer $TOKEN" "$@"; }

TOKEN=$(curl -s -X POST "$AUTH_URL/realms/master/protocol/openid-connect/token" \
  -d "client_id=admin-cli" -d "username=$ADMIN_USER" -d "password=$ADMIN_PASS" \
  -d "grant_type=password" | python3 -c "import sys,json;print(json.load(sys.stdin)['access_token'])")

CID=$(api "$AUTH_URL/admin/realms/kratkoai/clients?clientId=kratkoai-dashboard" \
  | python3 -c "import sys,json;print(json.load(sys.stdin)[0]['id'])")

echo "  updating redirect URIs for $APP_URL"
api -X PUT "$AUTH_URL/admin/realms/kratkoai/clients/$CID" \
  -H "Content-Type: application/json" \
  -d "{\"redirectUris\":[\"$APP_URL/auth/callback\",\"$APP_URL/auth/callback/\"],
       \"webOrigins\":[\"$APP_URL\"],
       \"attributes\":{\"pkce.code.challenge.method\":\"S256\",
                       \"post.logout.redirect.uris\":\"$APP_URL/*\"}}" -o /dev/null

# The organization claim only appears when this scope is attached; without it
# every user lands in a private tenant and sees an empty dashboard.
SCOPE_ID=$(api "$AUTH_URL/admin/realms/kratkoai/client-scopes" \
  | python3 -c "import sys,json;print(next((s['id'] for s in json.load(sys.stdin) if s['name']=='organization'),''))")
[ -n "$SCOPE_ID" ] && api -X PUT \
  "$AUTH_URL/admin/realms/kratkoai/clients/$CID/default-client-scopes/$SCOPE_ID" -o /dev/null

if [ -z "$(api "$AUTH_URL/admin/realms/kratkoai/organizations" | python3 -c "import sys,json;o=json.load(sys.stdin);print(o[0]['id'] if o else '')")" ]; then
  echo "  creating organisation and demo user"
  api -X POST "$AUTH_URL/admin/realms/kratkoai/organizations" -H "Content-Type: application/json" \
    -d '{"name":"pilot","alias":"pilot","enabled":true,"domains":[{"name":"kratko.ai","verified":false}]}' -o /dev/null

  ORG_ID=$(api "$AUTH_URL/admin/realms/kratkoai/organizations" \
    | python3 -c "import sys,json;print(json.load(sys.stdin)[0]['id'])")

  api -X POST "$AUTH_URL/admin/realms/kratkoai/users" -H "Content-Type: application/json" \
    -d '{"username":"manager@kratko.ai","email":"manager@kratko.ai","firstName":"Мария","lastName":"Иванова",
         "enabled":true,"emailVerified":true,
         "credentials":[{"type":"password","value":"KratkoDemo2026!","temporary":false}]}' -o /dev/null

  USER_ID=$(api "$AUTH_URL/admin/realms/kratkoai/users?username=manager@kratko.ai" \
    | python3 -c "import sys,json;print(json.load(sys.stdin)[0]['id'])")

  api -X POST "$AUTH_URL/admin/realms/kratkoai/organizations/$ORG_ID/members" \
    -H "Content-Type: application/json" -d "\"$USER_ID\"" -o /dev/null
fi

echo "  seeding demo conversations"
docker compose -f docker-compose.yml -f docker-compose.demo.yml --env-file .demo/env \
  exec -T postgres psql -U kratkoai -d kratkoai -q <<'SQL'
INSERT INTO organizations (id, name) VALUES ('pilot','Пилотный клиент') ON CONFLICT DO NOTHING;

INSERT INTO knowledge_base (org_id, content) VALUES ('pilot',
 E'Возврат товара: в течение 14 дней с момента получения, товар должен быть без следов использования.\nДоставка: по Москве 1–2 дня, по России 3–7 дней. Бесплатно от 5000 ₽.\nОплата: карты МИР, Visa, Mastercard, СБП, наличные при получении.\nГарантия: 12 месяцев на всю электронику.')
ON CONFLICT (org_id) DO UPDATE SET content = EXCLUDED.content;

INSERT INTO bot_tokens (org_id, bot_token, bot_username)
VALUES ('pilot','123:demo','kratkoai_demo_bot') ON CONFLICT DO NOTHING;

INSERT INTO chats (id, chat_id, org_id, sender_name, sender_username, status, priority, category, sla_minutes, created_at, updated_at) VALUES
 ('2001',2001,'pilot','Иван Петров','ivan_p','new','P2','Shipping',240, now() - interval '6 minutes',  now() - interval '6 minutes'),
 ('2002',2002,'pilot','Алексей Смирнов','alexey','new','P1','Billing',60, now() - interval '18 minutes', now() - interval '18 minutes'),
 ('2003',2003,'pilot','Мария Соколова','m_sokolova','processing','P2','Return',240, now() - interval '2 hours', now() - interval '40 minutes'),
 ('2004',2004,'pilot','Ольга Кузнецова','olga_k','resolved','P3','Other',1440, now() - interval '1 day', now() - interval '22 hours')
ON CONFLICT DO NOTHING;

INSERT INTO messages (chat_id, role, text, ai_suggestion, ai_confidence, created_at) VALUES
 ('2001','user','Здравствуйте! Где мой заказ №4821?','Здравствуйте! Проверяю статус заказа №4821. Доставка по Москве занимает 1–2 дня.',88, now() - interval '6 minutes'),
 ('2002','user','СРОЧНО! Оплата прошла дважды, верните деньги!','Приносим извинения. Повторный платёж вернём в течение 3 рабочих дней.',91, now() - interval '18 minutes'),
 ('2003','user','Хочу оформить возврат, товар не подошёл по размеру.','Возврат возможен в течение 14 дней с момента получения. Оформлю заявку.',94, now() - interval '2 hours'),
 ('2004','user','Спасибо, всё получила!','Рады помочь!',72, now() - interval '1 day'),
 ('2004','manager','Спасибо за обращение! Хорошего дня.',NULL,NULL, now() - interval '22 hours')
ON CONFLICT DO NOTHING;
SQL

echo "  configured"
