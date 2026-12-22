# Bloque 4 — Errores, problemas, línea de tiempo y notas: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 8» es **una ventana**. El orquestador (ventana principal) planifica, verifica y cierra; el agente `programador` solo recibe un paso ya detallado; el agente `lector` busca y resume. Nunca se avanza al paso siguiente en la misma ventana. Al terminar cada paso: entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` (qué y por qué + 3 preguntas de entrevista), «CONTINUAR AQUÍ» reescrito con el prompt del paso siguiente, cierre corto.

**Goal:** que todos los errores (logs de contenedores y journald, con SSH correcto y fallido) lleguen a Vigía, se junten en «problemas» por huella, se vean con búsqueda y filtros, se ordenen en una línea de tiempo por días, admitan notas de Arin que nunca van a la IA, completen el semáforo y se limpien solos (crudos 30 días).

**Architecture:** el portero sigue los logs de todos los contenedores (Docker `follow` + `since`), detecta las líneas de error, junta las trazas de varias líneas y manda **eventos** en lotes firmados a `POST /api/internal/ingest/events`. journald lo lee un **relevo del host** sin código propio: un socket de systemd (`/run/vigia/journal.sock`, grupo `docker`) que por cada conexión lanza `journalctl --follow -o json` con filtros, como usuario dinámico del grupo `systemd-journal`; el portero se conecta en solo lectura y clasifica cada entrada. La API agrupa al recibir (huella → `problems`, crudos → `error_events`, sin duplicados por clave), apunta la línea de tiempo (`timeline_events`, que también será la cola de entrada de las alertas del Bloque 5) y avisa a la web por WebSocket. El worker apunta en la línea de tiempo las caídas de webs y los cortes de internet, y limpia según la retención.

**Tech Stack:** TypeScript estricto, Node 26, pnpm, Fastify 5 + `@fastify/websocket`, Zod 4, Drizzle + PostgreSQL 18 (PGlite en pruebas), pg-boss, React 19 + react-i18next, Vitest, Playwright, Docker Compose, systemd (socket + plantilla de servicio en el host).

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (§7.3, F2a, F3 «problemas asociados», F4, F13 · 5 y 7, §9.5 C «entrada SSH correcta», §10 retención y tiempo real) y la sección «Bloque 4» de `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md`.

## Hechos comprobados en el servidor (2026-12-11, solo lectura)

- `rsyslog` está **inactivo** y no existe `/var/log/auth.log`: la única fuente del sistema es journald (`/var/log/journal`, grupo `systemd-journal`). systemd 259. Hay `nc` (OpenBSD, admite `-U`) y `python3`.
- Las entradas SSH las escribe **`sshd-session`** (no `sshd`), prioridad 6: `Accepted publickey for <user> from <ip> port <n> ssh2: ED25519 SHA256:…`.
- `MESSAGE_ID` del catálogo: `d9b373ed55a64feb8242e02dbe79a49c` = «Unit failed»; `fe6faa94e7774663a0da52717891d8ef` = «A process of @UNIT@ unit has been killed by the OOM killer».
- Ruido real con prioridad ≤ 3 en 7 días: `chronyd` 2772 líneas («Could not connect to <ip>:4460 (1.ntp.ubuntu.com)»), `networkctl` 38 («Interface "veth…" not found.»), `kernel` 27. La huella debe juntar cada una en **un** problema (ver normalización); el de `chronyd` queda apuntado en `docs/IDEAS.md` para revisarlo aparte.

## Decisiones de este plan (y choques con lo ya hecho)

- **journald sin root en Vigía (ADR `0005-journald-relay.md`):** la imagen del portero es Alpine (sin `journalctl`) y el formato del journal es binario; leerlo a mano es frágil. Se usa un socket de systemd con `Accept=yes`: cero código en el host, cada conexión es un `journalctl` nuevo con `DynamicUser=yes`, `SupplementaryGroups=systemd-journal`, sin red y con `MemoryMax=32M`. El socket es `root:docker 0660`: solo lo abre quien ya está en el grupo `docker` (el portero), así que no da poder nuevo. El portero lo monta en **solo lectura** (`/run/vigia:/host/vigia-run:ro`). Lo instala Claude con `sudo` (autorizado) en el Paso 2.
- **Agrupar en la API al recibir, no en el worker (ADR `0006-problems-grouping.md`):** §7.3 dice «worker», pero así se cumple < 5 s sin colas ni avisos entre procesos, y hay un solo escritor de `problems`. El worker sigue con lo periódico (caídas de webs en la línea de tiempo, limpieza) y en los Bloques 5 y 7 leerá `timeline_events` y `problems`.
- **Sin duplicados al reconectar:** cada evento lleva `key` (sha256). journald: `sha256("journal|" + __CURSOR)`; contenedor: `sha256("container|" + app + "|" + at + "|" + stream + "|" + text)`. Índice único `(server_id, event_key)`; el relevo vuelve a mandar los últimos 10 min en cada conexión y el portero pide a Docker `since = último visto` (o `ahora − 120 s` al arrancar): lo repetido se ignora.
- **Entrada SSH correcta = suceso, no problema:** `ssh-login` va solo a la línea de tiempo (tipo nuevo «Entrada SSH», no estaba en el boceto; lo pide el mapa). `ssh-failed` es un problema con huella fija («Entradas por SSH fallidas», como el boceto). Ojo: cada `ssh homelab "…"` de Claude es una entrada y saldrá en la línea de tiempo; es lo correcto.
- **Notas aisladas para que nunca lleguen a la IA:** tabla propia `problem_notes`, rutas propias (`/api/problems/:id/note`), `GET /api/problems/:id` **no** lleva la nota (solo `hasNote`), y una prueba falla si algún archivo fuera de `apps/api/src/problems/notes/` (y del esquema) importa `problemNotes`.
- **Diferencias con los bocetos aprobados:** la tarjeta de explicación de la IA de `problem-detail.html` no se pinta hasta el Bloque 7 (sin hueco vacío); «Veces que ha pasado» lista las últimas 50 apariciones (cuándo + mensaje) sin la columna «Duró», que pide episodios → `docs/IDEAS.md`. Lo demás sigue `problems.html`, `problem-detail.html`, `timeline.html` y la tarjeta «Problema abierto» de `app-detail.html`.

## Global Constraints

- Chat en español; código, nombres, commits, README y ADR en inglés. Secretos nunca en el chat ni en el repo; tampoco IPs reales ni usuarios reales: las muestras de journald se anonimizan (`100.64.0.1`, usuario `alice`) antes de ser fixtures.
- 0 puertos abiertos a internet; ningún contenedor publica puertos. El relevo no abre red (`PrivateNetwork=yes`).
- Portero < 60 MB (`mem_limit: 64m` sin cambiar), con seguimiento de todos los contenedores y del journal. Stack < 500 MB en reposo, CPU < 10 %.
- **Un error aparece en el panel en < 5 s** (contenedor ya seguido): lote del portero cada **1000 ms** o al llegar a **100** eventos; WebSocket avisa al momento.
- Límites del portero: **20 eventos/s por fuente** (app o `journal`), cola de **500** eventos (se tira el más viejo), mensaje cortado a **4096** caracteres, traza de hasta **30** líneas, línea del journal > **64 KB** descartada. Lo tirado se cuenta y se escribe cada 60 s con `GK_EVENTS_DROPPED`.
- Retención: `error_events` **30 días** (por `at`); `problems` **365 días** desde `last_seen` (borra sus eventos y su nota); `timeline_events` **365 días** desde `coalesce(ended_at, at)` y nunca uno abierto. Limpieza diaria 03:30 (la cola `cleanup` ya existe).
- Sesión: rutas nuevas con `requireSession`; las que cambian algo (`PATCH`, `PUT`, `DELETE`) también con CSRF. La ingesta, firmada como en el Bloque 3 (`signedGuard`, IP del portero).
- Notas: 1–4000 caracteres, una por problema, se pintan como **texto** (nunca HTML), nunca se mandan a la IA ni salen en otra respuesta que no sea la suya.
- Pantallas según bocetos (`design/mockups/problems.html`, `problem-detail.html`, `timeline.html`, `app-detail.html`, `design/DESIGN.md`): móvil desde 375 px, claro y oscuro, es/en con todos los textos en `apps/web/src/i18n/locales/*.json`, estados vacíos como en los bocetos. Se cierra con `vectorlab-ux-skills:ux-audit`.
- Cobertura ≥ 80 % en `apps/gatekeeper/src/**` (sigue) y en `apps/api/src/problems/**`.
- **Ley de código fácil de depurar:** una cosa por archivo, carpetas por tema, ideal 100–150 líneas, tope 200 (también pruebas). Errores con nombre y `code`: `GK_JOURNAL_UNAVAILABLE`, `GK_LOG_FOLLOW_FAILED`, `GK_EVENTS_DROPPED`, `INGEST_INVALID`, `EVENTS_STORE_FAILED`, `PROBLEM_NOT_FOUND`, `PROBLEM_INVALID`, `NOTE_NOT_FOUND`, `NOTE_INVALID`, `TIMELINE_INVALID`.
- Nada nuevo a mitad de camino: ideas a `docs/IDEAS.md`. `sudo` en el servidor: Claude con `~/privado/home_lab/sudo.txt` por `sudo -S`, sin mostrarla. No se commitean los cambios ajenos de `infra/` ni `docs/BITACORA-servidor-antigua.md`.

## Review Focus

1. **Lo repetido al reconectar no suma:** el relevo reenvía 10 min de journal en cada conexión y el portero repite 120 s de Docker al arrancar → la misma `key` dos veces cuenta **una**. → prueba `replayed events do not change the count` (Paso 4).
2. **Un evento viejo no reabre un problema resuelto:** solo se reabre si llega un evento con `at > resolved_at`; un evento anterior (portero caído un rato) suma al contador pero deja «resuelto». → pruebas `new event after resolve reopens` y `older event does not reopen` (Paso 4).
3. **Tormenta de errores:** una app que escupe 1000 errores/s → el portero manda ≤ 20/s de esa app, la cola no pasa de 500 y las demás fuentes siguen pasando; en la API, 100 eventos con la misma huella en un lote son **un** `upsert` con `count + 100`. → pruebas en Pasos 3 y 4.
4. **Trazas de varias líneas:** un `Error` con 12 líneas `    at …` es **un** evento; una traza de Python se agrupa por su **última** línea (`ValueError: …`), no por `Traceback (most recent call last):`. Y una línea `LOG:` de Postgres por stderr **no** es error. → pruebas en Pasos 3 y 4.
5. **La nota se escapa:** `GET /api/problems/:id` no trae el texto; una nota con `<img src=x onerror=…>` se ve como texto; ningún archivo fuera de `problems/notes/` importa la tabla. → pruebas en Pasos 5 y 6.

---

## Mapa de archivos (lo que crea o cambia el bloque)

```
infra/host/journal/        vigia-journal.socket, vigia-journal@.service, install-journal.sh
docs/adr/                  0005-journald-relay.md, 0006-problems-grouping.md
packages/shared/src/       events.ts, problems.ts, timeline.ts, live.ts (cambia), traffic-light/{types,rules,compute}.ts (cambian)
apps/gatekeeper/src/
  events/                  detect-error.ts, event-assembler.ts, classify-journal.ts, parse-journal-line.ts, event-key.ts,
                           container-follower.ts, journal-reader.ts, event-sender.ts, rate-limit.ts (+ .test.ts)
  docker/stream-logs.ts    (acepta `sinceS`), config.ts (JOURNAL_SOCKET), main.ts (arranca seguidor, lector y emisor)
  test/fixtures/journal/   ssh-accepted.ndjson, ssh-failed.ndjson, unit-failed.ndjson, oom.ndjson, chronyd.ndjson
packages/db/src/           schema/{problems,timeline}.ts, timeline/write.ts, drizzle/0003_*.sql
apps/api/src/
  problems/grouping/       normalize.ts, fingerprint.ts, record-events.ts
  problems/                problems-routes.ts, problems-query.ts, problem-status.ts
  problems/notes/          notes-routes.ts
  ingest/events-route.ts   timeline/{app-transitions.ts,timeline-routes.ts,timeline-query.ts}
  live/change-hub.ts       (temas `problems` y `timeline`), status/traffic-light-service.ts (cambia)
apps/worker/src/           checks/check-transitions.ts, internet/outages.ts (cambia), cleanup/cleanup.ts (cambia)
apps/web/src/              problems/, problem-detail/, timeline/, app-detail/problem-card.tsx, i18n/locales/*.json
infra/compose/             docker-compose.yml (montaje /run/vigia), provoke-error.sh; infra/blindaje/CHECKLIST.md (filas W1–W3)
```

---

### Bloque 4 · Paso 1 de 8 — Plan detallado (este documento)

- [x] Leer mapa, spec, bitácora, bocetos y código; comprobar journald en el servidor (solo lectura); escribir este plan.

### Bloque 4 · Paso 2 de 8 — Relevo de journald en el host y contratos compartidos

**Skill:** `superpowers:test-driven-development` (contratos) + `superpowers:verification-before-completion` (host). **Modelo:** Opus; `programador` para los contratos.

**Archivos:** `infra/host/journal/*`, ADR `0005-journald-relay.md`, `packages/shared/src/{events,problems,timeline}.ts` (+ pruebas), fixtures anonimizadas en `apps/gatekeeper/src/test/fixtures/journal/`.

**Interfaces (produce):**
- `vigia-journal.socket`: `ListenStream=/run/vigia/journal.sock`, `Accept=yes`, `SocketUser=root`, `SocketGroup=docker`, `SocketMode=0660`, `DirectoryMode=0755`, `MaxConnections=2`, `WantedBy=sockets.target`.
- `vigia-journal@.service`: `ExecStart=/usr/bin/journalctl --follow --no-tail --since=-10min --output=json --output-fields=MESSAGE,PRIORITY,SYSLOG_IDENTIFIER,_SYSTEMD_UNIT,UNIT,_TRANSPORT,MESSAGE_ID PRIORITY=0 PRIORITY=1 PRIORITY=2 PRIORITY=3 + SYSLOG_IDENTIFIER=sshd SYSLOG_IDENTIFIER=sshd-session + MESSAGE_ID=d9b373ed55a64feb8242e02dbe79a49c MESSAGE_ID=fe6faa94e7774663a0da52717891d8ef`; `StandardInput=socket`, `StandardOutput=socket`, `StandardError=journal`, `DynamicUser=yes`, `SupplementaryGroups=systemd-journal`, `PrivateNetwork=yes`, `ProtectSystem=strict`, `ProtectHome=yes`, `NoNewPrivileges=yes`, `CapabilityBoundingSet=`, `MemoryMax=32M`. `install-journal.sh` copia, `daemon-reload`, `enable --now vigia-journal.socket` (idempotente).
- `EventSource = 'container' | 'journal'`; `EventKind = 'app-error' | 'service-failed' | 'oom-kill' | 'disk-error' | 'system-error' | 'ssh-failed' | 'ssh-login'`.
- `RawEvent = { key: string /^[0-9a-f]{64}$/; at: ISO; source; kind; app: string | null; unit: string | null; message: string (1–4096); fields: { user?: string; ip?: string; process?: string } }`; `EventsBatch = { events: RawEvent[] (1–100) }`.
- `ProblemStatus = 'open' | 'resolved' | 'ignored'`; `ProblemSummary = { id; source; kind; title; subject: string | null; apps: string[]; status; count; firstSeen; lastSeen }`; `ProblemDetail = ProblemSummary & { sample: string; resolvedAt: string | null; reopenedAt: string | null; reopenCount: number; hasNote: boolean }`; `ProblemOccurrence = { at; message; app: string | null }`; `ProblemListQuery = { q?: string ≤ 100; app?; source?; status?; from?; to?; page: int ≥ 1 = 1 }`; `ProblemStatusInput = { status: ProblemStatus }`; `NoteInput = { body: string 1–4000 (trim) }`; `ProblemNote = { body; updatedAt }`.
- `TimelineKind = 'app-down' | 'problem-new' | 'problem-reopened' | 'internet-outage' | 'ssh-login' | 'action' | 'maintenance'`; `TimelineEvent = { id; at; endedAt: string | null; kind; subject: string | null; app: string | null; problemId: string | null; data: Record<string, string | number> }`; `TimelineQuery = { from?; to?; kind?: TimelineKind[]; app?; q?; limit: 1–500 = 200 }` (por defecto últimos 7 días; `to − from` ≤ 366 días).

- [ ] Arin aprobó el plan → commit `docs: block 4 plan (errors, problems, timeline, notes)` (solo el plan y `docs/aprendizaje/APRENDIZAJE.md`).
- [ ] **Pruebas primero** (contratos): `rejects event key that is not 64 hex`, `rejects message over 4096 chars`, `batch of 0 or 101 events is invalid`, `note body of only spaces is invalid`, `timeline range over 366 days is invalid`, `list query page defaults to 1`.
- [ ] Implementar; `pnpm vitest run packages/shared`, `typecheck`, `lint` en verde.
- [ ] Host: copiar `infra/host/journal/` al servidor, `install-journal.sh` con `sudo`. Comprobar: `stat -c '%U:%G %a' /run/vigia/journal.sock` → `root:docker 660`; `timeout 5 nc -U /run/vigia/journal.sock | head -3` (como `arin`, que está en `docker`; si no, con `sudo -u`) da JSON con `__CURSOR`; una entrada SSH nueva aparece con `SYSLOG_IDENTIFIER: sshd-session`; `systemctl show 'vigia-journal@*' -p MemoryCurrent` < 32 MB.
- [ ] Guardar muestras reales **anonimizadas** (IP → `100.64.0.1`, usuario → `alice`, cursor y boot cambiados) como fixtures: accepted, failed (`ssh nadie@…` → `Invalid user nadie from …`), unit-failed (provocado con `systemd-run --unit=vigia-fail-test /bin/false` y borrado después), chronyd. OOM sin muestra real: fixture escrita a mano con el texto del kernel `Memory cgroup out of memory: Killed process 1234 (node) …`.
- [ ] ADR 0005. Commit `feat(infra): journald relay socket and shared event contracts (block 4 step 2)`, push, CI verde.

### Bloque 4 · Paso 3 de 8 — Portero III: errores de contenedores, journal y envío

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces:**
- Consume: `RawEvent`, `EventsBatch` (Paso 2), `streamLogs`, `listApps`, `sendSigned` (Bloque 3).
- `detectErrorLine(line: LogLine): { isError: boolean; message: string }`. Algoritmo: si la línea es un objeto JSON, el nivel sale de `level | severity | lvl | log.level` (texto `error|err|fatal|critical|crit|panic|emerg|alert` o número ≥ 50 → error; otro valor → no) y el mensaje de `msg | message | error.message | err.message`. Si es texto, se busca en los **primeros 80** caracteres el **primer** token de nivel: en mayúsculas `ERROR ERR FATAL CRITICAL CRIT PANIC EMERG ALERT SEVERE` → error; `INFO DEBUG TRACE WARN WARNING NOTICE LOG STATEMENT DETAIL HINT` → no; también `[error]`/`level=error` y familia sin importar mayúsculas. Sin nivel: error solo si `stream === 'stderr'`.
- `createEventAssembler(opts: { windowMs: 300; maxLines: 30; maxChars: 4096; emit: (e: { at; message }) => void; now })` con `push(line: LogLine, isError: boolean)` y `flush()`: una línea de error abre un evento; las de continuación (empiezan por espacio o tab, `Caused by:`, `... N more`) en ≤ 300 ms se añaden; si la cabeza es `Traceback (most recent call last):`, también se añade la primera línea sin sangría que case `^[\w.]+(Error|Exception|Exit|Interrupt)\b` y cierra el evento. Continuación sin evento abierto → se ignora.
- `parseJournalLine(text: string): JournalEntry | null` (`MESSAGE` puede venir como array de bytes → UTF-8) y `classifyJournalEntry(e: JournalEntry): RawEvent | null`, en este orden: `sshd|sshd-session` + `^Accepted \S+ for (\S+) from (\S+)` → `ssh-login`; `^(Failed \S+ for (invalid user )?(\S+) from (\S+)|Invalid user (\S*) from (\S+)|Connection closed by (authenticating|invalid) user (\S+) (\S+))` → `ssh-failed`; otra línea de SSH → `null`. `MESSAGE_ID` d9b373… → `service-failed` (`unit = UNIT ?? _SYSTEMD_UNIT`); fe6faa… o `(Memory cgroup )?[Oo]ut of memory: Killed process \d+ \((.+?)\)` → `oom-kill` (`fields.process`); `_TRANSPORT=kernel` + `I/O error|EXT4-fs error|Buffer I/O error|critical medium error|blk_update_request` → `disk-error`; `PRIORITY ≤ 3` → `system-error` (`unit = SYSLOG_IDENTIFIER`). `at` = `__REALTIME_TIMESTAMP` (µs).
- `eventKey(parts: string[]): string` (sha256 hex de las partes unidas por `|`).
- `createContainerFollower(deps: { listRunning: () => Promise<string[]>; follow: (app, sinceS, signal) => AsyncIterable<LogLine>; onLine: (app: string, line: LogLine) => void; nowS })` → `{ refresh(): Promise<void>; stop(): void }`: abre un seguimiento por app nueva con `since = último at visto ?? nowS − 120`, cierra el de las apps que ya no están, y uno que se corta se reabre en el siguiente `refresh` (cada 15 s, junto al informe de apps). Errores → `GK_LOG_FOLLOW_FAILED <app>`.
- `startJournalReader(deps: { socketPath; onEntry: (e: JournalEntry) => void; log; backoffMs: [1000, 2000, 5000, 10000, 30000] })` → `{ stop() }`; socket que no existe → un solo `GK_JOURNAL_UNAVAILABLE` y reintento cada 30 s, sin caerse.
- `createEventSender(deps: { send; flushMs: 1000; maxBatch: 100; maxQueue: 500; perSourcePerS: 20; log; now })` → `{ push(e: RawEvent): void; flush(): Promise<void>; stop(): void }` → `POST /api/internal/ingest/events`, firmado `audience: 'api'`; si falla, el lote vuelve a la cola.
- `streamLogs(socket, name, tail, signal?, sinceS?)`: con `sinceS` pide `tail=all&since=<sinceS>`. Config `JOURNAL_SOCKET` (defecto `/host/vigia-run/journal.sock`). Compose: montaje `/run/vigia:/host/vigia-run:ro` en `gatekeeper`.

- [ ] **Pruebas primero:** `detect-error.test.ts`: `pino level 50 is error`, `json level info is not`, `postgres LOG on stderr is not error` (RF 4), `INFO no error is not error` (primer token manda), `nginx [error] is error`, `stderr without level is error`, `stdout without level is not`. `event-assembler.test.ts`: `node stack with 12 at-lines is one event` (RF 4), `python traceback keeps the final error line`, `continuation after 300 ms is dropped`, `cuts at 30 lines`. `classify-journal.test.ts` con las fixtures del Paso 2: accepted → `ssh-login` con `user: 'alice'`, invalid user → `ssh-failed`, unit failed → `service-failed` con unidad, oom → `process: 'node'`, chronyd → `system-error`, sshd `Received disconnect` → `null`, `MESSAGE` en bytes. `event-sender.test.ts` (reloj falso): `flushes every 1000 ms`, `flushes at 100 events`, `one app at 1000 errors per second sends at most 20 per second and others still pass` (RF 3), `queue keeps 500 and drops oldest`, `failed send keeps the batch`. `container-follower.test.ts`: `new app follows since now minus 120 s`, `reconnect uses last seen time`, `stops following a removed app`. `journal-reader.test.ts` (servidor Unix de prueba): `missing socket logs once and retries`, `reconnects after the relay closes`, `line over 64 KB is dropped`.
- [ ] Implementar; `pnpm vitest run apps/gatekeeper --coverage` ≥ 80 %; `typecheck`, `lint`; `docker compose config` + `test-compose.sh` verdes.
- [ ] Prueba a mano en el Mint: portero con Docker local y un receptor de prueba; un contenedor que escribe `ERROR boom 1..3` por stderr → 3 eventos en un lote en < 2 s.
- [ ] Commit `feat(gatekeeper): container error events, journal reader and event sender (block 4 step 3)`, push, CI verde.

### Bloque 4 · Paso 4 de 8 — Base de datos, huella, agrupación e ingesta

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces:**
- Tablas (`packages/db/src/schema/problems.ts`, `timeline.ts`, migración `0003` con drizzle-kit):
  - `problems (id uuid, server_id, fingerprint text, source, kind, title text ≤ 200, subject text null, sample text, apps text[] default '{}' (máx. 20), status default 'open', count int, first_seen, last_seen, resolved_at null, reopened_at null, reopen_count int default 0)`; único `(server_id, fingerprint)`; índice `(server_id, status, last_seen desc)`.
  - `error_events (id bigserial, server_id, problem_id → problems on delete cascade, event_key text, at, source, kind, app_name null, unit null, message text)`; único `(server_id, event_key)`; índices `(problem_id, at desc)` y `(at)`.
  - `problem_notes (problem_id uuid PK → problems on delete cascade, body text, updated_at)`.
  - `timeline_events (id uuid, server_id, at, ended_at null, kind, subject null, app_name null, problem_id null → problems on delete set null, ref_id text null, data jsonb default '{}', dedupe_key text null)`; único `(server_id, dedupe_key)`; índices `(server_id, at desc)` y `(server_id, kind, ref_id) where ended_at is null`.
- `@vigia/db`: `insertTimelineEvent(db, e: NewTimelineEvent): Promise<void>` (conflicto en `dedupe_key` → nada) y `closeTimelinePeriod(db, { serverId; kind; refId; endedAt }): Promise<void>`.
- `normalizeMessage(text: string): string`, en este orden: quitar fecha/hora y nivel del principio; UUID → `<uuid>`; fechas y horas ISO o `hh:mm:ss` → `<time>`; IPv4/IPv6 con puerto → `<ip>`; en URL, la consulta `?…` → `?<q>`; en rutas, cada tramo con un dígito → `<x>`; `0x…` y hexadecimal ≥ 8 → `<hex>`; palabra de ≥ 6 caracteres con letras y dígitos (`veth891ac24`) → `<id>`; números → `<n>`; espacios juntados; corte a 512.
- `headline(message: string): string` (primera línea; si es `Traceback (most recent call last):`, la última). `fingerprintOf(e: RawEvent): string` = sha256 de `source \n kind \n clave`, donde clave = `'ssh-failed'` para `ssh-failed`, `process` para `oom-kill`, `unit` para `service-failed`, y si no `normalizeMessage(headline(message))`. `titleOf(e)` = `headline` cortado a 200.
- `recordEvents(db, serverId, events: RawEvent[], now: Date): Promise<{ changedProblemIds: string[]; timelineAdded: number }>`, en una transacción: `ssh-login` → `insertTimelineEvent` (`dedupe_key = key`, `subject = user`, `data.ip`); el resto: `at` en el futuro (> now + 60 s) pasa a `now`; insertar crudos con `on conflict do nothing returning` (solo cuentan los nuevos); agrupar los nuevos por huella; `select … for update` de los problemas existentes; nuevo → insertar (`status 'open'`) + suceso `problem-new`; existente → `count + n`, `last_seen = max`, `sample` = último, `apps` unidas; si estaba `resolved` y algún nuevo tiene `at > resolved_at` → `open`, `reopened_at = now`, `reopen_count + 1`, suceso `problem-reopened`; `ignored` se queda `ignored`. Fallo → `EVENTS_STORE_FAILED`.
- `POST /api/internal/ingest/events` (`signedGuard`, límite de cuerpo 512 KB solo en esta ruta) → `EventsBatch` inválido 400 `INGEST_INVALID`; si no, `recordEvents` y 204.
- `detectAppDowns(prev: AppInfo[] | null, next: AppInfo[]): { opened: string[]; closed: string[] }` (solo `manageable`; `running` → `exited|dead` abre; vuelta a `running` cierra) → en la ingesta de apps, `app-down` con `ref_id = 'container:' + name`.
- `createChangeHub()` → `{ notify(topic: 'problems' | 'timeline'): void; on(topic, fn): () => void }`; `LiveTopic` añade `'problems' | 'timeline'`; `LiveServerMessage` añade `{ type: 'problems-changed' }` y `{ type: 'timeline-changed' }`, con una espera de 500 ms por socket para juntar avisos.

- [ ] **Pruebas primero:** `normalize.test.ts`: `ten errors that differ only in numbers give one fingerprint`, `uuid, ip and iso time are masked`, `veth interface names are masked`, `different messages give different fingerprints`, `ssh failed with different users is one fingerprint`, `python traceback uses its last line` (RF 4). `record-events.test.ts` (PGlite): `ten events with different numbers make one problem with count 10` (criterio del mapa), `replayed events do not change the count` (RF 1), `new event after resolve reopens and adds problem-reopened` (criterio del mapa), `older event does not reopen` (RF 2), `ignored stays ignored but counts`, `100 events with one fingerprint add 100 in one problem` (RF 3), `ssh-login goes to timeline only`, `apps list keeps at most 20`. `events-route.test.ts`: `accepts signed batch (204)`, `rejects unsigned (401)`, `rejects 101 events (400 INGEST_INVALID)`. `app-transitions.test.ts`: `running to exited opens`, `back to running closes`, `non manageable is ignored`. `live`: `problems-changed is sent after ingest`.
- [ ] `pnpm test` (cobertura `problems/**` ≥ 80 %), `typecheck`, `lint`; migración aplicada con PGlite.
- [ ] ADR 0006. Commit `feat(api): problems grouping, events ingest and timeline writes (block 4 step 4)`, push, CI verde.

### Bloque 4 · Paso 5 de 8 — Rutas de problemas, notas y línea de tiempo; worker; semáforo completo

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces:**
- `GET /api/problems?q&app&source&status&from&to&page` → `{ items: ProblemSummary[]; total; page; pageSize: 25 }`, orden `last_seen desc`; `q` busca en `title` y `sample` sin distinguir mayúsculas, con `%` y `_` escapados; fechas sobre `last_seen`; consulta inválida → 400 `PROBLEM_INVALID`.
- `GET /api/problems/:id` → `ProblemDetail` (404 `PROBLEM_NOT_FOUND`, también con id que no es uuid); `GET /api/problems/:id/events?limit=1–50` → `ProblemOccurrence[]` (más reciente primero); `PATCH /api/problems/:id` `ProblemStatusInput` → `resolved` pone `resolved_at = now`, `open` lo borra.
- `GET|PUT|DELETE /api/problems/:id/note` en `problems/notes/notes-routes.ts` (404 `NOTE_NOT_FOUND`, 400 `NOTE_INVALID`).
- `GET /api/timeline` con `TimelineQuery` → `{ events: TimelineEvent[]; truncated: boolean }` (`at desc`; `app` compara `app_name` y `subject`; `q` busca en `subject`; inválida → 400 `TIMELINE_INVALID`).
- Worker: `detectCheckTransition(prev: CheckStatus | null, next: CheckStatus): 'opened' | 'closed' | null` (entrar en `down` abre, salir de `down` cierra; `asleep` no es caída) → `app-down` con `ref_id = 'check:' + id`, `subject = name`, `app_name = appName`; el seguidor de cortes abre y cierra `internet-outage` con `ref_id = id del corte`. Limpieza: retención de Global Constraints.
- Semáforo: `RuleInput` añade `problems: { kind: EventKind; subject: string; ageS: number }[]` (abiertos con `last_seen` en las últimas 24 h, máx. 50, `subject` = app, unidad o proceso o `title`); reglas nuevas: **rojo** `problem-critical` (`oom-kill | disk-error | service-failed` con `ageS ≤ 900`, `subject`, `since`); **amarillo** `problems-open` (el resto, uno solo con `value` = cuántos). Frases es/en (`trafficLight.reason.problem-critical` «{{subject}} ha tenido un fallo grave a las {{since}}», `problems-open` «Hay {{value}} problemas sin resolver») en este paso para que la prueba de claves siga en verde.

- [ ] **Pruebas primero:** `problems-routes.test.ts`: `filters by app, source, status and dates`, `search escapes percent`, `pages of 25`, `requires session (401)`, `patch requires csrf`, `resolve sets resolvedAt`. `notes-routes.test.ts`: `put then get returns the note`, `problem detail has no note text, only hasNote` (RF 5), `only the notes module imports problemNotes` (recorre `apps/**/src` y `packages/**/src`; permite `schema/` e `index.ts` del paquete db) (RF 5), `note over 4000 is 400 NOTE_INVALID`, `deleting the problem deletes the note`. `timeline-routes.test.ts`: `default range is last 7 days`, `filters by kind`, `range over 366 days is 400`. Worker: `check down opens app-down once`, `back up closes it`, `asleep does not open`, `outage opens and closes internet-outage`, `cleanup deletes raw events older than 30 days and keeps 29` (criterio del mapa, fechas falsas), `problem stays when its old events go`, `problem unseen 366 days is deleted with its note`, `open timeline events are never deleted`. Semáforo: `recent oom is red problem-critical`, `oom 20 min ago is yellow problems-open`, `two open problems is one reason with value 2`.
- [ ] `pnpm test`, `typecheck`, `lint`.
- [ ] Commit `feat(api): problems, notes and timeline routes, worker timeline and cleanup, full traffic light (block 4 step 5)`, push, CI verde.

### Bloque 4 · Paso 6 de 8 — Web: problemas, detalle de problema y notas

**Skill:** `superpowers:test-driven-development` + `vectorlab-ux-skills:empty-states`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos:** `apps/web/src/problems/` (página, filtros con chips, filas, paginación, `use-problems.ts`), `problem-detail/` (cabecera con estado y acciones Resolver / Ignorar / Volver a abrir, cifras, aviso «Ha vuelto…», apariciones, `note-card.tsx`, `note-editor.tsx`, `use-problem.ts`), `app-detail/problem-card.tsx` (tarjeta «Problema abierto» y número en la pestaña), `problems/problem-title.ts`, rutas, i18n.

**Interfaces:** consume las rutas del Paso 5 y `useLive('problems')` (al recibir `problems-changed`, recarga). `problemTitle(p, t)`: `ssh-failed` → «Entradas por SSH fallidas»; `oom-kill` → «El sistema cerró {{subject}} por falta de memoria»; `service-failed` → «El servicio {{subject}} ha fallado»; `disk-error` → «Error del disco»; si no, `title`. Fuente: `container` → «Registros de la app», `journal` → «Sistema»; sin apps → «servidor». Nota: aviso fijo «Solo para ti: esta nota nunca se envía a la IA»; si el problema se reabrió y tiene nota, la nota sale arriba con «Esto escribiste la última vez».

- [ ] **Pruebas primero:** `list shows count, last seen and source`, `filters become chips and clear one by one`, `empty state names the app and offers resolved ones` (texto del boceto), `problems-changed reloads the list`, `resolve asks nothing and changes the badge`, `reopened problem shows the note first`, `note with html is shown as text` (RF 5), `note over 4000 shows the limit message`, `app detail shows open problem card`. Playwright: problemas y detalle a 375 px, claro y oscuro, sin desbordes.
- [ ] `pnpm test`, `pnpm test:e2e`, `typecheck`, `lint`. Mirar en el Mint con Compose local y comparar con los bocetos.
- [ ] Commit `feat(web): problems, problem detail and notes (block 4 step 6)`, push, CI verde.

### Bloque 4 · Paso 7 de 8 — Web: línea de tiempo y auditoría de pantallas

**Skill:** `superpowers:test-driven-development`, al final `vectorlab-ux-skills:ux-audit`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos:** `apps/web/src/timeline/` (página, grupos por día en hora local, fila con icono + texto + «Duró» o «Sigue», filtros de tipo/app/fecha/búsqueda con chips, `use-timeline.ts`), rutas, i18n.

**Interfaces:** consume `GET /api/timeline` y `useLive('timeline')`. Tipos e iconos: `app-down` «Caída» (`i-warn`), `problem-new`/`problem-reopened` «Problema» (enlaza al detalle), `internet-outage` «Corte de internet» (`i-wifi-off`), `ssh-login` «Entrada SSH» («Entrada de {{user}} por SSH»), `action` «Acción», `maintenance` «Mantenimiento». Cabecera «N sucesos en M días con algo que contar»; `truncated` → aviso «Hay más: acorta las fechas».

- [ ] **Pruebas primero:** `groups events by local day, newest first`, `open outage says ongoing`, `duration is shown for closed periods`, `ssh login row names the user`, `kind filter asks the api with kind`, `empty state for one app as in the mockup`, `timeline-changed reloads`. Playwright: línea de tiempo a 375 px, claro y oscuro.
- [ ] `pnpm test`, `pnpm test:e2e`, `typecheck`, `lint`.
- [ ] `vectorlab-ux-skills:ux-audit` sobre problemas, detalle de problema, línea de tiempo, tarjeta del detalle de app y frase del semáforo; arreglar lo que salga.
- [ ] Commit `feat(web): timeline and block 4 ux audit (block 4 step 7)`, push, CI verde.

### Bloque 4 · Paso 8 de 8 — Despliegue, pruebas con Arin y cierre del bloque

**Skill:** `superpowers:verification-before-completion` + `vectorlab-ux-skills:ux-audit` (repaso). **Modelo:** Opus (sin `programador`).

**Archivos:** `infra/compose/provoke-error.sh` (lanza un contenedor `alpine` fijado por digest, `--network none`, `--memory 16m`, que espera 30 s, escribe 10 líneas `ERROR payment failed for order <i> after <i>00 ms` por stderr una cada 0,2 s, imprime la hora UTC de la primera y se borra a los 2 min); `infra/blindaje/CHECKLIST.md` (filas W1 socket `root:docker 660`, W2 relevo con `DynamicUser` y sin red, W3 montaje `/run/vigia` de solo lectura en el portero); `docs/seguridad/blindaje.md` (medición).

- [ ] Mirar `reboot-required` (si está pendiente, se para y se pregunta a Arin). Desplegar con `deploy.sh <versión>`; `docker compose ps` todo sano; `ss -tlnH` sin puertos nuevos.
- [ ] **Arin:** lanza `provoke-error.sh` con la orden que Claude le da → en el panel sale **un** problema con contador 10, y la primera aparición < 5 s después de la hora impresa (criterios del mapa).
- [ ] **Arin, en el Mint:** escribe `ssh nadie@<server-tailscale-ip>` y Enter (sale «Permission denied»; ojo, es `ssh`, no `shh`) → problema «Entradas por SSH fallidas». La línea de tiempo enseña las entradas SSH correctas de hoy.
- [ ] **Arin:** escribe una nota de prueba en ese problema y lo marca resuelto; Claude lanza otra vez `provoke-error.sh` sobre el problema del pago resuelto → se reabre, sale «Ha vuelto…» y la nota arriba.
- [ ] Limpieza: la prueba con fechas falsas del Paso 5 en verde, y en el servidor `select count(*) from error_events where at < now() - interval '30 days'` = 0 tras la tarea de las 03:30 (si no ha pasado aún, se lanza una vez a mano).
- [ ] Memoria en reposo (3 tomas): portero < 60 MB, stack < 500 MB; CPU media < 10 % (5 min). Apuntar en `docs/seguridad/blindaje.md`. Checklist del servidor sin FAIL nuevos.
- [ ] Arin mira problemas y línea de tiempo en el móvil. `ux-audit` de repaso hecho.
- [ ] Commit `docs: close block 4 (block 4 step 8)`; «CONTINUAR AQUÍ» con el Paso 1 del Bloque 5.

**Terminado cuando** (mapa): error provocado en el panel en < 5 s; diez errores con números distintos = un problema con contador 10; un resuelto que vuelve se reabre; la limpieza borra lo de más de 30 días (prueba con fechas falsas); `ux-audit` hecho.
