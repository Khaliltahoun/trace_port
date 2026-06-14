#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p logs

if ss -tln 2>/dev/null | awk '{print $4}' | grep -qE '(:|\*:)3000$'; then
  exit 0
fi

PORT=3000 nohup npm start >> logs/server.log 2>&1 &
disown
