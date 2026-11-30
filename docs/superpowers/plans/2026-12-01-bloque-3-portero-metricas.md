# Bloque 3 — Portero, métricas en vivo y comprobaciones: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 11» es **una ventana**. El orquestador (ventana principal) planifica, verifica y cierra; el agente `programador` solo recibe un paso ya detallado; el agente `lector` busca y resume. Nunca se avanza al paso siguiente en la misma ventana. Al terminar cada paso: entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` (qué y por qué + 3 preguntas de entrevista), «CONTINUAR AQUÍ» reescrito con el prompt del paso siguiente, cierre corto.

**Goal:** que el panel vea en vivo el portátil y sus apps (portero firmado + métricas cada 5 s por WebSocket + histórico), compruebe que las webs responden (también las de Render, distinguiendo «dormida» de «caída»), apunte los cortes de internet de casa y muestre el semáforo v1 en inicio, servidor, apps y detalle de app.

**Architecture:** el portero (`apps/gatekeeper`, Node sin framework, `node:http`) es el único con el socket de Docker y con `/proc`, `/sys` y la raíz del host en solo lectura. Expone una lista cerrada de operaciones firmadas (HMAC) en la red interna y **empuja** cada 5 s el estado del host y cada 15 s el de las apps a la ingesta firmada de la API. La API guarda en memoria la última muestra, la reparte por WebSocket a la web y escribe un agregado por minuto en PostgreSQL. El worker (`apps/worker`, pg-boss) hace las comprobaciones HTTP, el registro de cortes de internet y la limpieza. El esquema de base de datos pasa a `packages/db` para que lo compartan API y worker. La salud del disco (SMART) la escribe cada hora una tarea del host (instalada por Arin con `sudo`) en un archivo que el portero solo lee.

**Tech Stack:** TypeScript estricto, Node 26, pnpm workspaces, Fastify 5 + `@fastify/websocket`, Zod 4, Drizzle + PostgreSQL 18 (PGlite en pruebas), `pg-boss`, React 19 + react-i18next, uPlot (gráficas), Vitest, Playwright, Docker Compose, GitHub Actions, GHCR, Trivy, smartmontools (host).

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (§7.1, §7.2, F2a, F2, F3, F13 · 1, 2, 3, 10, §9.5 D, §10) y la sección «Bloque 3» de `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md`.

## Decisiones de Arin para este bloque (2026-12-01)

- **Webs vigiladas (Render y comprobaciones):** salen como filas más en la lista de apps, con etiqueta «En Render»; un botón «Añadir web» abre un formulario pequeño. Boceto aprobado por Arin **antes** de programarlo (Paso 9).
- **Salud del disco:** tarea pequeña del host (`vigia-smart.timer`, cada hora) que instala Arin con `sudo` y escribe `/var/lib/vigia/smart.json`. Nada de Vigía tiene permisos de administrador.

## Choques con lo ya hecho y cómo se resuelven

- El spec dice `apps/portero` y `vigia.gestionable=true`; el código usa inglés: `apps/gatekeeper` y `vigia.manageable=true` (spec §12 ya lo manda). Se sigue el inglés.
- El esquema vive en `apps/api/src/db` y el worker también lo necesita → se mueve a `packages/db` (Paso 5), con las migraciones. El contenedor `migrate` y el Dockerfile cambian de ruta.
- `security/csrf.ts` exige CSRF a todo `POST /api/` → la ingesta va bajo `/api/internal/` y se exime **solo** ese prefijo, que exige firma + IP de origen del portero; Caddy responde 404 a `/api/internal/*`.
- La IP fija de la API es literal (`172.30.0.10`) en Compose y Caddyfile; el portero toma IP fija `172.30.0.20` y ambas se pasan por variables de entorno a los programas (no se escriben en el código).

## Global Constraints

- Chat en español; código, nombres, commits, README en inglés. Secretos nunca en el chat ni en el repo; tampoco IPs reales de Tailscale ni URL de Render de Arin (viven en la base de datos del servidor).
- 0 puertos abiertos a internet. **Ningún contenedor publica puertos**; el portero escucha solo en la red interna `vigia_net`.
- Stack del panel < 500 MB de RAM en reposo, CPU < 10 % de media; **portero < 60 MB** (`mem_limit: 64m`); cada contenedor con límite de memoria.
- Portero: lista cerrada (`getHostStatus`, `listApps`, `getAppMetrics`, `streamLogs`, `restartApp`, `stopApp`, `startApp`); las tres últimas **sin ruta en la API ni botón** hasta el Bloque 6 y solo sobre contenedores con `vigia.manageable=true`.
- Firmas: HMAC-SHA256 con secreto compartido (`VIGIA_GATEKEEPER_SECRET`, 32 bytes base64, en `/opt/vigia/.env` con permisos 600) + marca de tiempo + nonce; **ventana 30 s**; anti-repetición.
- Métricas cada **5 s** en vivo; agregado **por minuto**; gráficas 1 h / 24 h / 7 d / 30 d / 1 año.
- Retención: métricas agregadas y cortes **1 año**; resultados de comprobaciones **30 días**.
- Sesión: caducidad **30 min sin uso / 12 h máximo**. Los datos en vivo **no cuentan como uso**.
- Pruebas Vitest y Playwright; cobertura ≥ 80 % en `apps/gatekeeper/src/**`, `packages/shared/src/signing/**`, `apps/api/src/auth/**` y `apps/api/src/security/**`.
- Pantallas según bocetos aprobados (`design/mockups/home.html`, `server.html`, `apps.html`, `app-detail.html`, `design/DESIGN.md`): móvil desde 375 px, claro y oscuro, es/en con todos los textos en `apps/web/src/i18n/locales/*.json`. Semáforo legible sin color (icono + texto). El bloque termina con `vectorlab-ux-skills:ux-audit`.
- CI: imágenes nuevas `vigia-gatekeeper` y `vigia-worker` con Trivy; acciones fijadas por SHA.
- **El servidor no se reinicia en este bloque** (P3 pendiente). Antes de desplegar: `ssh homelab "test -f /var/run/reboot-required && echo PENDIENTE || echo NO"`.
- `sudo` en el servidor lo escribe Arin: Claude prepara el script en el repo, lo copia con `scp`, Arin lo lanza con `ssh -t homelab "sudo bash ..."`, y Claude comprueba después sin `sudo`.
- Nada nuevo a mitad de camino: ideas a `docs/IDEAS.md`.
- **Ley de código fácil de depurar:** una cosa por archivo, carpetas por tema, ideal 100–150 líneas, tope 200 (también pruebas). Errores con nombre: cada error dice qué pasó y en qué parte (`GatekeeperError`, `IngestError`, `CheckError`… con `code`).

## Review Focus

1. **Los datos en vivo mantienen viva la sesión:** con la pestaña abierta 31 min sin tocar, el WebSocket no debe renovar la sesión; el servidor cierra con código `4401` y la web vuelve a «Entrar» con «Tu sesión ha caducado». → pruebas en Paso 6 (`live closes with 4401 after idle expiry`) y Paso 8 (web).
2. **La ingesta interna alcanzable desde fuera:** `https://server.mimbri.com/api/internal/...` desde el Mint → 404 de Caddy; y en la API, una petición sin firma o desde otra IP → 401/403 aunque venga de dentro. → pruebas en Paso 5 y comprobación con `curl` en Paso 10.
3. **Repetición tras reiniciar el portero:** una petición firmada capturada antes del reinicio se reenvía dentro de los 30 s → se rechaza (`before-start`), porque el almacén de nonces se vació. → prueba en Paso 2.
4. **Logs de Docker partidos por la mitad:** la cabecera de 8 bytes de un trozo llega en dos paquetes, o el contenedor usa TTY (sin cabeceras) → las líneas salen enteras y sin basura binaria. → prueba en Paso 4.
5. **App de Render que tarda en despertar:** primera respuesta en 40 s con 200 → «dormida», no «caída»; sin respuesta en el tiempo límite o 5xx → «caída». Y un contenedor que se reinicia en bucle sale como «reiniciándose», no como «parado». → pruebas en Pasos 4 y 7.

Fuera de pruebas automáticas y vigilado en el Paso 11: **el portero deja de informar** (cae o se cuelga) → el semáforo pasa a rojo «La parte de Vigía que mide el servidor no responde desde las HH:MM» (aviso de `server.html`) en < 35 s.

---

## Mapa de archivos (lo que crea o cambia el bloque)

```
packages/shared/src/
  signing/            canonical.ts, sign.ts, verify.ts, nonce-store.ts (+ .test.ts) — export "@vigia/shared/signing" (solo Node)
  gatekeeper-ops.ts   OpName (lista cerrada)
  metrics.ts          HostStatus, AppInfo, AppsSnapshot, MetricsRange (Zod)
  checks.ts           WebCheck, WebCheckInput, CheckStatus, CheckResult (Zod)
  traffic-light/      rules.ts, compute.ts (+ .test.ts)
  live.ts             LiveClientMessage, LiveServerMessage (Zod)
packages/db/          src/schema/{core,metrics,checks}.ts, src/client.ts, src/migrate.ts, drizzle/ (movido desde apps/api)
apps/gatekeeper/src/
  config.ts, main.ts, errors.ts
  server/             http-server.ts, ops.ts, source-guard.ts
  host/               cpu.ts, memory.ts, disk.ts, network.ts, thermal.ts, battery.ts, smart.ts, uptime-load.ts, host-status.ts
  docker/             docker-client.ts, list-apps.ts, app-metrics.ts, log-demux.ts, log-stream.ts, app-actions.ts
  reporter/           reporter.ts, send-signed.ts
  test/fixtures/      proc/, sys/, smart.json, docker/
apps/api/src/
  auth/require-session.ts, auth/peek-session.ts
  ingest/             ingest-routes.ts, signed-guard.ts
  metrics/            latest-store.ts, minute-aggregator.ts, history-query.ts, metrics-routes.ts
  gatekeeper-client/  call-op.ts, stream-logs.ts
  live/               live-hub.ts, live-route.ts, log-relay.ts
  apps/               apps-routes.ts
  checks/             checks-routes.ts, uptime.ts
  status/             traffic-light-route.ts
apps/worker/src/      config.ts, main.ts, boss.ts, checks/{run-check.ts,classify.ts,schedule.ts}, internet/{probe.ts,outages.ts}, cleanup/cleanup.ts
apps/web/src/         live/, charts/, status-light/, server/, apps/, app-detail/, web-checks/, home/ (cambia)
infra/compose/        docker-compose.yml, Caddyfile, .env.example, test-compose.sh (cambian)
infra/host/smart/     vigia-smart.service, vigia-smart.timer, install-smart.sh
apps/gatekeeper/Dockerfile, apps/worker/Dockerfile, .github/workflows/ci.yml, vitest.config.ts
docs/adr/             0003-gatekeeper-host-access.md, 0004-render-checks.md
design/mockups/       web-check-form.html (+ filas «En Render» en apps/app-rows.js)
```

---

### Bloque 3 · Paso 1 de 11 — Plan detallado (este documento)

- [x] Leer mapa, spec y código (agente `lector`); resolver choques con Arin; escribir este plan.
- [x] Arin lo aprueba (2026-12-01) → commit `docs: block 3 plan (gatekeeper, live metrics, checks)`, push a `main`, `gh run watch` hasta verde.

### Bloque 3 · Paso 2 de 11 — Firmas HMAC y anti-repetición (paquete compartido)

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` (Sonnet) escribe.

**Archivos:** crear `packages/shared/src/signing/{canonical,sign,verify,nonce-store}.ts` + pruebas al lado; `packages/shared/package.json` (export `"./signing"`; **no** se exporta desde `index.ts`, porque usa `node:crypto` y la web importa `index`); `vitest.config.ts` (umbral 80 % en `packages/shared/src/signing/**`).

**Interfaces (produce):**
- `type Audience = 'gatekeeper' | 'api'`
- `canonicalString(p: { audience: Audience; method: string; path: string; timestamp: number; nonce: string; bodySha256: string }): string` → los 6 campos unidos por `\n`, método en mayúsculas, `timestamp` en segundos Unix.
- `signRequest(secret: Buffer, req: { audience: Audience; method: string; path: string; body: string }, now = Date.now): Record<'x-vigia-timestamp' | 'x-vigia-nonce' | 'x-vigia-signature', string>` → nonce de 16 bytes aleatorios en hex; firma en hex.
- `createNonceStore(opts: { ttlMs: number; max: number; startedAtS: number }): NonceStore` con `checkAndRemember(nonce: string, timestampS: number, nowMs: number): 'ok' | 'replayed' | 'before-start' | 'overloaded'`.
- `verifyRequest(secret: Buffer, req: { audience; method; path; body; headers: Record<string, string | undefined> }, store: NonceStore, now = Date.now): { ok: true } | { ok: false; reason: 'missing-headers' | 'bad-signature' | 'stale' | 'future' | 'replayed' | 'before-start' | 'overloaded' }` → compara con `timingSafeEqual`; ventana ±30 s; comprueba firma **antes** de tocar el almacén.

- [ ] **Pruebas primero** (`verify.test.ts`, `nonce-store.test.ts`, `canonical.test.ts`):
  - `accepts a fresh signed request` → `{ ok: true }`.
  - `rejects missing headers`, `rejects a changed body` / `changed path` / `other audience` → `bad-signature`.
  - `rejects a timestamp 31 s old` → `stale`; `31 s in the future` → `future`; `accepts 29 s old`.
  - `rejects the same nonce twice` → segunda vez `replayed`.
  - `rejects requests signed before the store started` (Review Focus 3) → `before-start`.
  - `forgets nonces after ttl` y `reports overloaded when max is reached with live nonces`.
  - `bad signature does not consume the nonce` (una firma mala con nonce N no impide luego la buena con N).
- [ ] Verlas fallar; implementar; `pnpm vitest run packages/shared --coverage` → verde y ≥ 80 % en `signing/**`.
- [ ] `pnpm typecheck && pnpm lint` verde. Commit `feat(shared): hmac request signing with replay protection (block 3 step 2)`, push, CI verde.

### Bloque 3 · Paso 3 de 11 — Portero I: servidor firmado y lectura del host

**Skill:** `superpowers:subagent-driven-development` + `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos:** `apps/gatekeeper/src/{config,main,errors}.ts`, `server/{http-server,ops,source-guard}.ts`, `host/*.ts` (uno por medida), `test/fixtures/{proc,sys}/…`, `smart.json`; `packages/shared/src/metrics.ts`; `apps/gatekeeper/package.json` (scripts `dev`, `build`, `test`; dependencias solo `@vigia/shared`); `vitest.config.ts` (umbral en `apps/gatekeeper/src/**`); ADR `0003-gatekeeper-host-access.md` (por qué `node:http` sin framework, montajes de solo lectura, usuario no root con grupo de Docker, riesgo aceptado: el socket de Docker da mucho poder y por eso el portero es mínimo).

**Interfaces:**
- Consume: `verifyRequest`, `createNonceStore` (Paso 2).
- Produce en `@vigia/shared`: `HostStatus` (Zod) = `{ at: string(ISO); cpuPct: number; memUsedBytes; memTotalBytes; swapUsedBytes; swapTotalBytes; diskUsedBytes; diskTotalBytes; load1; load5; load15; netRxBps; netTxBps; uptimeS: number; tempC: number | null; battery: { levelPct: number; pluggedIn: boolean; healthPct: number | null } | null; smart: { ok: boolean; wearPct: number | null; reallocatedSectors: number | null; tempC: number | null; checkedAt: string } | null }`.
- Produce en `@vigia/shared` (`gatekeeper-ops.ts`): `OpName = 'getHostStatus' | 'listApps' | 'getAppMetrics' | 'streamLogs' | 'restartApp' | 'stopApp' | 'startApp'` (la lista cerrada, una sola vez).
- Produce en el portero: `readHostStatus(paths: HostPaths, prev: CpuSample | null, now: Date): Promise<{ status: HostStatus; cpu: CpuSample; net: NetSample }>`; `createGatekeeperServer(deps): http.Server`; `POST /v1/ops/:op` con cuerpo JSON validado por Zod por operación; respuestas JSON `{ ok: true, data } | { ok: false, error: { code, message } }`.
- Config (variables): `GATEKEEPER_PORT` (4000), `VIGIA_GATEKEEPER_SECRET`, `VIGIA_API_IP` (origen permitido), `VIGIA_API_URL`, `HOST_PROC` (`/host/proc`), `HOST_SYS` (`/host/sys`), `HOST_ROOT` (`/host/root`), `SMART_FILE` (`/host/vigia/smart.json`), `DOCKER_SOCKET`.

**Cómo leer cada medida** (decisión del plan; todas desde rutas configurables para probar con fixtures): CPU por diferencia entre dos lecturas de `proc/stat`; memoria y swap de `proc/meminfo` (`MemTotal − MemAvailable`); disco con `fs.statfs(HOST_ROOT)`; carga de `proc/loadavg`; encendido de `proc/uptime`; red sumando `sys/class/net/*/statistics/{rx,tx}_bytes` **solo** de interfaces con `device/` (físicas: sin `lo`, `docker*`, `veth*`, `br-*`, `tailscale0`); temperatura = máximo de `sys/class/hwmon/*/temp*_input` de `coretemp`, si no `thermal_zone*/temp`; batería de `sys/class/power_supply/BAT*/{capacity,status}` y salud = `energy_full / energy_full_design` (o `charge_*`), enchufado = `AC*/online`; SMART de `smart.json` (`smartctl -j`), `null` si no existe o tiene > 3 h.

- [ ] **Pruebas primero:**
  - `host/*.test.ts` con fixtures: `cpu percentage from two samples` (valores fijos → 25), `memory uses MemAvailable`, `network ignores virtual interfaces`, `battery health from energy_full_design` (→ 80), `no battery returns null`, `smart older than 3 h returns null`, `temperature prefers coretemp`.
  - `http-server.test.ts`: `rejects unsigned request with 401 and code GK_UNSIGNED`, `rejects unknown op with 404 GK_UNKNOWN_OP` (aunque esté firmada), `rejects source ip other than api with 403 GK_SOURCE`, `rejects body over 16 KB with 413`, `getHostStatus returns HostStatus` (valida con Zod), `rejects GET and other paths with 404`.
- [ ] Implementar; `pnpm vitest run apps/gatekeeper --coverage` ≥ 80 %. `pnpm typecheck && pnpm lint`.
- [ ] Prueba a mano en el Mint: arrancar el portero con `HOST_PROC=/proc HOST_SYS=/sys HOST_ROOT=/` y un script de prueba que firme `getHostStatus` → datos reales del Mint plausibles.
- [ ] Commit `feat(gatekeeper): signed server and host readers (block 3 step 3)`, push, CI verde.

### Bloque 3 · Paso 4 de 11 — Portero II: Docker, logs, reportero e imagen

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos:** `apps/gatekeeper/src/docker/*.ts`, `reporter/{reporter,send-signed}.ts`, `test/fixtures/docker/*.json`; `packages/shared/src/metrics.ts` (añade `AppInfo`, `AppsSnapshot`, `LogLine`); `apps/gatekeeper/Dockerfile`; `infra/compose/docker-compose.yml` (servicios `gatekeeper` y `test-app`), `.env.example` (`VIGIA_GATEKEEPER_SECRET`, `VIGIA_DOCKER_GID`), `infra/compose/test-compose.sh`; `.github/workflows/ci.yml` (imagen `vigia-gatekeeper` + Trivy).

**Interfaces:**
- `AppInfo = { name: string; image: string; state: 'running' | 'exited' | 'restarting' | 'paused' | 'created' | 'dead'; health: 'healthy' | 'unhealthy' | 'starting' | 'none'; manageable: boolean; restartCount: number; startedAt: string | null; cpuPct: number | null; memBytes: number | null }`; `AppsSnapshot = { at: string; apps: AppInfo[] }`; `LogLine = { at: string; stream: 'stdout' | 'stderr'; text: string }`.
- `dockerRequest(socket: string, method: string, path: string, opts?: { signal?: AbortSignal }): Promise<http.IncomingMessage>` (HTTP sobre el socket Unix con `node:http`, sin dependencias).
- `createLogDemuxer(tty: boolean): Transform` → emite `LogLine`. Algoritmo: si no hay TTY, acumular bytes hasta tener 8 de cabecera (`[stream, 0, 0, 0, size uint32 BE]`) y después `size` bytes; si hay TTY, partir por `\n`; las marcas de tiempo vienen de `timestamps=1`; una línea > 16 KB se corta.
- Ops: `listApps {}` → `AppInfo[]`; `getAppMetrics { name }` → `AppInfo` con `cpuPct`/`memBytes` (`stats?stream=false&one-shot=true`); `streamLogs { name, tail ≤ 500 }` → NDJSON por partes de `LogLine`; `restartApp | stopApp | startApp { name }` → solo si la etiqueta `vigia.manageable=true`, si no `403 GK_NOT_MANAGEABLE`. El nombre se valida con `^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$`.
- `startReporter(deps: { apiUrl; secret; intervalHostMs: 5000; intervalAppsMs: 15000 })` → `POST /api/internal/ingest/host` (`HostStatus`) y `/api/internal/ingest/apps` (`AppsSnapshot`), firmadas con `audience: 'api'`; cola en memoria de hasta 12 envíos, se descarta el más viejo; cada fallo se registra con `code: GK_REPORT_FAILED`.
- Compose: `gatekeeper` con IP `172.30.0.20` en `vigia_net`, `mem_limit: 64m`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges`, usuario `1000:${VIGIA_DOCKER_GID}`, montajes `/var/run/docker.sock`, `/proc:/host/proc:ro`, `/sys:/host/sys:ro`, `/:/host/root:ro`, `/var/lib/vigia:/host/vigia:ro`; sin `ports`. `test-app`: `traefik/whoami` fijada por digest, etiqueta `vigia.manageable=true`, `mem_limit: 32m`, en `vigia_net`, sin `ports`.

- [ ] **Pruebas primero:**
  - `log-demux.test.ts`: `splits multiplexed frames`, `header split across two chunks` (Review Focus 4), `two frames in one chunk`, `tty stream splits by newline`, `stderr frame marked stderr`, `cuts lines over 16 KB`.
  - `list-apps.test.ts` con fixture de `/containers/json?all=1`: `restarting container is restarting not exited` (Review Focus 5), `manageable from label`, `health none when no healthcheck`.
  - `app-actions.test.ts`: `refuses restart without manageable label (GK_NOT_MANAGEABLE)`, `refuses invalid name`.
  - `reporter.test.ts` (servidor HTTP de prueba): `sends signed host status every 5 s` (temporizadores falsos), `keeps at most 12 pending and drops the oldest`.
- [ ] Implementar; cobertura ≥ 80 %; `pnpm typecheck && pnpm lint`.
- [ ] `docker compose config` sin errores y `test-compose.sh` ampliado: ningún servicio tiene `ports`, el portero tiene `read_only` y `cap_drop: ALL`. `docker build` de la imagen en el Mint y `docker stats` del portero en marcha < 60 MB.
- [ ] Commit `feat(gatekeeper): docker ops, log stream, reporter and image (block 3 step 4)`, push, CI verde (imagen y Trivy incluidos).

### Bloque 3 · Paso 5 de 11 — Paquete de base de datos, ingesta firmada e histórico

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos:** mover `apps/api/src/db/*` y `apps/api/drizzle/` a `packages/db` (`@vigia/db`, exporta `createDb`, `runMigrations`, esquema); ajustar imports de la API, `apps/api/test/db.ts`, `apps/api/Dockerfile` y el servicio `migrate`. Nuevas tablas en `packages/db/src/schema/metrics.ts` + migración generada con drizzle-kit. Crear `apps/api/src/ingest/*`, `metrics/*`; cambiar `security/csrf.ts`, `config.ts`, `server.ts`, `infra/compose/Caddyfile`.

**Interfaces:**
- Tablas: `host_metric_minutes (server_id, minute timestamptz, cpu_avg, cpu_max, mem_used_avg, swap_used_avg, disk_used, temp_max null, load1_avg, net_rx_bps_avg, net_tx_bps_avg, battery_level null, PK(server_id, minute))`; `app_metric_minutes (server_id, app_name, minute, cpu_avg, mem_avg, PK(server_id, app_name, minute))`.
- Config API nueva: `VIGIA_GATEKEEPER_SECRET`, `VIGIA_GATEKEEPER_IP`, `VIGIA_GATEKEEPER_URL`.
- `signedGuard(audience: 'api')`: preHandler que exige IP de origen = `VIGIA_GATEKEEPER_IP` (403 `INGEST_SOURCE`) y firma válida (401 `INGEST_SIGNATURE` con el `reason`). `csrf.ts` exime **solo** rutas que empiezan por `/api/internal/`.
- `POST /api/internal/ingest/host` (`HostStatus`) y `/api/internal/ingest/apps` (`AppsSnapshot`) → 204; cuerpo inválido → 400 `INGEST_INVALID`.
- `createLatestStore()` → `{ setHost, getHost(): { status: HostStatus; receivedAt: Date } | null, setApps, getApps }` (en memoria; también emite evento para el Paso 6).
- `createMinuteAggregator(db, serverId)` → `{ addHost(s: HostStatus), addApps(s: AppsSnapshot), flush(): Promise<void> }`: al cambiar de minuto escribe medias/máximos con `insert … on conflict do update`; `flush()` al cerrar la API.
- `GET /api/metrics/host?range=1h|24h|7d|30d|1y` (con sesión) → `{ range, bucketS, points: { t: string; cpu; mem; swap; disk; temp; load1; rx; tx; battery }[] }`; cubos: 1h → 60 s, 24h → 300 s, 7d → 1800 s, 30d → 7200 s, 1y → 86400 s. `GET /api/apps/:name/metrics?range=` igual con `cpu`, `mem`.
- `GET /api/host/status` (con sesión) → `{ status: HostStatus; receivedAt: string }` de `latestStore`; 503 `NO_DATA` si aún no hay.
- `requireSession` (preHandler en `auth/require-session.ts`, 401 `AUTH_REQUIRED`) para las rutas nuevas de este bloque.
- Caddyfile: `respond /api/internal/* 404` antes del proxy.

- [ ] **Pruebas primero:** `ingest-routes.test.ts`: `accepts signed host status from gatekeeper ip (204)`, `rejects unsigned (401 INGEST_SIGNATURE)`, `rejects other source ip (403)` (Review Focus 2), `rejects replayed request`, `does not ask for csrf on /api/internal`, `still asks for csrf on other POST /api routes`. `minute-aggregator.test.ts`: `writes one row per minute with avg and max`, `crossing the minute flushes the previous one`, `flush on shutdown writes the open minute`. `history-query.test.ts`: `1h returns 60 buckets of 60 s`, `1y groups by day`, `invalid range is 400`, `requires session (401)`.
- [ ] Todas las pruebas de la API siguen verdes tras el movimiento (`pnpm test`); migración nueva aplicada con PGlite; `pnpm test:e2e` verde.
- [ ] `docker compose config` + `test-compose.sh` verdes; imagen de la API construye con el nuevo paquete.
- [ ] Commit `feat(api): db package, signed ingest and metrics history (block 3 step 5)`, push, CI verde.

### Bloque 3 · Paso 6 de 11 — WebSocket en vivo, apps y logs por el portero

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos:** `apps/api/src/live/*`, `gatekeeper-client/*`, `apps/apps-routes.ts`, `auth/peek-session.ts`; `packages/shared/src/live.ts`; dependencia `@fastify/websocket`.

**Interfaces:**
- `callGatekeeper<T>(op: OpName, body: object, schema: ZodType<T>): Promise<T>` (firma `audience: 'gatekeeper'`, tiempo límite 5 s, error `GatekeeperUnavailableError` → 503 `GATEKEEPER_UNAVAILABLE`); `streamGatekeeperLogs(name: string, tail: number, signal: AbortSignal): AsyncIterable<LogLine>`.
- `peekSession(db, token, now): Session | null` → valida caducidad 30 min / 12 h **sin** actualizar la última actividad.
- `GET /api/live` (WebSocket): comprueba `Origin` = `https://${VIGIA_DOMAIN}` (si no, cierra `4403`) y sesión con `peekSession` (si no, `4401`); revisa la sesión cada 60 s y cierra `4401` al caducar; máximo 5 sockets por sesión.
- `LiveClientMessage = { type: 'subscribe' | 'unsubscribe'; topic: 'host' | 'apps' | 'traffic-light' | \`logs:${string}\` }`; `LiveServerMessage = { type: 'host'; data: HostStatus } | { type: 'apps'; data: AppsSnapshot } | { type: 'traffic-light'; data: TrafficLight } | { type: 'log'; app: string; line: LogLine } | { type: 'error'; code: string }`. Mensaje inválido → `{ type: 'error', code: 'LIVE_BAD_MESSAGE' }`, sin cerrar.
- `createLogRelay()`: un solo flujo al portero por app, compartido entre suscriptores; se corta (AbortController) cuando se va el último.
- `GET /api/apps` → `AppsSnapshot` de memoria (503 `NO_DATA` si aún no hay); `GET /api/apps/:name` → `AppInfo` actual vía `getAppMetrics`.

- [ ] **Pruebas primero** (`live-route.test.ts` con `app.injectWS` o cliente `ws` contra `listen(0)`): `rejects foreign origin with 4403`, `rejects without session with 4401`, `sends host sample after ingest`, `live traffic does not refresh session` y `live closes with 4401 after idle expiry` (Review Focus 1, reloj falso: 31 min sin peticiones HTTP), `log relay opens one upstream for two subscribers and aborts after both leave`, `bad message returns LIVE_BAD_MESSAGE`. `call-op.test.ts`: `gatekeeper down gives 503 GATEKEEPER_UNAVAILABLE`.
- [ ] `pnpm test`, cobertura de `auth/**` ≥ 80 %, `typecheck`, `lint`.
- [ ] Prueba a mano en el Mint con Compose local (portero + API + test-app): un cliente WebSocket recibe `host` cada 5 s y líneas de log de `test-app`.
- [ ] Commit `feat(api): live websocket, apps and log relay (block 3 step 6)`, push, CI verde.

### Bloque 3 · Paso 7 de 11 — Worker: comprobaciones web, Render y cortes de internet

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe. Antes de programar, el orquestador lee la documentación actual de Render sobre servicios gratis que se duermen (agente `web-fetch`) y la resume en el ADR `0004-render-checks.md`; si da una señal mejor que la de abajo para distinguir «dormida», el ADR la cambia y se dice a Arin.

**Archivos:** `apps/worker/src/*` (ver mapa), `apps/worker/Dockerfile`, `packages/db/src/schema/checks.ts` + migración, `packages/shared/src/checks.ts`, `apps/api/src/checks/{checks-routes,uptime}.ts`, Compose (servicio `worker`, `mem_limit: 128m`, sin `ports`), CI (imagen `vigia-worker` + Trivy).

**Interfaces:**
- Tablas: `web_checks (id uuid, server_id, name, url, kind 'container'|'render', app_name null, interval_s, timeout_s, enabled, created_at)`; `check_results (check_id, at, status 'up'|'asleep'|'down', http_code null, duration_ms null, error_code null, índice (check_id, at))`; `internet_outages (id, server_id, started_at, ended_at null)`.
- `WebCheckInput` (Zod): `name` 1–40, `url` solo `http(s)`, `kind`, `appName` opcional, `intervalS` (container: 30–3600, defecto 60; render: 600–86400, **defecto 3600**), `timeoutS` (container 10, render 90).
- `classifyResult(kind, r: { httpCode: number | null; durationMs: number; timedOut: boolean; error: string | null }): CheckStatus` → `down` si tiempo agotado, error de red o código ≥ 500 (o ≥ 400 salvo que el ADR diga otra cosa); en `render`, 2xx/3xx con `durationMs ≥ 10000` → `asleep`; si no, `up`.
- `uptimePct(results, from, to): number | null` = (up + asleep) / total; `null` sin datos.
- pg-boss: cola `run-checks` con `schedule('* * * * *')`, que lanza las comprobaciones cuya hora ha llegado; cola `cleanup` diaria 03:30 (métricas > 365 d, resultados > 30 d, cortes > 365 d).
- Internet: `probeInternet()` cada 15 s, conexión TCP a `1.1.1.1:443` y `9.9.9.9:443` con 3 s de límite; corte = 2 sondas seguidas con los dos destinos fallando; fin = primera sonda con éxito; si el worker arranca con un corte abierto, lo continúa.
- API: `GET/POST /api/checks`, `PATCH/DELETE /api/checks/:id` (sesión + CSRF; 400 `CHECK_INVALID`, 404 `CHECK_NOT_FOUND`); `GET /api/apps/:name/uptime` → `{ pct24h, pct7d, pct30d, days: { date; status: 'up' | 'down' | 'none'; downMinutes }[30], last: CheckResult | null }`.

- [ ] **Pruebas primero:** `classify.test.ts`: `render 200 after 40 s is asleep` (Review Focus 5), `render 200 in 300 ms is up`, `render timeout is down`, `render 503 is down`, `container 200 after 40 s is up`. `outages.test.ts`: `one failed probe is not an outage`, `two failed probes open an outage at the first failure`, `success closes it with duration`, `restart continues an open outage`. `uptime.test.ts`: `asleep counts as up`, `no data is null`. `schedule.test.ts`: `runs only checks whose interval has passed`. `checks-routes.test.ts`: `render interval below 600 s is 400`, `ftp url is 400`, `requires csrf`.
- [ ] `pnpm test`, `typecheck`, `lint`; `docker compose config` + `test-compose.sh` verdes.
- [ ] Prueba a mano en el Mint: comprobación contra `http://test-app/` sale `up`; parar `test-app` → `down` en ≤ 2 min; cortar la red del contenedor worker (`docker network disconnect`) → corte abierto, reconectar → cerrado con duración.
- [ ] Commit `feat(worker): web checks, render sleep and internet outages (block 3 step 7)`, push, CI verde.

### Bloque 3 · Paso 8 de 11 — Semáforo v1, inicio y servidor en la web

**Skill:** `dataviz` (gráficas) + `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos:** `packages/shared/src/traffic-light/{rules,compute}.ts`; `apps/api/src/status/traffic-light-route.ts` (+ emisión por WebSocket cuando cambia); web: `live/{live-client,use-live}.ts`, `charts/time-chart.tsx` (uPlot), `status-light/*`, `home/*`, `server/*`, rutas y menú, `i18n/locales/{es,en}.json`.

**Interfaces:**
- `computeTrafficLight(input: { host: HostStatus | null; hostAgeS: number | null; apps: AppInfo[]; checks: { name: string; status: CheckStatus; since: string }[]; internetDownSince: string | null }): TrafficLight`, con `TrafficLight = { level: 'green' | 'yellow' | 'red'; reasons: { code: ReasonCode; subject?: string; value?: number; since?: string }[] }` (rojos primero).
- Reglas fijas (`rules.ts`): **rojo** → `gatekeeper-silent` (sin datos o `hostAgeS > 30`), `check-down`, `app-stopped` (app `manageable` en `exited`/`dead`), `app-unhealthy`, `disk-critical` (≥ 95 %). **Amarillo** → `disk-high` (≥ 85 %), `memory-high` (≥ 90 %), `swap-high` (≥ 50 %), `temp-high` (≥ 85 °C), `on-battery`, `smart-warning` (`ok: false`), `app-restarting`, `internet-down`. **Verde** sin motivos. «Dormida» no es motivo.
- Frase: clave `trafficLight.reason.<code>` con `{{subject}}`, `{{value}}`, `{{since}}`; si hay más de uno, «… y N cosas más». Ejemplo es: «Tu app {{subject}} no responde desde las {{since}}».
- `GET /api/status/traffic-light` → `TrafficLight`.
- Web: `useLive(topic)` reconecta con espera 1, 2, 5, 10 s; al recibir cierre `4401` llama al mismo camino que un 401 (vuelve a «Entrar» con «Tu sesión ha caducado»). Inicio y servidor como `home.html` y `server.html`: semáforo, KPIs, gráficas con control segmentado 1 h / 24 h / 7 d / 30 d / 1 año, aviso «La parte de Vigía que mide el servidor no responde desde las HH:MM» con `gatekeeper-silent`, «Comprobar ahora» recarga `GET /api/host/status`.

- [ ] **Pruebas primero:** `compute.test.ts`: `all fine is green with no reasons`, `disk 86 % is yellow disk-high`, `check down is red and first`, `asleep render is green`, `no host data is red gatekeeper-silent`, `host age 31 s is red`. Web (Vitest + Testing Library): `home shows phrase from first reason`, `live 4401 goes to login with expired notice` (Review Focus 1), `range control asks 7d history`, todas las claves existen en es y en. Playwright: inicio y servidor a 375 px sin desbordes, claro y oscuro.
- [ ] `pnpm test`, `pnpm test:e2e`, `typecheck`, `lint`.
- [ ] Mirar en el navegador del Mint con Compose local: los números se mueven cada 5 s; comparar con los bocetos.
- [ ] Commit `feat(web): traffic light, home and server screens (block 3 step 8)`, push, CI verde.

### Bloque 3 · Paso 9 de 11 — Apps, detalle de app y webs vigiladas en la web

**Skill:** `superpowers:test-driven-development`, al final `vectorlab-ux-skills:ux-audit`. **Modelo:** Opus orquesta, `programador` escribe.

**Primero, boceto (Arin aprueba antes de programar):** `design/mockups/web-check-form.html` (formulario lateral «Añadir web»: nombre, dirección, tipo Contenedor/Render con control segmentado, cada cuánto, app a la que pertenece) y dos filas «En Render» en `design/mockups/apps/app-rows.js`, siguiendo `DESIGN.md`. Si Arin pide cambios, se hacen en este mismo paso; si no aprueba, el paso para ahí.

**Archivos:** web `apps/*`, `app-detail/*` (logs en vivo con filtro, métricas, tarjeta de comprobación, barras de 30 días, sin botones de reiniciar/parar), `web-checks/*` (formulario, borrar con confirmación que nombra la web), i18n.

**Interfaces:** consume `GET /api/apps`, `GET /api/apps/:name`, `/metrics`, `/uptime`, `GET/POST/PATCH/DELETE /api/checks`, `useLive('apps')`, `useLive('logs:<name>')`. Las webs de Render se listan desde `/api/checks` con `kind: 'render'` y su detalle usa el mismo `app-detail` sin la parte de contenedor.

- [ ] **Pruebas primero:** `apps list marks restarting app`, `render row shows asleep as Dormida not Caída`, `log view keeps only last 1000 lines and filters text`, `leaving app detail unsubscribes logs`, `form rejects render interval under 10 min with visible message`, `delete asks naming the web`. Playwright: apps y detalle a 375 px, claro y oscuro.
- [ ] `pnpm test`, `pnpm test:e2e`, `typecheck`, `lint`.
- [ ] `vectorlab-ux-skills:ux-audit` sobre inicio, servidor, apps, detalle y formulario; arreglar lo que salga.
- [ ] Commit `feat(web): apps, app detail and watched webs (block 3 step 9)`, push, CI verde.

### Bloque 3 · Paso 10 de 11 — Despliegue en el servidor, salud del disco y URL de Render

**Skill:** `superpowers:verification-before-completion`. **Modelo:** Opus (sin `programador`, es despliegue).

**Archivos:** `infra/host/smart/{vigia-smart.service,vigia-smart.timer,install-smart.sh}` (instala `smartmontools`, crea `/var/lib/vigia` con dueño root y lectura para todos, temporizador cada hora con `smartctl -j -a <disco>` → `smart.json`), `infra/blindaje/CHECKLIST.md` (filas nuevas: portero sin puertos, `/api/internal` da 404 desde fuera, `smart.json` reciente).

- [ ] Mirar `reboot-required` (si está pendiente, se avisa a Arin y no se sigue sin su decisión).
- [ ] Arin lanza `install-smart.sh` con `sudo`; Claude comprueba sin `sudo` que `smart.json` existe y es de hace < 1 h.
- [ ] Generar `VIGIA_GATEKEEPER_SECRET` y `VIGIA_DOCKER_GID` en `/opt/vigia/.env` **en el servidor** sin mostrarlos (como en el Bloque 2 · Paso 10); subir Compose y Caddyfile; `docker compose pull && up -d`.
- [ ] Arin escribe sus URL de Render **en el panel** (formulario del Paso 9); nunca en el chat ni en el repo.
- [ ] Comprobar: `docker compose ps` todo sano; `ss -tlnp` sin puertos nuevos; `curl https://server.mimbri.com/api/internal/ingest/host` desde el Mint → 404; checklist del servidor sin FAIL.
- [ ] **Primera medición de memoria** en reposo (`docker stats --no-stream`, 3 tomas con 1 min entre ellas): por contenedor y total, apuntada en `docs/seguridad/blindaje.md`, junto a la medida del Bloque 2 (objetivo < 500 MB; portero < 60 MB).
- [ ] Commit `feat(infra): deploy gatekeeper and worker, smart timer (block 3 step 10)`, push, CI verde.

### Bloque 3 · Paso 11 de 11 — Comprobación final del bloque

**Skill:** `superpowers:verification-before-completion` + `vectorlab-ux-skills:ux-audit`. **Modelo:** Opus.

- [ ] Pruebas: rechazo sin firma, con firma > 30 s y repetida (salida de Vitest del Paso 2 y del portero) → verde; cobertura ≥ 80 % en las cuatro rutas de Global Constraints.
- [ ] **Arin, en el móvil y en el Mint:** las métricas se mueven en vivo; las gráficas muestran histórico (al menos 24 h tras un día desplegado).
- [ ] Una app de Render dormida sale «dormida», no «caída» (se mira tras una hora sin visitas).
- [ ] **Arin desenchufa el cable de internet del router** 2–3 min; al volver, el corte aparece con su duración.
- [ ] Parar el portero (`docker compose stop gatekeeper`) → semáforo rojo «La parte de Vigía que mide…» en < 35 s; arrancarlo → vuelve a verde.
- [ ] Prueba de la sesión con el panel abierto 31 min (Review Focus 1) → vuelve a «Entrar» con el aviso.
- [ ] Memoria del stack medida de nuevo y apuntada; CPU media en reposo < 10 % (`docker stats` 5 min).
- [ ] `ux-audit` final hecho; checklist del servidor sin FAIL.
- [ ] Commit `docs: close block 3 (block 3 step 11)`; «CONTINUAR AQUÍ» con el plan del Bloque 4.
