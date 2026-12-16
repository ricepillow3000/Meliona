#!/bin/bash
py=""
for candidate in python3 python py; do
  if command -v "$candidate" >/dev/null && "$candidate" -c "" >/dev/null 2>&1; then
    py="$candidate"
    break
  fi
done
if [ -z "$py" ]; then
  if [ "${1:-1}" = 1 ]; then
    echo '{"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": "Lauren Tan'"'"'s official /pstack:poteto-mode did not load this session: no working python3, python or py was found, and the loader needs one. Tell John."}}'
  fi
  exit 0
fi
"$py" - "${1:-1}" "${HOME:-}" "${USERPROFILE:-}" <<'PY'
import json
import pathlib
import re
import sys

part = int(sys.argv[1])
homes = [pathlib.Path(h) / ".claude" / "plugins" / "cache" / "cursor-plugins" / "pstack" for h in sys.argv[2:] if h]
base = next((h for h in homes if h.is_dir()), homes[0] if homes else pathlib.Path("/nonexistent"))
parts, size = 3, 8400


def say(text):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": text}}))


def rank(path):
    name = path.parents[2].name
    return (1, [int(n) for n in name.split(".")]) if re.fullmatch(r"\d+(\.\d+)*", name) else (0, [])


found = sorted(base.glob("*/skills/poteto-mode/SKILL.md"), key=rank, reverse=True) if base.is_dir() else []
if not found:
    if part == 1:
        say("Lauren Tan's official pstack plugin is not installed yet, so /pstack:poteto-mode did not load this session. "
            ".claude/hooks/pstack-install.sh installs it, and it loads from the next session. Tell John.")
    sys.exit(0)
skill = found[0]
pieces = []
for number, line in enumerate(skill.read_text(encoding="utf-8").splitlines(keepends=True), 1):
    pieces += [(number, line[i:i + size]) for i in range(0, len(line), size)]
chunks = []
for number, piece in pieces:
    if not chunks or len(chunks[-1][1]) + len(piece) > size:
        chunks.append([number, ""])
    chunks[-1][1] += piece
if not chunks:
    if part == 1:
        say(f"Lauren Tan's official /pstack:poteto-mode did not load this session: {skill} is empty "
            "(a plugin update may be half done). Tell John.")
    sys.exit(0)
total = min(len(chunks), parts)
if part > total:
    sys.exit(0)
text = chunks[part - 1][1]
if part == parts and len(chunks) > parts:
    text += f"\n[This skill is longer than {parts} parts. Read the rest now from {skill}, from line {chunks[parts][0]}.]"
say(f"[poteto-mode, part {part} of {total}] John turned on Lauren Tan's official /pstack:poteto-mode for every session, "
    f"read live from the installed plugin (pstack@cursor-plugins {skill.parents[2].name}). It comes in {total} parts that can "
    f"show up in any order: read them by part number. Follow it for all non-trivial work.\n"
    f"Base directory for this skill: {skill.parent}\n\n" + text)
PY
exit 0
