# Resource usage (memory and CPU)

## v2.0.0-beta.6

Measured on 2026-12-22 on the real server (laptop with 4 GB of RAM and 4 logical CPUs), release `v2.0.0-beta.6` (images `777496c`).
Same method as v1: `sudo bash infra/compose/measure-usage.sh 600 30` (one `docker stats` sample every 30 s for 10 minutes, 20 samples), run twice:

- **Idle:** the stack running as installed, nobody using it.
- **Under load:** the same, while `traffic-sim normal` sent about 5 requests per second to `sample-app` for the whole run (3,269 requests, 0 failed).

CPU is shown as `docker stats` reports it: percent of **one** core. The last row of the CPU table divides the stack total by the 4 logical CPUs.
The traffic simulator (the load) is counted in no total. The separate app that ran next to Vigia in the v1 measurement is no longer on the server.

### Memory

| Container | Idle avg MiB | Idle peak MiB | Load avg MiB | Load peak MiB |
|---|---:|---:|---:|---:|
| vigia-api | 65.7 | 66.2 | 66.1 | 66.7 |
| vigia-worker | 65.2 | 66.1 | 63.6 | 66.5 |
| vigia-gatekeeper | 46.6 | 48.3 | 46.8 | 47.9 |
| vigia-db | 86.1 | 89.5 | 85.2 | 88.0 |
| vigia-caddy | 11.2 | 13.3 | 10.9 | 10.9 |
| vigia-sample-app | 26.8 | 26.8 | 27.7 | 28.8 |
| **Total Vigia stack** | **301.5** | **306.8** | **300.3** | **304.2** |

The stack stays under the 500 MB target: about 60 % of it on average and 61 % at the highest sample.

### CPU (percent of one core)

| Container | Idle avg | Idle peak | Load avg | Load peak |
|---|---:|---:|---:|---:|
| vigia-api | 0.9 | 13.6 | 0.8 | 10.3 |
| vigia-worker | 1.3 | 2.0 | 1.4 | 2.5 |
| vigia-gatekeeper | 0.8 | 2.8 | 1.4 | 5.7 |
| vigia-db | 4.6 | 20.1 | 3.8 | 15.2 |
| vigia-caddy | 0.0 | 0.2 | 0.0 | 0.0 |
| vigia-sample-app | 0.0 | 0.1 | 0.6 | 0.9 |
| **Total Vigia stack** | **7.6** | **35.4** | **8.0** | **20.0** |
| **Stack, % of the whole machine (4 CPUs)** | **1.9** | **8.9** | **2.0** | **5.0** |

The stack stays under the 10 % target for CPU: 2 % of the machine on average, 8.9 % at the worst sample (idle).

## v1 → v2

Totals of the Vigia stack. Memory in MiB, CPU in percent of the whole machine.

| | v1 idle | v2 idle | v1 load | v2 load |
|---|---:|---:|---:|---:|
| Memory, average | 243.0 | 301.5 | 249.7 | 300.3 |
| Memory, peak | 247.8 | 306.8 | 263.6 | 304.2 |
| CPU, average | 1.9 | 1.9 | 2.2 | 2.0 |
| CPU, peak | 5.6 | 8.9 | 6.2 | 5.0 |

Most of the extra memory is in two containers: the database (about +39 MiB idle) and the API (about +10 MiB).

## Before: v1

Measured on 2026-12-15 on the real server (laptop with 4 GB of RAM and 4 logical CPUs), release `v1.0.0-rc.2` (images `66cbf21`).
Method: `sudo bash infra/compose/measure-usage.sh 600 30` (one `docker stats` sample every 30 s for 10 minutes, 20 samples), run twice:

- **Idle:** the stack running as installed, nobody using it.
- **Under load:** the same, while `traffic-sim normal` sent about 5 requests per second to `sample-app` for the whole run (3,114 requests, 0 failed).

CPU is shown as `docker stats` reports it: percent of **one** core. The last block divides the stack total by the 4 logical CPUs to give percent of the **whole machine**.
The traffic simulator (the load) and the leftover `vigia-test-app-1` (an orphan of the old compose) are listed but counted in no total.

### Memory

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

### CPU (percent of one core)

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
- The load is simple (`GET` requests to the sample app), not a day of real use. The panel itself had no one browsing it during any run.
- The database had been running for 3 days and the other containers for 3 hours when v2 was measured; container ages were not recorded for v1.
- In v1 the database peak CPU was the same idle and under load; in v2 the highest peak was idle. The origin of these database peaks was not investigated.
- An earlier memory-only measurement of v1 (2026-12-13, version `9891d08`, idle) gave 231.7 MiB on average.
