#!/usr/bin/env bash
# Reproduce the CI pipeline locally (same stage order as verify / future ci.yml).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

mkdir -p reports/junit reports/html reports/coverage

echo "==> Reset test database"
node scripts/test-db-reset.mjs

echo "==> Install (if needed)"
npm install --prefix backend
npm install --prefix frontend
npm install

echo "==> verify (all stages, stop on first failure)"
node scripts/verify.mjs
