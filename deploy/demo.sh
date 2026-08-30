#!/usr/bin/env bash
# Publish the production stack over Cloudflare quick tunnels, for showing the
# product to someone who is not sitting next to you.
#
#   ./demo.sh start                      open tunnels, rebuild, print URLs
#   TUNNEL_PROVIDER=ssh ./demo.sh start  same, over SSH (works from Russia)
#   ./demo.sh stop      close the tunnels and stop the stack
#   ./demo.sh urls      print the current URLs again
#
# Costs nothing: no domain, no server, no Yandex account required — though
# without YANDEX_API_KEY the assistant falls back to canned replies, which
# undersells the product badly in front of a customer.
#
# The data lives on this machine, so this is NOT a 152-FZ compliant
# deployment. Use your own test conversations, not a customer's real ones.

set -euo pipefail

cd "$(dirname "$0")"

STATE_DIR=".demo"
COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.demo.yml --env-file "$STATE_DIR/env")

need() { command -v "$1" >/dev/null || { echo "missing: $1"; exit 1; }; }

# Two providers, because Cloudflare is unreliable from Russia — Roskomnadzor
# has throttled it, so trycloudflare.com may not load for a colleague there.
# localhost.run rides plain SSH, which is far less likely to be interfered
# with.
#
# CAVEAT, learned the hard way: anonymous localhost.run tunnels ROTATE their
# hostname when the connection blips. That breaks this setup specifically,
# because the URL is compiled into the dashboard bundle and registered as a
# Keycloak redirect URI — a rotation turns into a 503 and a login that fails
# with no useful error. Use TUNNEL_PROVIDER=ssh only with a localhost.run
# account and a registered key, which pins the subdomain.
#
# For a colleague who can run Docker, having them start their own copy beats
# every tunnel: no blocking, no rotation, no laptop that has to stay awake.
PROVIDER="${TUNNEL_PROVIDER:-cloudflare}"

open_tunnel() {
  local port="$1" name="$2" pattern url

  case "$PROVIDER" in
    cloudflare)
      pattern="https://[a-z0-9-]+\.trycloudflare\.com"
      cloudflared tunnel --url "http://localhost:$port" --no-autoupdate \
        > "$STATE_DIR/$name.log" 2>&1 &
      ;;
    ssh)
      pattern="https://[a-z0-9-]+\.lhr\.life"
      ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 \
          -o ServerAliveInterval=30 -o ExitOnForwardFailure=yes \
          -R "80:localhost:$port" nokey@localhost.run \
        > "$STATE_DIR/$name.log" 2>&1 &
      ;;
    *)
      echo "unknown TUNNEL_PROVIDER: $PROVIDER (use cloudflare or ssh)" >&2
      return 1
      ;;
  esac
  echo $! > "$STATE_DIR/$name.pid"

  for _ in $(seq 1 30); do
    url=$(grep -oE "$pattern" "$STATE_DIR/$name.log" | head -1 || true)
    [ -n "$url" ] && { echo "$url"; return 0; }
    sleep 2
  done
  echo "timed out waiting for the $name tunnel ($PROVIDER)" >&2
  return 1
}

cmd_start() {
  need docker
  [ "$PROVIDER" = "cloudflare" ] && need cloudflared
  [ "$PROVIDER" = "ssh" ] && need ssh
  mkdir -p "$STATE_DIR"

  echo "opening tunnels via $PROVIDER..."
  API_URL=$(open_tunnel 8080 api)
  APP_URL=$(open_tunnel 3000 app)
  AUTH_URL=$(open_tunnel 8081 auth)

  # Secrets come from .env.demo.local when it exists, so a real Yandex key and
  # Telegram token can be supplied without being committed.
  local extra=""
  [ -f .env.demo.local ] && extra=$(cat .env.demo.local)

  cat > "$STATE_DIR/env" <<EOF
$(grep -v '^#' .env.local.example | grep -v '^$')
DEMO_API_URL=$API_URL
DEMO_APP_URL=$APP_URL
DEMO_AUTH_URL=$AUTH_URL
$extra
EOF

  echo "rebuilding the dashboard against the tunnel URLs..."
  "${COMPOSE[@]}" up -d --build >/dev/null 2>&1

  echo "waiting for Keycloak..."
  for _ in $(seq 1 60); do
    curl -sf "$AUTH_URL/realms/kratkoai/.well-known/openid-configuration" >/dev/null 2>&1 && break
    sleep 3
  done

  COMPOSE_ARGS="-f docker-compose.yml -f docker-compose.demo.yml --env-file $STATE_DIR/env" \
    ./demo-configure.sh "$AUTH_URL" "$APP_URL"
  cmd_urls
}

cmd_urls() {
  [ -f "$STATE_DIR/env" ] || { echo "not running — ./demo.sh start"; exit 1; }
  # shellcheck disable=SC1091
  set -a; . "$STATE_DIR/env"; set +a

  cat <<EOF

  ┌──────────────────────────────────────────────────────────────┐
  │  KratkoAI — public demo                                      │
  └──────────────────────────────────────────────────────────────┘

  Dashboard   $DEMO_APP_URL/dashboard/
  API         $DEMO_API_URL/health
  Keycloak    $DEMO_AUTH_URL

  Sign in     manager@kratko.ai
              KratkoDemo2026!

  Telegram webhook for this session:
    $DEMO_API_URL/api/webhook

  These URLs are temporary and change every time you restart.
  The data is on this machine — demo data only, no real customers.

EOF
}

cmd_stop() {
  for name in api app auth; do
    [ -f "$STATE_DIR/$name.pid" ] && kill "$(cat "$STATE_DIR/$name.pid")" 2>/dev/null || true
    rm -f "$STATE_DIR/$name.pid"
  done
  [ -f "$STATE_DIR/env" ] && "${COMPOSE[@]}" down 2>/dev/null || true
  echo "tunnels closed, stack stopped"
}

case "${1:-start}" in
  start) cmd_start ;;
  stop)  cmd_stop ;;
  urls)  cmd_urls ;;
  *) echo "usage: ./demo.sh [start|stop|urls]"; exit 1 ;;
esac
