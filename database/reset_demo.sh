#!/usr/bin/env bash
# ============================================================================
# Reset Demo Data Script (MySQL + MongoDB)
# Re-runs all SQL seed/trigger/procedure/view scripts and MongoDB setup
# so both databases are in a clean, predictable state before a live demo.
# ============================================================================
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

# Load .env if present
if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  source "$ROOT_DIR/.env"
  set +a
fi

MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_USER="${MYSQL_USER:-library_user}"
MYSQL_DATABASE="${MYSQL_DATABASE:-smart_library_db}"
MONGODB_URI="${MONGODB_URI:-mongodb://localhost:27017/smart_library_nosql}"

if [ -z "${MYSQL_PASSWORD:-}" ]; then
  echo "Error: MYSQL_PASSWORD is not set. Copy .env.example to .env and configure your credentials." >&2
  exit 1
fi

export MYSQL_PWD="$MYSQL_PASSWORD"

echo ">>> Resetting MySQL ($MYSQL_DATABASE on $MYSQL_HOST:$MYSQL_PORT)..."
mysql -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" "$MYSQL_DATABASE" < "$SCRIPT_DIR/seed_data.sql"
mysql -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" "$MYSQL_DATABASE" < "$SCRIPT_DIR/triggers.sql"
mysql -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" "$MYSQL_DATABASE" < "$SCRIPT_DIR/procedures.sql"
mysql -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" "$MYSQL_DATABASE" < "$SCRIPT_DIR/views.sql"

echo ">>> Resetting MongoDB..."
mongosh "$MONGODB_URI" --quiet --file "$SCRIPT_DIR/mongo_setup.js"

echo ">>> Demo data reset complete!"
