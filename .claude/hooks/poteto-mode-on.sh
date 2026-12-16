#!/bin/bash
python3 - "${HOME:-/root}/.claude/plugins/cache/cursor-plugins/pstack" "${1:-1}" <<'PY'
import json
import pathlib
import re
import sys

base, part = pathlib.Path(sys.argv[1]), int(sys.argv[2])
parts, size = 3, 9000


def say(text):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": text}}))


def version(path):
    return [int(n) for n in path.parents[2].name.split(".")]


found = sorted((p for p in base.glob("*/skills/poteto-mode/SKILL.md") if re.fullmatch(r"\d+(\.\d+)*", p.parents[2].name)),
               key=version, reverse=True) if base.is_dir() else []
if not found:
    if part == 1:
        say("Lauren Tan's official pstack plugin is not installed yet, so /pstack:poteto-mode did not load this session. "
            ".claude/hooks/pstack-install.sh installs it, and it loads from the next session. Tell John.")
    sys.exit(0)
skill = found[0]
body = (f"John turned on Lauren Tan's official /pstack:poteto-mode for every session. It is loaded here, read live from "
        f"the installed plugin (pstack@cursor-plugins {skill.parents[2].name}). Follow it for all non-trivial work.\n"
        f"Base directory for this skill: {skill.parent}\n\n" + skill.read_text(encoding="utf-8"))
chunks, current = [], ""
for line in body.splitlines(keepends=True):
    if current and len(current) + len(line) > size:
        chunks.append(current)
        current = ""
    current += line
chunks.append(current)
if part > len(chunks):
    sys.exit(0)
text = chunks[part - 1]
if part == parts and len(chunks) > parts:
    text += f"\n[The skill runs past {parts} parts. Read the rest now from {skill}.]"
say(f"[poteto-mode, part {part} of {min(len(chunks), parts)}]\n" + text)
PY
exit 0
