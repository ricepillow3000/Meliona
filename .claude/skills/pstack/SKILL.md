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

## This repo wins

This repo's `CLAUDE.md`, `.claude/workflow.md` and the vault's Pod Workflow win over pstack wherever they disagree:

- Helpers are this repo's researcher, builder, verifier and reviewer agents, not `poteto-agent`.
- A check is seen failing before the fix, and `python -m tools.check` passes before anything is called done.
- The git gate's commit rules stand, and pull requests follow this repo's rules, not `worker.md`'s.
- John is asked before anything irreversible or outside this repo.
