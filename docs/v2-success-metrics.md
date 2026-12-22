# v2 success metrics

How v2 did against the six goals set before it was built (section 1 of the [design](superpowers/specs/2026-12-16-vigia-v2-design.md)). Checked on 2026-12-22.

**v2 was closed on 2026-12-22 by the author's decision, before goal 1 was met.** The plan was to watch the server for seven days, until 2026-12-29. What is missing is listed here as it is.

| Goal | Result | Met? |
|---|---|---|
| 1. Seven days in a row with no open problem that is noise | Watched for under an hour. No problem in that time | **No** |
| 2. From a problem to Claude working on it: one click and Enter | Done in the rehearsal, and covered by tests | **Yes** |
| 3. Know what each app is, what it is for and how much it uses | Every running container has a card and its own CPU and memory | **Yes** |
| 4. Sign in from the phone with face or fingerprint | A passkey was added on the phone and used after that | **Yes** |
| 5. Normal sign-ins make no sound; failed ones, once a day at most | True on the author's server, not on a fresh install | **Partly** |
| 6. Add a new app without touching Vigía's code | Six Docker labels and one switch, read by the gatekeeper | **Yes** |

## 1. Seven days without noise

- The count started on 2026-12-22 at 15:57 UTC, when the last repair was applied. Read from the live database at 16:15 UTC: no real problem open and none seen since. The repair was still being watched.
- "Real" leaves out test problems, start-up ones and the ones silenced by a noise rule. Counting those too, 16 problems are marked open.
- Earlier the same day the rehearsal made the test app fail on purpose, and three problems left over from trials were closed by hand. None of that is evidence for this goal.

## 2. One click and Enter

- The buttons on a problem are covered by `repair-actions.test.tsx` (13 tests, run on 2026-12-22).
- In the rehearsal on 2026-12-22 the test app was made to fail, Claude was opened with the button's link and the author approved the restart from the phone.
- Claude first proposed silencing the error instead of restarting. The author rejected that rule and the restart was proposed from a second window.

## 3. What each app is and what it uses

- Six containers stay running on the server: the five pieces of the panel and the sample app. Each one has a description in Spanish and English and 1,418 to 1,429 minutes of CPU and memory readings in the last 24 hours.
- No app of the author's own is deployed yet.
- The list of cards still holds leftovers under temporary container names, from trials and one-off runs.

## 4. Face or fingerprint

A passkey added on 2026-12-19 was used after it was added. Both sessions open on 2026-12-22 were passkey sessions from the phone.

## 5. Sign-ins and the phone

- Failed sign-ins: `login-failed` and `ssh-failed` ring after 5 failures in 10 minutes and then stay silent for 1,440 minutes, as shipped.
- The author has `ssh-failed`, `panel-login` and `ssh-login` switched off. No sign-in notice has been sent since 2026-12-15.
- **Gap:** on a fresh install `panel-login` and `ssh-login` are on and ring at every sign-in.
- **Gap:** a server coming from v1 that had saved the `ssh-failed` rule keeps its old 30 minutes. The author's does.

## 6. A new app without code

Vigía reads what an app is from [Docker labels](app-card.md), covered by `app-card.test.ts` and `app-info.test.ts`.

## Tests and memory

- On 2026-12-22: 2,852 unit and integration tests in 476 files, 93.46 % of lines covered, 153 shell tests for the installer, 115 end-to-end tests of the panel and 51 of the demo (21 skipped). The dependency audit found nothing high (one moderate).
- Memory of the whole stack: 302 MB idle and 307 MB at the highest peak, limit 500 MB ([consumption](medicion/consumo.md), measured on `v2.0.0-beta.6`).

## Still missing from v1

- Four weeks in a row with real apps.
- Nobody other than the author has followed the [install guide](install.md).
- There is no demo video. The [script](video/guion.md) is ready (in Spanish).
- No result of an [outside scan](seguridad/escaneo-externo.md) on record.
