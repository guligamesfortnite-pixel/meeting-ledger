#!/usr/bin/env bash
# Lint, type-check, test and build. Usage: scripts/check.sh <tools-bin-dir>
set -euo pipefail
BIN="${1:-$HOME/.local/bin}"
cd "$(dirname "$0")/.."
echo "== selene (lint)"
"$BIN/selene" src tests
echo "== rojo sourcemap"
"$BIN/rojo" sourcemap default.project.json -o sourcemap.json
echo "== luau-lsp (type check)"
"$BIN/luau-lsp" analyze --definitions="$BIN/globalTypes.d.luau" --sourcemap=sourcemap.json --no-strict-dm-types --settings=scripts/lsp-settings.json src
echo "== lune (logic tests)"
"$BIN/lune" run tests/run.luau
echo "== rojo build"
"$BIN/rojo" build default.project.json -o build/TidesOfInfamy.rbxl
ls -la build/TidesOfInfamy.rbxl
