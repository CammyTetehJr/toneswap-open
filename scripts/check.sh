#!/usr/bin/env bash
# Runs all tests: lint, the type-checked build, backend tests, frontend tests.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
python="$root/backend/.venv/bin/python"

die() { echo "$1" >&2; exit 1; }
step() { printf '\n==> %s\n' "$1"; }

[[ -x "$python" ]] || die "missing backend venv: run make setup"
[[ -d "$root/frontend/node_modules" ]] || die "missing node_modules: run make setup-frontend"

step "lint"
(cd "$root/backend" && "$python" -m pyflakes app tests ../scripts)
(cd "$root/frontend" && npx eslint src)

# The backend serves the built site in its tests, so build first.
step "build"
(cd "$root/frontend" && npm run build --silent)

step "backend"
(cd "$root/backend" && "$python" -m pytest)

step "frontend"
(cd "$root/frontend" && npm test --silent)

printf '\nall checks passed\n'
