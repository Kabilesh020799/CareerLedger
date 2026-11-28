#!/usr/bin/env bash
# Starts the local CareerLedger stack in one command:
#   1. PostgreSQL 17 (Homebrew data dir ~/.careerledger-pg, port 5433) if not running
#   2. Redis (Homebrew, port 6379) if not running
#   3. Prisma migrations (idempotent)
#   4. Backend API (port 3000) if not running
#   5. Frontend dev server (port 5173) if not running
# Logs go to ~/.careerledger-logs. Re-running is safe; running services are reused.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PG_BIN="/opt/homebrew/opt/postgresql@17/bin"
PG_DATA="$HOME/.careerledger-pg"
PG_PORT=5433
LOG_DIR="$HOME/.careerledger-logs"
# The local database password is kept out of the repository. Define
# LOCAL_DATABASE_URL in ~/.careerledger-env, for example:
#   LOCAL_DATABASE_URL=postgresql://jobtracker:<password>@127.0.0.1:5433/jobtracker
ENV_FILE="$HOME/.careerledger-env"
if [ -f "$ENV_FILE" ]; then
  # shellcheck disable=SC1090
  . "$ENV_FILE"
fi
if [ -z "${LOCAL_DATABASE_URL:-}" ]; then
  echo "[start-local] LOCAL_DATABASE_URL is not set. Add it to $ENV_FILE and re-run." >&2
  exit 1
fi
DATABASE_URL="$LOCAL_DATABASE_URL"

mkdir -p "$LOG_DIR"

port_in_use() {
  lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
}

log() { printf '[start-local] %s\n' "$*"; }

# 1. PostgreSQL
if "$PG_BIN/pg_isready" -h 127.0.0.1 -p "$PG_PORT" >/dev/null 2>&1; then
  log "PostgreSQL already running on $PG_PORT"
else
  log "Starting PostgreSQL on $PG_PORT"
  # PostgreSQL 17 fails to start with "postmaster became multithreaded" unless a valid locale is set.
  LC_ALL=en_US.UTF-8 "$PG_BIN/pg_ctl" -D "$PG_DATA" -l "$LOG_DIR/postgres.log" -o "-p $PG_PORT" -w start >/dev/null
fi

# 2. Redis
if redis-cli ping 2>/dev/null | grep -q PONG; then
  log "Redis already running"
else
  log "Starting Redis"
  brew services start redis >/dev/null
  for _ in 1 2 3 4 5; do
    redis-cli ping 2>/dev/null | grep -q PONG && break
    sleep 1
  done
fi

# 3. Migrations
log "Applying database migrations"
(cd "$ROOT/backend" && DATABASE_URL="$DATABASE_URL" npx prisma migrate deploy >"$LOG_DIR/migrate.log" 2>&1) \
  || { log "Migration failed; see $LOG_DIR/migrate.log"; exit 1; }

# 4. Backend
if port_in_use 3000; then
  log "Backend already running on 3000"
else
  log "Starting backend on 3000 (log: $LOG_DIR/backend.log)"
  # Detach fully so the launcher's output pipe is not held open by the servers.
  DATABASE_URL="$DATABASE_URL" nohup bash -c "cd '$ROOT/backend' && exec npm run dev" \
    >"$LOG_DIR/backend.log" 2>&1 </dev/null &
fi

# 5. Frontend
if port_in_use 5173; then
  log "Frontend already running on 5173"
else
  log "Starting frontend on 5173 (log: $LOG_DIR/frontend.log)"
  nohup bash -c "cd '$ROOT/frontend' && exec npm run dev -- --host 127.0.0.1" \
    >"$LOG_DIR/frontend.log" 2>&1 </dev/null &
fi

log "Waiting for servers"
for _ in $(seq 1 30); do
  port_in_use 3000 && port_in_use 5173 && break
  sleep 1
done

log "Ready: frontend http://127.0.0.1:5173  |  backend http://127.0.0.1:3000"
