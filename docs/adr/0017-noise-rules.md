# ADR 0017: Noise rules, approved with one code, never over a critical error

Status: accepted (2026-12-18)

## Context

Some errors repeat forever and mean nothing (a test app, a library that logs a warning as an error). They bury the real
ones. Deleting or ignoring the problem does not help: it hides one problem once, not the error that keeps coming. The goal of Vigía is a list that is short because it is true, never short because it hides a real failure.

## Decisions

- **A rule, not a deletion.** A rule names a source (`container` or `journal`), an exact subject (the container name or
  the journal unit), a pattern and a reason. A matching error is still stored and counted on its rule; it just does not
  reopen the problem or raise an alert. Remove the rule and the problem is real again. A rule can be audited, shown and undone.
- **A glob, not a regular expression.** The pattern is literal text where `*` stands for any run of characters, matched
  against the whole headline and case-sensitive. It is checked in linear time, so a hostile or careless pattern cannot
  freeze the API (no ReDoS). The subject is required and exact: there is no rule for "everything".
- **A list of what is never muted**, in `packages/shared/src/noise/never-mute.ts`, checked before any rule and also
  before the startup window:
  - kinds: `oom-kill`, `disk-error`, `service-failed`, `ssh-failed`, `ssh-login`;
  - journal units: `sshd`, `sshd-session`, `sudo`, `su`, `login`, `smartd`;
  - apps whose name starts with `vigia-backup`;
  - text containing `vigia-backup`, `out of memory`, `temperature`, `thermal` or `throttl`.

  A rule cannot touch what is not a log error at all: a stopped app, a down site, disk, memory and temperature of the
  server, backup results and panel logins. Tests with a rule that matches everything keep this fixed. Lengthening the
  list is a code change with a test; shortening it is not done.
- **Approving needs a recent code; the rest does not.** Proposing is open to the CLI, but a rule only mutes after Arin
  approves it with a fresh action code (one code for a whole batch, sharing the same lock as the other actions).
  Rejecting and removing need no code, because they can only make Vigía noisier, never quieter.
- **Claude proposes through a CLI** (`problems-cli propose-rules`), as the actor `claude-cli`, until the block that
  gives it a proper key. It can also resolve problems or mark them as test (`close-problems`), always with a reason, and
  every change goes to the audit log.

## Rejected

- **Regular expressions.** More expressive, but a bad pattern can run for minutes; the work needed to make them safe
  is larger than the problem.
- **Muting by pattern alone, across apps.** One rule would silence the same words in a service that matters.
- **A rule that takes effect when proposed.** Whoever proposes (a person or a tool) could then hide an error alone.

## Consequences

- A muted error costs one stored line and one counter; nothing is lost, only moved out of the way.
- A rule that is too wide is limited by its exact subject and by the never-mute list, not by good intentions.
- Going back to the previous release shows the muted problems as open again, because the columns they use are only
  added, never changed.
