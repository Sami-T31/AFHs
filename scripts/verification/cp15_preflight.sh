#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

echo "[CP15] Running preflight checks in: $ROOT_DIR"

if [[ ! -f ".env" ]]; then
  echo "[CP15] ERROR: .env file not found"
  echo "[CP15] Create .env from .env.example before running this script."
  exit 1
fi

required_vars=(
  "VITE_SUPABASE_URL"
  "VITE_SUPABASE_PUBLISHABLE_KEY"
)

missing_count=0
for var_name in "${required_vars[@]}"; do
  if ! grep -Eq "^${var_name}=.+" .env; then
    echo "[CP15] ERROR: Missing required env var in .env -> ${var_name}"
    missing_count=$((missing_count + 1))
  fi
done

if (( missing_count > 0 )); then
  echo "[CP15] Env validation failed with ${missing_count} missing vars."
  exit 1
fi

echo "[CP15] Env validation passed."

echo "[CP15] Running unit tests..."
npm test

echo "[CP15] Running production build..."
npm run build

echo "[CP15] Running lint (non-blocking summary for known baseline issues)..."
if npm run lint; then
  echo "[CP15] Lint passed."
else
  echo "[CP15] Lint reported issues (see output above)."
fi

echo "[CP15] Verifying migration ordering..."
ls -1 supabase/migrations | sort

echo "[CP15] Verifying key CP14 RPCs are present in generated types..."
rg -n "admin_workflow_counts|admin_recent_workflow_events|seed_cp14_demo_data" src/integrations/supabase/types.ts

echo "[CP15] Preflight completed."
