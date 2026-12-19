# ADR 0018: Face or fingerprint sign-in with passkeys, the person always checked

Status: accepted (2026-12-19)

## Context

Signing in to the panel from the phone means a password and a six-digit code, every time the app is closed for half an
hour. The owner wants to open it with face or fingerprint, without making the panel easier to break into. The panel can
restart, stop and start apps, so a way in that is weak is worse than a slow one.

## Decisions

- **A library, not our own checks.** `@simplewebauthn/server` 14.2.1 (MIT, no audit warnings, Node 22 or later), exact
  version. Parsing attestation, COSE keys and signatures by hand is where this kind of feature breaks. Tried outside the
  repository with a simulated key: it accepts a good key and refuses a missing person check, another origin, an old
  challenge, a counter that goes back, a bad signature and garbage.
- **The person is always checked.** Face, fingerprint or PIN is required both when a key is added and when it signs in
  (`userVerification: 'required'`, `requireUserVerification: true`). A key that only proves "someone holds the phone" is
  refused.
- **The address comes from the browser, but only if it is ours.** The relying party is read from the `Origin` header and
  accepted only when it is in the same list the CSRF check uses. In production that list is the panel's own domain.
- **90 days only for a key session.** A password session keeps 30 minutes idle and 12 hours at most. A key session
  lasts 90 days from its last use and its cookie is renewed on every `GET /api/session`, or the iPhone drops it when the
  app is closed. A row marked as a key session that lost its key follows the password rules.
- **Removing a key closes its sessions at once.** The sessions of a key are deleted with it, and every open live socket
  is asked to look at its session right away, so a stolen phone is cut off in seconds, not at the next minute.
- **The code still rules.** Restarting, stopping, starting, approving rules and changing keys keep asking for a fresh
  six-digit code, also with a key session. Adding a key asks for a code. Removing one does not: it only takes access
  away, like removing a phone from the alerts, and after "close every session" it lets the owner remove a lost phone
  without waiting for another code.
- **A key can live on several Apple devices.** The iPhone keeps it in the iCloud keychain, so Safari, the installed app
  and other devices of the same account share one key. Removing it removes them all.
- **Wrong passwords do not lock the face, and the face does not reset that count.** Sign-in with a key has its own limit
  of 10 tries a minute. Both ways share the same failure window for the "failed sign-ins" alert.
- **Refusals of a key are logged as information, never as errors.** Vigía reads its own logs; a refused key would make
  a problem about itself.

## Rejected

- **Our own WebAuthn parsing.** More code to get wrong, nothing gained.
- **Letting a key session skip the code for actions.** Face would then be stronger than the password and the code
  together, which is the opposite of the goal.
- **Turning a removed key's sessions into password sessions.** They would keep a door open that the owner just closed.

## Consequences

- Going back to the previous release: the new table and columns stay unused. Sign-in is with the password again, and the
  long sessions are closed after 30 minutes without use.
- The challenges wait in memory for five minutes (at most 200). A restart only makes the person ask again.
- A key sign-in does not unlock the panel's lock-out after wrong passwords: the lock stays until it ends.
