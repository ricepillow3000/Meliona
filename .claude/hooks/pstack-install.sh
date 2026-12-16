#!/bin/bash
c="$(command -v claude || true)"
[ -n "$c" ] || exit 0
cd "${HOME:-/}" || exit 0
"$c" plugin list 2>/dev/null | grep -q "pstack@cursor-plugins" && exit 0
"$c" plugin marketplace add cursor/plugins >/dev/null 2>&1 || exit 0
if "$c" plugin install pstack@cursor-plugins --scope user >/dev/null 2>&1; then
  echo "Installed Lauren Tan's official pstack (pstack@cursor-plugins from github.com/cursor/plugins). It loads from the next session; until then use .claude/skills/pstack/."
fi
exit 0
