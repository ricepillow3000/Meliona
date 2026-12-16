"""Stop hook (GEN-79): sends a reply to John back once when it runs past 250 words or has no simple visual."""
import json
import re
import sys

LIMIT, NEEDS_VISUAL = 250, 80

hook = json.load(sys.stdin)
if hook.get("stop_hook_active"):
    sys.exit(0)
last = []
for line in open(hook["transcript_path"], encoding="utf-8"):
    try:
        entry = json.loads(line)
    except ValueError:
        continue
    content = (entry.get("message") or {}).get("content") if isinstance(entry.get("message"), dict) else None
    blocks = content if isinstance(content, list) else [{"type": "text", "text": content}] if isinstance(content, str) else []
    for b in blocks:
        if entry.get("type") == "assistant" and b.get("type") == "text":
            last.append(b["text"])
        elif b.get("type") in ("tool_use", "tool_result") or entry.get("type") == "user":
            last = []
reply = "\n".join(last)
visual = re.findall(r"```.*?```|^[ \t]*\|[^\n]*\|[ \t]*$", reply, re.S | re.M)
prose = len(re.sub(r"```.*?```|^[ \t]*\|[^\n]*\|[ \t]*$", " ", reply, flags=re.S | re.M).split())
if prose > LIMIT:
    reason = f"Shorten this report to {LIMIT} words or fewer (it is {prose}): keep the result, the proof and the visual, cut the rest."
elif prose > NEEDS_VISUAL and not visual:
    reason = "Add one simple visual a 6th grader gets at a glance: a small table, or a diagram in a code block."
else:
    sys.exit(0)
print(json.dumps({"decision": "block", "reason": reason}))
