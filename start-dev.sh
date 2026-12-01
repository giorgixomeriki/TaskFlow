#!/usr/bin/env bash
# Starts the unified TaskFlow application locally:
#   - TaskFlow Postgres + SkillArena Postgres (shared local Postgres@14, port 5432)
#   - Personal English Coach Postgres (dockerized, port 5544)
#   - TaskFlow API (Node/Express, port 5001)
#   - Personal English Coach API (.NET, port 5080)
#   - SkillArena API (.NET, port 5237)
#   - Unified frontend (Vite, port 5173)
#
# Safe to re-run: skips anything already listening on its port.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$ROOT/.dev-logs"
mkdir -p "$LOG_DIR"

port_open() {
  lsof -iTCP -sTCP:LISTEN -P 2>/dev/null | grep -q ":$1 "
}

echo "== 1/6 Local Postgres (5432 — taskflow, skillarena) =="
if port_open 5432; then
  echo "  already running"
else
  brew services start postgresql@14
  for i in $(seq 1 20); do pg_isready -h localhost -p 5432 >/dev/null 2>&1 && break; sleep 1; done
fi

echo "== 2/6 Personal English Coach Postgres (5544, docker) =="
if port_open 5544; then
  echo "  already running"
else
  docker start pec-postgres >/dev/null 2>&1 \
    || (cd "$ROOT/personal-english-coach" && docker compose up -d)
  for i in $(seq 1 20); do pg_isready -h localhost -p 5544 >/dev/null 2>&1 && break; sleep 1; done
fi

echo "== 3/6 TaskFlow API (5001) =="
if port_open 5001; then
  echo "  already running"
else
  (cd "$ROOT/server" && nohup npm run dev > "$LOG_DIR/taskflow-api.log" 2>&1 &)
fi

echo "== 4/6 Personal English Coach API (5080) =="
if port_open 5080; then
  echo "  already running"
else
  (cd "$ROOT/personal-english-coach/backend/src/PersonalEnglishCoach.Api" \
    && nohup dotnet run > "$LOG_DIR/english-coach-api.log" 2>&1 &)
fi

echo "== 5/6 SkillArena API (5237) =="
if port_open 5237; then
  echo "  already running"
else
  (cd "$ROOT/SkillArena/backend/SkillArena.API" \
    && nohup dotnet run --urls http://localhost:5237 > "$LOG_DIR/skillarena-api.log" 2>&1 &)
fi

echo "== 6/6 Unified frontend (5173) =="
if port_open 5173; then
  echo "  already running"
else
  (cd "$ROOT/client" && nohup npm run dev > "$LOG_DIR/frontend.log" 2>&1 &)
fi

echo
echo "Startup triggered. Logs in $LOG_DIR"
echo "  Frontend:            http://localhost:5173"
echo "  TaskFlow API:        http://localhost:5001"
echo "  English Coach API:   http://localhost:5080"
echo "  SkillArena API:      http://localhost:5237"
