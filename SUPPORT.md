# Support

**[Message John on LinkedIn](https://www.linkedin.com/in/johnnguyen3000/)** · **[Open an issue on GitHub](https://github.com/ricepillow3000/Meliona/issues/new)** · **Phone: [770-265-9930](tel:+17702659930)**

**Response time: John replies within 2 business days.** This is a student
portfolio project run by one person, so that is a promise of effort, not a
service-level guarantee.

The page has no contact form and no email address: the two buttons at its foot
open LinkedIn and a new GitHub issue. An issue is public, so put no private
details in it. The footer's issue link already carries your session reference
in its title, which is best for a problem report.

## Reporting a problem

Include these four things and the problem is usually diagnosable without a
follow-up:

1. **The session reference** from the page footer (e.g. `9F3A2B7C`). It maps
   straight to that session's log lines, including any stack trace.
2. **What you clicked** - which preset or tickers, which tab, which controls.
3. **What you expected vs what happened** - a screenshot is ideal.
4. **Roughly when** (with your timezone), so the log window is easy to find.

## Expected behaviour, not bugs

- **"Ignored `XYZ` - not a valid Yahoo Finance symbol."** The ticker box only
  accepts Yahoo-shaped symbols (`BRK-B`, `EURUSD=X`, `GC=F`, `^IRX`).
- **A cap at 25 symbols.** A deliberate compute budget on a public single
  process, disclosed in the warning that fires.
- **"Excludes ..." in a scenario verdict.** Those assets did not trade in that
  historical window, so they are dropped and named rather than back-filled.
- **ISIN "unavailable".** The free feed does not publish one for every symbol.
  It is flagged, never guessed.
- **Data a few hours old.** The app serves live *end-of-day* data behind a
  freshness-aware cache; it is not, and never claims to be, real-time.
- **A model saying it refused to fit.** Several (EVT tail fit, state
  calibration) decline on thin data instead of returning a number they cannot
  support.

## Security reports

[Message John on LinkedIn](https://www.linkedin.com/in/johnnguyen3000/) with what the issue is and how to reproduce
it, and do not post the details in a public issue. Allow a reasonable window to
fix it before publishing. There is no bounty - this is a student project - but
credit goes in the commit that fixes it.

## Privacy requests

See `PRIVACY.md`. There is no account to delete. To have log lines carrying
your session reference purged early, open an issue or message John, quoting
that reference.
