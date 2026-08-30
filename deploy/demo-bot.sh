#!/usr/bin/env bash
# Connect a real Telegram bot to the running demo, and check its state.
#
#   ./demo-bot.sh connect <token>   register the bot and its webhook
#   ./demo-bot.sh status <token>    ask Telegram what it thinks is configured
#   ./demo-bot.sh reset <token>     remove the webhook
#
# Get a token from @BotFather in Telegram: /newbot, answer two questions.
#
# The dashboard does the same thing under Settings → Integrations, and that is
# the better way to show it to a customer. This exists for setting it up
# quickly and for diagnosing it when Telegram disagrees with the application,
# which is the usual failure and is otherwise invisible.

set -euo pipefail
cd "$(dirname "$0")"

TG="https://api.telegram.org"

[ -f .demo/env ] || { echo "demo is not running — ./demo.sh start"; exit 1; }
# shellcheck disable=SC1091
set -a; . .demo/env; set +a

user_token() {
  local admin cid
  admin=$(curl -s -X POST "$DEMO_AUTH_URL/realms/master/protocol/openid-connect/token" \
    -d "client_id=admin-cli" -d "username=${KEYCLOAK_ADMIN_USER}" \
    -d "password=${KEYCLOAK_ADMIN_PASSWORD}" -d "grant_type=password" \
    | python3 -c "import sys,json;print(json.load(sys.stdin)['access_token'])")
  cid=$(curl -s "$DEMO_AUTH_URL/admin/realms/kratkoai/clients?clientId=kratkoai-dashboard" \
    -H "Authorization: Bearer $admin" | python3 -c "import sys,json;print(json.load(sys.stdin)[0]['id'])")

  # The password grant is off in the shipped realm; enable it briefly so this
  # script can act as the manager, then put it back.
  curl -s -X PUT "$DEMO_AUTH_URL/admin/realms/kratkoai/clients/$cid" \
    -H "Authorization: Bearer $admin" -H "Content-Type: application/json" \
    -d '{"directAccessGrantsEnabled":true}' -o /dev/null

  curl -s -X POST "$DEMO_AUTH_URL/realms/kratkoai/protocol/openid-connect/token" \
    -d "client_id=kratkoai-dashboard" -d "username=manager@kratko.ai" \
    -d "password=KratkoDemo2026!" -d "grant_type=password" \
    -d "scope=openid profile email organization" \
    | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))"

  curl -s -X PUT "$DEMO_AUTH_URL/admin/realms/kratkoai/clients/$cid" \
    -H "Authorization: Bearer $admin" -H "Content-Type: application/json" \
    -d '{"directAccessGrantsEnabled":false}' -o /dev/null
}

cmd_connect() {
  local token="$1"

  echo "checking the token with Telegram..."
  curl -s "$TG/bot$token/getMe" | python3 -c "
import sys,json
d=json.load(sys.stdin)
if not d.get('ok'):
    print('  rejected:', d.get('description')); raise SystemExit(1)
r=d['result']
print(f\"  @{r['username']} ({r.get('first_name','')})\")
"

  echo "connecting through the application..."
  curl -s -X POST "$DEMO_API_URL/api/bot/connect" \
    -H "Authorization: Bearer $(user_token)" -H "Content-Type: application/json" \
    -d "{\"botToken\":\"$token\"}" | python3 -c "
import sys,json
d=json.load(sys.stdin)
if 'error' in d: print('  failed:', d['error']); raise SystemExit(1)
print('  connected, webhook:', d.get('webhookUrl'))
"
  cmd_status "$token"
}

cmd_status() {
  local token="$1"
  echo "what Telegram has recorded:"
  curl -s "$TG/bot$token/getWebhookInfo" | python3 -c "
import sys,json
r=json.load(sys.stdin).get('result',{})
print('  url:              ', r.get('url') or '(none)')
print('  pending updates:  ', r.get('pending_update_count'))
if r.get('last_error_message'):
    # This is where a broken deployment actually shows up: Telegram keeps
    # the last delivery error and nothing else surfaces it.
    print('  LAST ERROR:       ', r['last_error_message'])
else:
    print('  last error:        none')
"
}

cmd_reset() {
  curl -s "$TG/bot$1/deleteWebhook" | python3 -c "
import sys,json; print('  ', json.load(sys.stdin))"
}

case "${1:-}" in
  connect) cmd_connect "${2:?usage: ./demo-bot.sh connect <token>}" ;;
  status)  cmd_status  "${2:?usage: ./demo-bot.sh status <token>}" ;;
  reset)   cmd_reset   "${2:?usage: ./demo-bot.sh reset <token>}" ;;
  *) echo "usage: ./demo-bot.sh [connect|status|reset] <bot-token>"; exit 1 ;;
esac
