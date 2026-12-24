#!/bin/sh
set -eu
cd "$(dirname "$0")"
if command -v npm >/dev/null; then exec npm "$@"; fi
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
exec node ../.tools/package/bin/npm-cli.js "$@"
