# Server checklist

Run on the server: `sudo bash ~/blindaje/checklist.sh [PREFIX]`. Output: `PASS id text` or `FAIL id text`.

| Id | What | Command | Expected |
|---|---|---|---|
| L1 | Closing the lid does not suspend | `systemd-analyze cat-config systemd/logind.conf` | `HandleLidSwitch`, `HandleLidSwitchExternalPower`, `HandleLidSwitchDocked` = `ignore` |
| L2 | Screen turns off after 60 s | `cat /sys/module/kernel/parameters/consoleblank` | `60` |
| L3 | Server name | `hostname` | `homelab` |
