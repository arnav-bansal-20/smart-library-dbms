#!/usr/bin/env bash
# ============================================================================
# Reset Demo Data Script (MySQL + MongoDB)
# Usage:
#   ./database/reset_demo.sh         # Reload seed data, triggers, procedures, views, MongoDB + verify
#   ./database/reset_demo.sh --full  # Also drop & recreate all tables via schema.sql first
# ============================================================================
set -euo pipefail

FULL_RESET=false
for arg in "$@"; do
  case "$arg" in
    --full)
      FULL_RESET=true
      ;;
    *)
      echo "FAIL: Unknown argument '$arg'. Usage: $0 [--full]" >&2
      exit 1
      ;;
  esac
done

# 1. Verify required CLI tools are installed
if ! command -v mysql >/dev/null 2>&1; then
  echo "FAIL: 'mysql' client not found in PATH. Install MySQL client tools (e.g. brew install mysql-client) and retry." >&2
  exit 1
fi

if ! command -v mongosh >/dev/null 2>&1; then
  echo "FAIL: 'mongosh' client not found in PATH. Install MongoDB Shell (e.g. brew install mongosh) and retry." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

# 2. Load .env if present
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
  echo "FAIL: MYSQL_PASSWORD is not set. Copy .env.example to .env and configure your credentials." >&2
  exit 1
fi

export MYSQL_PWD="$MYSQL_PASSWORD"

run_mysql_step() {
  local label="$1"
  local sql_file="$2"
  if mysql -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" "$MYSQL_DATABASE" < "$sql_file"; then
    echo "PASS: $label"
  else
    echo "FAIL: $label ($sql_file)" >&2
    exit 1
  fi
}

echo ">>> Resetting MySQL ($MYSQL_DATABASE on $MYSQL_HOST:$MYSQL_PORT)..."
if [ "$FULL_RESET" = true ]; then
  run_mysql_step "MySQL schema.sql (full table recreate)" "$SCRIPT_DIR/schema.sql"
fi
run_mysql_step "MySQL seed_data.sql" "$SCRIPT_DIR/seed_data.sql"
run_mysql_step "MySQL triggers.sql" "$SCRIPT_DIR/triggers.sql"
run_mysql_step "MySQL procedures.sql" "$SCRIPT_DIR/procedures.sql"
run_mysql_step "MySQL views.sql" "$SCRIPT_DIR/views.sql"

echo ">>> Resetting MongoDB..."
if mongosh "$MONGODB_URI" --quiet --file "$SCRIPT_DIR/mongo_setup.js"; then
  echo "PASS: MongoDB mongo_setup.js"
else
  echo "FAIL: MongoDB mongo_setup.js" >&2
  exit 1
fi

echo ">>> Running seed & integrity verification checks..."
run_mysql_step "MySQL verify_seed.sql" "$SCRIPT_DIR/verify_seed.sql"

if mongosh "$MONGODB_URI" --quiet --file "$SCRIPT_DIR/verify_mongo.js"; then
  echo "PASS: MongoDB verify_mongo.js"
else
  echo "FAIL: MongoDB verify_mongo.js" >&2
  exit 1
fi

echo ">>> Demo data reset and verification complete!"
