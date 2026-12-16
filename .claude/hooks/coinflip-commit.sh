#!/bin/bash
set -euo pipefail
refuse_skip() {
  echo "coinflip-commit: drop --no-verify (-n): skipping the hooks skips the git gate and its coin" >&2
  exit 1
}
value=0
for arg in "$@"; do
  if [[ "${arg,,}" == *co-authored-by* ]]; then
    echo "coinflip-commit: take the Co-Authored-By line out of the message, the coin decides it" >&2
    exit 1
  fi
  if [ "$value" = 1 ]; then value=0; continue; fi
  case "$arg" in
    --) break ;;
    --message|--file|--reuse-message|--reedit-message|--template|--author|--date|--cleanup|--trailer|--fixup|--squash|--pathspec-from-file) value=1 ;;
    --*) if [ ${#arg} -ge 6 ] && [[ "--no-verify" == "$arg"* ]]; then refuse_skip; fi ;;
    -?*)
      rest="${arg#-}"
      while [ -n "$rest" ]; do
        ch="${rest:0:1}"; rest="${rest:1}"
        case "$ch" in
          n) refuse_skip ;;
          [mFcCt]) [ -z "$rest" ] && value=1; rest="" ;;
          [Su]) rest="" ;;
        esac
      done ;;
  esac
done
if [ -z "$(git config user.name || true)" ] || [ -z "$(git config user.email || true)" ]; then
  echo "coinflip-commit: set git config user.name and user.email first" >&2
  exit 1
fi
hooks="$(git rev-parse --git-path hooks)"
if [ -f "$hooks/gate.py" ] && [ -x "$hooks/commit-msg" ] && grep -qs gate.py "$hooks/commit-msg"; then
  echo "coin: left to the git gate, its commit-msg hook flips it" >&2
  exec git commit "$@"
fi
byte="$(od -An -N1 -tu1 /dev/urandom | tr -d ' ')"
if [ $((byte % 2)) -eq 0 ]; then
  echo "coin: heads, no co-author" >&2
  exec git commit "$@"
fi
echo "coin: tails, Co-Authored-By: Claude" >&2
exec git commit --trailer "Co-Authored-By: Claude <noreply@anthropic.com>" "$@"
