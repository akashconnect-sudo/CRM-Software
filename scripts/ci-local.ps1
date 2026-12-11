# Windows equivalent of ci-local.sh — same stage order as CI / verify.
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

New-Item -ItemType Directory -Force -Path reports/junit, reports/html, reports/coverage | Out-Null

Write-Host '==> Reset test database'
node scripts/test-db-reset.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host '==> Install (if needed)'
npm install --prefix backend
npm install --prefix frontend
npm install

Write-Host '==> verify (all stages, stop on first failure)'
node scripts/verify.mjs
exit $LASTEXITCODE
