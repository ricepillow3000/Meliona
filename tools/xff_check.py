"""
Does the live site tell visitors apart, and hold one visitor to one address?
serve.py counts each visitor by the address Railway's edge reports. If that
were the edge's own, every visitor would share one and the 31st person at once
would be refused; if it changed per connection, one visitor would never be.

Two GitHub runners on two addresses run at the same time (each waits until
its partner's job is running, since GitHub may queue one behind the other):
  hold   opens new sessions until this address's 60-a-minute quota is used up,
         and keeps it used up, each with a fresh fake X-Real-IP: the limit only
         holds if Railway's edge replaces it with the real address;
  knock  opens one session every few seconds.
  judge  reads both logs: if knock was turned away while hold's quota was used
         up, every visitor is one address (FAIL). It never passes in silence:
         same address or no overlap is a SKIP that fails the run.

.github/workflows/xff-check.yml runs it once a day, by hand, and on a push that
changes the check itself - never on other pushes, since it holds one runner's
quota on the live site while it runs.

    python -m tools.xff_check hold  SITE_URL hold.json  [--as-hop IP]
    python -m tools.xff_check knock SITE_URL knock.json [--as-hop IP]
    python -m tools.xff_check judge hold.json knock.json

--as-hop adds an X-Forwarded-For hop, for a local run against serve.py with no
proxy in front; behind Railway's edge it changes nothing.
"""

import http.client
import json
import os
import secrets
import sys
import time
from pathlib import Path

from websockets.exceptions import InvalidHandshake, InvalidStatus
from websockets.sync.client import connect

SECONDS = 150
PARTNER_WAIT = 600
NEW_SESSIONS_PER_MINUTE = 60
REFUSED = 403


def knock_once(site: str, hop: str | None, spoof: bool = False) -> dict:
    """one session handshake, closed at once. refused = the server said no
    before the handshake finished; any other failure is an error, not a refusal.
    spoof sends a fresh fake X-Real-IP from a documentation range, never a real
    person's address."""
    url = site.rstrip("/").replace("https://", "wss://").replace("http://", "ws://") + "/_stcore/stream"
    headers = {"X-Forwarded-For": hop} if hop else {}
    if spoof:
        headers["X-Real-IP"] = f"203.0.113.{secrets.randbelow(256)}"
    event = {"t": time.time(), "ok": True}
    try:
        with connect(url, origin=site.rstrip("/"), subprotocols=["streamlit"],
                     additional_headers=headers, open_timeout=15):
            pass
    except InvalidStatus as exc:
        event.update(ok=False, status=exc.response.status_code)
    except (InvalidHandshake, OSError, TimeoutError) as exc:
        event.update(ok=False, error=type(exc).__name__)
    return event


def run(site: str, seconds: float, every: float, hop: str | None, spoof: bool = False) -> list[dict]:
    events, end = [], time.time() + seconds
    while time.time() < end:
        events.append(knock_once(site, hop, spoof))
        time.sleep(every)
    return events


def run_jobs() -> list[dict]:
    """this workflow run's jobs, from the GitHub API, as the runner's own token sees them."""
    conn = http.client.HTTPSConnection("api.github.com", timeout=20)
    try:
        conn.request("GET", f"/repos/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{os.environ['GITHUB_RUN_ID']}/jobs",
                     headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}",
                              "Accept": "application/vnd.github+json", "User-Agent": "xff-check"})
        resp = conn.getresponse()
        body = resp.read()
        if resp.status != 200:
            raise ValueError(f"GitHub answered {resp.status}")
        return json.loads(body)["jobs"]
    finally:
        conn.close()


def wait_for_partner(jobs, partner: str) -> str:
    """waits until the partner job is running. empty string when it is, else why not."""
    end = time.time() + PARTNER_WAIT
    while True:
        try:
            status = next((j["status"] for j in jobs() if j["name"] == partner), "missing")
        except (OSError, KeyError, ValueError, http.client.HTTPException) as exc:
            return f"could not read this run's jobs ({exc})"
        if status == "in_progress":
            return ""
        if status == "completed":
            return f"{partner} already finished, so the two runners cannot overlap"
        if time.time() >= end:
            return f"{partner} never started within {PARTNER_WAIT}s ({status}), so nothing would overlap"
        time.sleep(10)


def public_ip() -> str:
    conn = http.client.HTTPSConnection("api.ipify.org", timeout=20)
    try:
        conn.request("GET", "/")
        return conn.getresponse().read().decode().strip()
    finally:
        conn.close()


def verdict(hold: list[dict], knock: list[dict], ip_hold: str, ip_knock: str) -> tuple[str, str]:
    """PASS, FAIL or SKIP with the reason, from the two runners' logs."""
    if ip_hold == ip_knock:
        return "SKIP", f"both runners came from {ip_hold}, so this proves nothing"
    if not any(e["ok"] for e in hold):
        return "FAIL", "the site never let a session in, so the check itself is broken"
    held = [e["t"] for e in hold if e.get("status") == REFUSED]
    if not held:
        return "FAIL", f"{len(hold)} sessions from one address in {SECONDS}s and the limit never held"
    start, end = held[0], hold[-1]["t"]
    during = [e for e in knock if start <= e["t"] <= end]
    refused = [e for e in during if e.get("status") == REFUSED]
    if refused:
        return "FAIL", (f"the second runner ({ip_knock}) was turned away {len(refused)} of {len(during)} times "
                        f"while the first ({ip_hold}) was held: the site sees every visitor as one address")
    let_in = sum(e["ok"] for e in hold if start - 60 <= e["t"] < start)
    if let_in < NEW_SESSIONS_PER_MINUTE:
        return "FAIL", (f"the first runner was turned away after {let_in} sessions in a minute, "
                        f"not {NEW_SESSIONS_PER_MINUTE}: that is not serve.py's limit")
    if sum(e["ok"] for e in during) < 3:
        return "SKIP", f"only {len(during)} knocks fell while the first runner was held, too few to tell"
    first = next(i for i, e in enumerate(hold) if e["t"] == start) + 1
    return "PASS", (f"the first runner ({ip_hold}) was held from its session {first} on, "
                    f"and the second ({ip_knock}) got in {sum(e['ok'] for e in during)} of {len(during)} times meanwhile")


def main(argv: list[str]) -> int:
    mode = argv[0]
    if mode == "judge":
        logs = [json.loads(Path(p).read_text(encoding="utf-8")) for p in argv[1:3]]
        status, why = verdict(logs[0]["events"], logs[1]["events"], logs[0]["ip"], logs[1]["ip"])
        print(f"{status}  visitors are told apart by address: {why}")
        return 0 if status == "PASS" else 1
    site, out = argv[1], argv[2]
    hop = argv[argv.index("--as-hop") + 1] if "--as-hop" in argv else None
    if "GITHUB_RUN_ID" in os.environ:
        why = wait_for_partner(run_jobs, "runner (knock)" if mode == "hold" else "runner (hold)")
        if why:
            print(f"SKIP  visitors are told apart by address: {why}")
            return 1
    events = run(site, SECONDS, 0.2 if mode == "hold" else 3.0, hop, spoof=mode == "hold" and not hop)
    ip = hop or public_ip()
    with open(out, "w", encoding="utf-8") as fh:
        json.dump({"ip": ip, "events": events}, fh)
    print(f"{mode}: {len(events)} knocks from {ip}, {sum(not e['ok'] for e in events)} turned away")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
