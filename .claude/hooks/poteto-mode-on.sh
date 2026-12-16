#!/bin/bash
base="${HOME:-/root}/.claude/plugins/cache/cursor-plugins/pstack"
[ -d "$base" ] || exit 0
version="$(ls "$base" | sort -V | tail -1)"
skill="$base/$version/skills/poteto-mode"
[ -f "$skill/SKILL.md" ] || exit 0
echo "John turned on Lauren Tan's official /pstack:poteto-mode for every session. It is loaded below, read live from the installed plugin (pstack@cursor-plugins $version). Follow it for all non-trivial work."
echo "Base directory for this skill: $skill"
echo
cat "$skill/SKILL.md"
exit 0
