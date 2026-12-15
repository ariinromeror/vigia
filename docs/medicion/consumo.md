# Resource usage (memory and CPU)

Measured on 2026-12-15 on the real server (laptop with 4 GB of RAM and 4 logical CPUs), release `v1.0.0-rc.2` (images `66cbf21`).
Method: `sudo bash infra/compose/measure-usage.sh 600 30` (one `docker stats` sample every 30 s for 10 minutes, 20 samples), run twice:

- **Idle:** the stack running as installed, nobody using it.
- **Under load:** the same, while `traffic-sim normal` sent about 5 requests per second to `sample-app` for the whole run (3,114 requests, 0 failed).

CPU is shown as `docker stats` reports it: percent of **one** core. The last block divides the stack total by the 4 logical CPUs to give percent of the **whole machine**.
The traffic simulator (the load) and the leftover `vigia-test-app-1` (an orphan of the old compose) are listed but counted in no total.

## Memory

| Container | Idle avg MiB | Idle peak MiB | Load avg MiB | Load peak MiB |
|---|---:|---:|---:|---:|
| vigia-api | 55.8 | 56.8 | 57.5 | 58.7 |
| vigia-worker | 62.2 | 63.5 | 62.5 | 64.1 |
| vigia-gatekeeper | 43.1 | 45.3 | 43.9 | 45.6 |
| vigia-db | 47.0 | 51.3 | 48.0 | 61.9 |
| vigia-caddy | 9.9 | 9.9 | 9.9 | 9.9 |
| vigia-sample-app | 25.0 | 25.0 | 28.0 | 31.1 |
| **Total Vigia stack** | **243.0** | **247.8** | **249.7** | **263.6** |
| job-ops (separate app) | 277.1 | 277.5 | 277.1 | 277.6 |

The stack stays under the 500 MB target: about 49 % of it idle and 53 % at the peak under load.

## CPU (percent of one core)

| Container | Idle avg | Idle peak | Load avg | Load peak |
|---|---:|---:|---:|---:|
| vigia-api | 1.0 | 10.0 | 0.7 | 8.8 |
| vigia-worker | 1.2 | 1.9 | 1.7 | 10.6 |
| vigia-gatekeeper | 1.1 | 5.3 | 1.2 | 5.8 |
| vigia-db | 4.2 | 15.5 | 4.3 | 15.7 |
| vigia-caddy | 0.0 | 0.0 | 0.0 | 0.0 |
| vigia-sample-app | 0.0 | 0.1 | 0.8 | 5.0 |
| **Total Vigia stack** | **7.5** | **22.5** | **8.7** | **24.8** |
| **Stack, % of the whole machine (4 CPUs)** | **1.9** | **5.6** | **2.2** | **6.2** |
| job-ops (separate app, % of one core) | 0.5 | 0.6 | 0.5 | 0.7 |

The stack stays under the 10 % target for CPU: 2.2 % of the machine on average under load, 6.2 % at the worst sample.

## Limits of these numbers

- Ten minutes of 30-second samples: short peaks between samples are not seen, and the peak of the total is the highest sum seen in one sample, not the sum of the individual peaks.
- The load is simple (`GET` requests to the sample app), not a day of real use. The panel itself had no one browsing it during either run.
- The database peak CPU is the same idle (15.5 %) and under load (15.7 %), so it is not caused by the simulated load; its origin was not investigated.
- An earlier memory-only measurement (2026-12-13, version `9891d08`, idle) gave 231.7 MiB on average; the difference with today's 243.0 MiB is the newer release.
