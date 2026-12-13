# Memory measurement

Measured on 2026-12-13 on the real server (4 GB laptop), version `9891d08`, with the stack idle.
Method: `sudo bash infra/compose/measure-memory.sh 600 30` (one `docker stats` sample every 30 s for 10 minutes, 20 samples).

| Container | Average MiB | Peak MiB |
|---|---:|---:|
| vigia-api | 52.8 | 53.5 |
| vigia-worker | 57.2 | 60.2 |
| vigia-gatekeeper | 42.6 | 46.6 |
| vigia-db | 43.9 | 50.0 |
| vigia-caddy | 10.0 | 10.1 |
| vigia-sample-app | 25.2 | 26.4 |
| **Total Vigia stack** | **231.7** | **236.5** |
| job-ops (separate app) | 304.3 | 305.0 |

The Vigia stack stays under the 500 MB target (about 47 % of it, peak included).
job-ops is not part of the stack and is counted apart.
The leftover `vigia-test-app-1` (about 3 MiB) is an orphan of the old compose and is not counted.
