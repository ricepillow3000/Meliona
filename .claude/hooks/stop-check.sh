#!/bin/bash
set -uo pipefail
input="$(cat)"
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
base="$(git merge-base HEAD origin/main 2>/dev/null || git rev-parse HEAD 2>/dev/null)" || exit 0
if [ -z "$(git diff --name-only "$base" --)$(git ls-files --others --exclude-standard)" ]; then
  exit 0
fi
py="$(command -v python || command -v python3 || echo python)"
log="$(mktemp)"
if "$py" -m tools.check >"$log" 2>&1; then
  rm -f "$log"
  exit 0
fi
{
  echo "python -m tools.check failed, so this turn is not done. Fix the first FAIL at its root cause, then stop again."
  grep -E '^(FAIL|ERROR)' "$log" | head -40
  echo "---- last lines ----"
  tail -25 "$log"
} >&2
rm -f "$log"
exit 2
