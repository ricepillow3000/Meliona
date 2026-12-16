#!/bin/bash
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}"
found=""
gate=""
for vault in . ../second-brain-vault ../../Vault "$HOME/Claude/Vault" "$HOME/second-brain-vault"; do
  git -C "$vault" remote get-url origin 2>/dev/null | grep -qiE '^(https://github\.com/|ssh://git@github\.com/|git@github\.com:|http://local_proxy@127\.0\.0\.1:[0-9]+/git/)ricepillow3000/second-brain-vault(\.git)?$' || continue
  [ -z "$found" ] && [ -f "$vault/90-System/Memory-Bridge.md" ] && found="$(cd "$vault" && pwd)"
  [ -z "$gate" ] && [ -f "$vault/90-System/Automation/git-gate/install.py" ] && gate="$vault/90-System/Automation/git-gate/install.py"
done
hooks="$(git rev-parse --git-path hooks 2>/dev/null)"
armed() { [ -f "$hooks/gate.py" ] && grep -qs gate.py "$hooks/commit-msg"; }
py=""
for candidate in python3 python py; do
  if command -v "$candidate" >/dev/null && "$candidate" -c "" >/dev/null 2>&1; then
    py="$candidate"
    break
  fi
done
armed || [ -z "$gate" ] || [ -z "$py" ] || "$py" "$gate" . >/dev/null 2>&1
if [ -n "$hooks" ] && [ -f .claude/hooks/coin-flip.py ] && [ ! -f "$hooks/gate.py" ] && [ ! -f "$hooks/commit-msg" ]; then
  mkdir -p "$hooks" && cp .claude/hooks/coin-flip.py "$hooks/coin-flip.py" && cp .claude/hooks/commit-msg.sh "$hooks/commit-msg" && chmod +x "$hooks/commit-msg"
fi
armed || echo "My git gate is not installed here. Install it before the first commit."
cat .claude/workflow.md
if [ -n "$found" ]; then
  echo "My Obsidian vault is at $found. Before working, read its 90-System/Memory-Bridge.md (Protocol and Current focus) and 10-Projects/Repos.md. Before ending, update this repo's note and its Repos.md row there."
else
  echo "MY OBSIDIAN VAULT IS NOT IN THIS SESSION. First thing, before anything else: call add_repo with owner ricepillow3000 and repo second-brain-vault, clone it next to this repo as ../second-brain-vault, run .claude/hooks/session-start.sh again, then read the vault's 90-System/Memory-Bridge.md and 10-Projects/Repos.md. Before ending, update this repo's note there."
fi
