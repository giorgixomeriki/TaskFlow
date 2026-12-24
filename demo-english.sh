#!/usr/bin/env bash
# Runs English Coach locally on demo databases and its own ports, next to (and
# without touching) the normal development setup from start-dev.sh.
#
#   ./demo-english.sh           start; demo progress is kept between runs
#   ./demo-english.sh --reset   start again from an empty learner
#
# Needs a local Postgres on port 5432. Stop with Ctrl+C.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PEC="$ROOT/personal-english-coach"
LOGS="$ROOT/.dev-logs"
UI=5183 TASKFLOW=5101 ENGLISH=5180
EMAIL="demo@example.com" PASSWORD="Demo-Learner-1"
DB_USER="${PGUSER:-$(whoami)}"
mkdir -p "$LOGS"

pg_isready -q -h localhost -p 5432 || { echo "Start Postgres first (port 5432)."; exit 1; }
for port in $UI $TASKFLOW $ENGLISH; do
  if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then echo "Port $port is already in use. Is the demo already running?"; exit 1; fi
done

if [ "${1:-}" = "--reset" ]; then
  dropdb -h localhost -U "$DB_USER" --if-exists taskflow_demo
  dropdb -h localhost -U "$DB_USER" --if-exists english_coach_demo
fi

# Everything is passed explicitly, so no .env file or user secret can point the demo at real data.
secret="$(openssl rand -hex 32)"
export DATABASE_URL="postgresql://$DB_USER@localhost:5432/taskflow_demo?schema=public"
export JWT_SECRET="$secret" NODE_ENV=development ANTHROPIC_API_KEY="" ALLOW_REGISTRATION=true
export ENGLISH_SERVICE_URL="http://localhost:$ENGLISH" ENGLISH_SERVICE_KEY="$secret"
export ENGLISH_ACCOUNT_EMAIL="$EMAIL" ENGLISH_ALLOWED_TASKFLOW_EMAILS="$EMAIL"
export ConnectionStrings__Default="Host=localhost;Database=english_coach_demo;Username=$DB_USER"
export Jwt__SigningKey="$secret" ServiceAuth__SharedSecret="$secret"
export Database__MigrateOnStartup=true ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS="http://localhost:$ENGLISH"
export Cors__AllowedOrigins__0="http://localhost:$UI"
export RateLimiting__Auth__PermitLimit=200 # repeated page reloads while testing would hit the normal limit
export TASKFLOW_API_URL="http://localhost:$TASKFLOW" ENGLISH_API_URL="http://localhost:$ENGLISH"

pids=()
stop() { trap - EXIT INT TERM; [ ${#pids[@]} -gt 0 ] && kill "${pids[@]}" 2>/dev/null; wait 2>/dev/null; }
trap stop EXIT INT TERM

wait_for() { for _ in $(seq 1 120); do curl -sf -o /dev/null "$1" && return; sleep 0.5; done; echo "No answer from $1. See $LOGS"; exit 1; }

echo "Building…"
API="$PEC/backend/src/PersonalEnglishCoach.Api"
dotnet build "$API" -v q --nologo > "$LOGS/demo-build.log" 2>&1 || { echo "Build failed, see $LOGS/demo-build.log"; exit 1; }
run_api() { (cd "$API" && exec dotnet bin/Debug/net10.0/PersonalEnglishCoach.Api.dll "$@"); }

if ! psql -h localhost -U "$DB_USER" -d postgres -Atc "select datname from pg_database" | grep -qx english_coach_demo; then
  echo "Loading content (first run only)…"
  createdb -h localhost -U "$DB_USER" english_coach_demo
  for pack in "$PEC"/content-packs/{everyday,general,phrasal,qa,business}*.json; do
    # A pack that refers to words in a pack we don't load is rejected whole; the demo has plenty without it.
    if [ -f "$pack" ]; then run_api import-pack "$pack" >> "$LOGS/demo-import.log" 2>&1 || true; fi
  done
fi
psql -h localhost -U "$DB_USER" -d postgres -Atc "select datname from pg_database" | grep -qx taskflow_demo || createdb -h localhost -U "$DB_USER" taskflow_demo
(cd "$ROOT/server" && npx prisma migrate deploy > "$LOGS/demo-prisma.log" 2>&1)

run_api > "$LOGS/demo-english.log" 2>&1 & pids+=($!)
(cd "$ROOT/server" && PORT=$TASKFLOW exec node src/server.js) > "$LOGS/demo-taskflow.log" 2>&1 & pids+=($!)
(cd "$ROOT/client" && exec node node_modules/vite/bin/vite.js --port $UI --strictPort) > "$LOGS/demo-ui.log" 2>&1 & pids+=($!)
wait_for "http://localhost:$ENGLISH/health/live"
wait_for "http://localhost:$UI/"

# Creating an account that already exists fails harmlessly.
json() { curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d "$2" "$1" || true; }
for _ in $(seq 1 20); do curl -s -o /dev/null "http://localhost:$TASKFLOW/" && break; sleep 0.5; done
json "http://localhost:$ENGLISH/api/v1/auth/register" "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"displayName\":\"Demo Learner\"}"
json "http://localhost:$TASKFLOW/api/auth/register" "{\"name\":\"Demo Learner\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"

echo
echo "  Open      http://localhost:$UI/english"
echo "  Email     $EMAIL"
echo "  Password  $PASSWORD"
echo
echo "Ctrl+C stops the demo."
wait
