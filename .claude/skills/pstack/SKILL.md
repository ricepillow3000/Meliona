---
name: pstack
description: Local copy of Lauren Tan's pstack poteto-mode and unslop playbooks, for when the pstack plugin is not loaded (cloud sessions skip project plugins). Use before non-trivial code edits, bug fixes or refactors, and to unslop prose before calling work done.
---

# pstack fallback

This folder is a text-only copy of two skills from Lauren Tan's official pstack plugin: github.com/cursor/plugins, folder `harness/pstack/claude-code`, commit `ddb8f8d`, MIT (see `LICENSE`). The files under `skills/` and `docs/` are byte-identical to upstream.

Use it only when `/pstack:poteto-mode` and `/pstack:unslop` are not available. When the plugin is loaded, use the plugin.

## What to read

- Non-trivial code edit, bug fix or refactor: read `skills/poteto-mode/SKILL.md`, then the playbook it names under `skills/poteto-mode/playbooks/`.
- Starting a helper agent: its first line points at `skills/poteto-mode/worker.md`, as poteto-mode says.
- Before calling work done: run `skills/unslop/SKILL.md` over the prose you wrote.
- Cursor names in those files: map them with `docs/harness/claude-code.md`. In that file, `<pstack>` means this folder.

## Not copied

Upstream's `scripts/` (the TypeScript PR watcher and the worktree audit) are left out, because this repo installs third-party skills as guidance only. Steps that call them are skipped with one line saying so. `poteto-mode/references/bugbot-triage.md` is left out too: it is for Cursor's Bugbot, which Claude Code does not have, and one of its headings trips the git gate's excuse-word check. The other pstack skills that poteto-mode names (the principle skills, architect, swarm and the rest) come only with the full plugin. Read them on GitHub when you need one.

## What this repo keeps

pstack runs the work here. Its helpers are its own agents, `pstack:poteto-agent` and `pstack:comment-sicko`. They ship with the plugin, so without it, start a general-purpose agent whose first line is `Read <this folder>/skills/poteto-mode/worker.md before anything else.` This repo keeps only these on top of pstack:

- The `## Commits` rule in `CLAUDE.md`, with one coin per commit from the git gate, through `.claude/hooks/coinflip-commit.sh`.
- The 3 checks: the git gate, the Stop hook `.claude/hooks/stop-check.sh` (`python -m tools.check`) and the writing check `.claude/hooks/report-check.py`.
- This repo's own code rules in `CLAUDE.md` (security, design, no invented numbers).
