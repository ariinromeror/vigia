# @vigia/reparar

The repairer's side on the owner's own computer: a small command-line client for the panel's
`/api/repairer/` routes, plus the `reparar` skill for Claude Code that uses it.

The key can read reports, leave notes and propose repairs. It cannot approve anything:
only the owner can, in the panel, with the 6-digit code.

## Install

```bash
bash tools/reparar/install.sh      # copies the skill to ~/.claude/skills/reparar
node tools/reparar/src/main.ts set-url https://<your panel>
# create the key in the panel (Settings → Repairer key), copy it, then:
node tools/reparar/src/main.ts save-key --from-clipboard
```

Config lives in `~/.config/vigia/repairer.env` (folder `700`, file `600`). The program refuses to run
if other users can read it (`REPAIR_CLI_CONFIG_UNSAFE`). The key never goes to the screen or the repo.

## Commands

`whoami` · `queue` · `report <problemId>` · `week` · `start <problemId>` ·
`note <repairId>` · `propose <repairId> <restart|stop|start> <app>` or `<backup|free-space>` ·
`applied <repairId>` · `noise` · `save-key --from-clipboard` · `set-url <https://…>`

Long text (notes, reasons, summaries, noise rules as JSON) always comes through the standard input.
Errors go to the error output with a `REPAIR_CLI_*` name.

## Test

```bash
pnpm --filter @vigia/reparar test -- --maxWorkers=2
```
