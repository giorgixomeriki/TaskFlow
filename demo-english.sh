#!/usr/bin/env bash
# Runs English Coach locally on demo databases and its own ports, next to (and
# without touching) the normal development setup from start-dev.sh.
#
#   ./demo-english.sh           start; demo progress is kept between runs
#   ./demo-english.sh --reset   start again from an empty learner
#   ./demo-english.sh --a-week-later
#                               move everything done so far eight days into the
#                               past, to see what comes back after a break
#
# DEMO_NAME=e2e ./demo-english.sh uses separate databases (taskflow_e2e, …).
#
# DEMO_PORTS=10 moves all three ports up by 10, so two demos can run at once.
#
# Needs a local Postgres on port 5432. Stop with Ctrl+C.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PEC="$ROOT/personal-english-coach"
LOGS="$ROOT/.dev-logs"
OFFSET="${DEMO_PORTS:-0}"
UI=$((5183 + OFFSET)) TASKFLOW=$((5101 + OFFSET)) ENGLISH=$((5180 + OFFSET))
EMAIL="demo@example.com" PASSWORD="Demo-Learner-1"
DB_USER="${PGUSER:-$(whoami)}"
NAME="${DEMO_NAME:-demo}"
[[ "$NAME" =~ ^[a-z0-9]+$ ]] || { echo "DEMO_NAME may only contain a-z and 0-9."; exit 1; }
TASKFLOW_DB="taskflow_$NAME" ENGLISH_DB="english_coach_$NAME"
mkdir -p "$LOGS"

pg_isready -q -h localhost -p 5432 || { echo "Start Postgres first (port 5432)."; exit 1; }
for port in $UI $TASKFLOW $ENGLISH; do
  if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then echo "Port $port is already in use. Is the demo already running?"; exit 1; fi
done

if [ "${1:-}" = "--reset" ]; then
  dropdb -h localhost -U "$DB_USER" --if-exists "$TASKFLOW_DB"
  dropdb -h localhost -U "$DB_USER" --if-exists "$ENGLISH_DB"
fi

if [ "${1:-}" = "--a-week-later" ]; then
  psql -q -h localhost -U "$DB_USER" -d "$ENGLISH_DB" -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;
UPDATE practice_session_items SET answered_on = answered_on - 8, answered_at = answered_at - interval '8 days' WHERE answered_at IS NOT NULL;
UPDATE practice_sessions SET started_at = started_at - interval '8 days', updated_at = updated_at - interval '8 days', ended_at = ended_at - interval '8 days';
UPDATE learner_mistakes SET first_missed_at = first_missed_at - interval '8 days', last_missed_at = last_missed_at - interval '8 days',
  next_review_at = next_review_at - interval '8 days', mastered_at = mastered_at - interval '8 days';
UPDATE user_vocabularies SET next_review_at = next_review_at - interval '8 days';
COMMIT;
SQL
  echo "Moved the demo learner's history eight days back."
fi

# Everything is passed explicitly, so no .env file or user secret can point the demo at real data.
secret="$(openssl rand -hex 32)"
export DATABASE_URL="postgresql://$DB_USER@localhost:5432/$TASKFLOW_DB?schema=public"
export JWT_SECRET="$secret" NODE_ENV=development ANTHROPIC_API_KEY="" ALLOW_REGISTRATION=true
export ENGLISH_SERVICE_URL="http://localhost:$ENGLISH" ENGLISH_SERVICE_KEY="$secret"
export ENGLISH_ACCOUNT_EMAIL="$EMAIL" ENGLISH_ALLOWED_TASKFLOW_EMAILS="$EMAIL"
export ConnectionStrings__Default="Host=localhost;Database=$ENGLISH_DB;Username=$DB_USER"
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

if ! psql -h localhost -U "$DB_USER" -d postgres -Atc "select datname from pg_database" | grep -qx "$ENGLISH_DB"; then
  echo "Loading content (first run only)…"
  createdb -h localhost -U "$DB_USER" "$ENGLISH_DB"
  for pack in "$PEC"/content-packs/{everyday,general,phrasal,qa,business}*.json; do
    # A pack that refers to words in a pack we don't load is rejected whole; the demo has plenty without it.
    if [ -f "$pack" ]; then run_api import-pack "$pack" >> "$LOGS/demo-import.log" 2>&1 || true; fi
  done
fi
psql -h localhost -U "$DB_USER" -d postgres -Atc "select datname from pg_database" | grep -qx "$TASKFLOW_DB" || createdb -h localhost -U "$DB_USER" "$TASKFLOW_DB"
(cd "$ROOT/server" && npx prisma migrate deploy > "$LOGS/demo-prisma.log" 2>&1)

(cd "$API" && exec dotnet bin/Debug/net10.0/PersonalEnglishCoach.Api.dll) > "$LOGS/demo-english.log" 2>&1 & pids+=($!)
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
