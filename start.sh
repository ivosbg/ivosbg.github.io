#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install the current LTS from https://nodejs.org/" >&2
  exit 1
fi

NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])")"
if (( NODE_MAJOR < 22 )); then
  echo "This project requires Node.js 22 or newer. Detected: $(node --version)" >&2
  echo "Install a supported LTS version from https://nodejs.org/" >&2
  exit 1
fi

if [[ ! -d node_modules/gtfs-realtime-bindings || ! -d node_modules/fflate ]]; then
  echo "Installing required Node.js packages..."
  npm install --no-audit --no-fund
fi

echo "Starting Sofia Motion at http://127.0.0.1:${PORT:-4173}"
exec npm start
