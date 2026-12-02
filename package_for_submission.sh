#!/usr/bin/env bash
# ============================================================================
# Package Project for Submission
# Creates a clean DBMS_submission.zip excluding secrets, virtualenvs,
# node_modules, build artifacts, and OS/Python caches, while keeping .env.example.
# ============================================================================
set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

OUT_ZIP="DBMS_submission.zip"
rm -f "$OUT_ZIP"

echo ">>> Creating clean submission archive: $OUT_ZIP"
zip -r "$OUT_ZIP" . \
  -x ".git/*" \
  -x ".env" \
  -x ".env.local" \
  -x "backend/venv/*" \
  -x "venv/*" \
  -x "frontend/node_modules/*" \
  -x "frontend/dist/*" \
  -x "frontend/.vite/*" \
  -x "*/__pycache__/*" \
  -x "__pycache__/*" \
  -x "*/.pytest_cache/*" \
  -x ".pytest_cache/*" \
  -x "*.pyc" \
  -x "*.pyo" \
  -x "*.log" \
  -x "*.DS_Store" \
  -x "$OUT_ZIP"

echo "PASS: Created $OUT_ZIP ($(du -h "$OUT_ZIP" | cut -f1))"
