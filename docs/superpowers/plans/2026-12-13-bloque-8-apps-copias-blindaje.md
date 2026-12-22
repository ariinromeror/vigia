# Bloque 8 — Apps reales, memoria, copias y contenedores blindados: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 8» es **una ventana**. El orquestador (ventana principal) planifica, verifica y cierra; el agente `programador` solo recibe un paso ya detallado; el agente `lector` busca y resume. Un solo agente a la vez; pruebas por paquete con `--maxWorkers=2` y la suite completa solo al final, sola (mirar `free -h` antes). Al terminar cada paso: entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` (qué y por qué + 3 preguntas de entrevista), «CONTINUAR AQUÍ» reescrito con el prompt del paso siguiente, cierre corto.

**Goal:** que el servidor vigile una app real de Arin (job-ops) y una app de prueba que el simulador hace fallar a propósito, que la memoria del stack esté medida y publicada, que los datos tengan copia cifrada en casa y en Cloudflare R2 con restauración probada, y que todos los contenedores pasen una revisión de blindaje comprobada con comandos.

**Architecture:** un programa nuevo `apps/backup` (imagen `vigia-backup`) que no vive encendido: un temporizador de systemd del servidor lo lanza cada noche con `docker compose run --rm backup run`. Hace `pg_dump` de Vigía y copia en caliente la SQLite de job-ops, lo empaqueta, lo **cifra con age usando solo la clave pública** (la privada nunca está en el servidor), lo guarda en `/var/backups/vigia` (14 días) y lo sube a R2; apunta el resultado en la tabla `backup_runs`. El worker vigila esa tabla y avisa si falla o se retrasa; la API la sirve a la pantalla «Copias». La restauración (`restore-test`) baja la última copia de R2, la descifra con la clave privada que llega por la entrada estándar desde el Mint, la carga en un PostgreSQL temporal y compara recuentos. Aparte: `apps/sample-app` (app de prueba con rutas de fallo controlado, sustituye a `traefik/whoami`) y `tools/traffic-sim` (simulador) comparten imagen `vigia-sample`.

**Tech Stack:** TypeScript estricto, Node 26, pnpm, Fastify 5, Zod 4, Drizzle + PostgreSQL 18 (PGlite en pruebas), pg-boss, `node:sqlite` (copia en caliente), `age` (cifrado), `aws4fetch` (firma S3 para R2), systemd timer, Docker Compose, React 19 + react-i18next, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (§9.5 I, F13 · 8, F10, F3, §10) y la sección «Bloque 8» de `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md`. Boceto: `design/mockups/backups.html` (+ `backups/history.js`, `backups/nights.js`), `design/DESIGN.md`.

## Hechos comprobados (2026-12-13, solo lectura)

- **Servidor:** 3,2 GiB de RAM, ~1,9 GiB disponibles; disco 98 GB al 23 %. Docker necesita `sudo` (`ssh arin@<server-tailscale-ip> 'sudo -S -p "" ...' < ~/privado/home_lab/sudo.txt`).
- **Memoria hoy (`docker stats`):** caddy 52/64 MB, api 57/256, worker 60/128, gatekeeper 46/64, db 44/256, test-app 2/32 → stack Vigía ≈ 262 MB. **job-ops 626 MB sin límite.**
- **job-ops** (`/home/arin/job-ops`, compose propio, imagen `ghcr.io/dakheera47/job-ops:latest` sin fijar): publica `<server-tailscale-ip>:3005` (bien, solo Tailscale), corre como **root**, sin `read_only`, sin límite de memoria, sin `cap_drop`. Datos: SQLite `/home/arin/job-ops/data/jobs.db` en modo WAL (~29 MB) + volúmenes `job-ops_codex-home` (sesión) y `job-ops_tectonic-cache` (caché, no se copia).
- **arinromero.com** vive en Cloudflare (Workers, adaptador de Astro), **no** en el servidor. Decisión de Arin: solo se vigila desde el panel con la comprobación web que ya existe (F13 · 1).
- **Compose de Vigía** (`infra/compose/docker-compose.yml`): todos los servicios ya llevan `read_only`, `cap_drop: [ALL]`, `no-new-privileges` y `mem_limit`; **ninguno lleva `cpus`**. `test-app` es `traefik/whoami` (no sabe fallar).
- **Tailscale** (`infra/tailscale/policy.hujson`): del Mint al servidor solo 22 y 443. Por eso el simulador corre **en el servidor** como contenedor de un solo uso.
- **Ingesta firmada** (`apps/api/src/ingest/signed-guard.ts`) solo acepta la IP del portero. Las copias no la usan: escriben su fila directamente con un rol de BD propio.
- **Avisos:** `raiseAlert`/`getRuleConfig` en `@vigia/db`; ids en `packages/shared/src/alerts/rules.ts`; ejemplo de tarea del worker que avisa: `apps/worker/src/expiry/expiry-job.ts`; intervalos con `apps/worker/src/cron/interval-cron.ts`.
- **Web:** el menú ya tiene `backups` (`apps/web/src/shell/menu-items.ts:17`) pero no hay pantalla. Último ADR `0010`; última migración `0006`.
- **CI** (`.github/workflows/ci.yml:85-138`) construye, escanea con Trivy y sube `vigia-api|gatekeeper|worker|caddy`; hay que sumar `vigia-backup` y `vigia-sample`.

## Enfoques considerados

- **Dónde corre la copia.** (a) Tarea del worker: tendría que tocar archivos del host y guardar la clave de R2 en un servicio siempre encendido. (b) Script de shell en el host: sin pruebas y fuera del flujo de imágenes. (c) **Elegido:** programa TypeScript propio en un contenedor de un solo uso lanzado por systemd: probado con TDD, 0 MB en reposo y reproducible por el instalador del Bloque 9.
- **Dónde va la copia externa.** Elegido por Arin: **Cloudflare R2** (cuenta ya protegida, 10 GB gratis). Descartados Backblaze (cuenta nueva) y el Mint (misma casa).
- **Qué apps.** Elegido por Arin: **job-ops** en el servidor + **arinromero.com** vigilada desde fuera. Mimbri fuera (su base de datos está en Supabase). Como job-ops no se puede hacer fallar a voluntad, se añade la app de prueba propia que prevé F10.

## Decisiones de este plan

- **Cifrado:** age X25519. Arin genera la pareja en el Mint (Paso 5); la **privada** va a `~/privado/home_lab/backup/` y en papel; el servidor solo guarda la **pública** (`VIGIA_BACKUP_AGE_RECIPIENT`). Las copias locales también van cifradas: quien robe el portátil no puede leerlas.
- **Qué se copia:** `pg_dump -Fc` de la base `vigia` + copia en caliente de `jobs.db` (`node:sqlite`, API `backup()`) + `job-ops_codex-home`. Todo en un `.tar` → `vigia-YYYY-MM-DD.tar.age`.
- **Retención:** 14 días en `/var/backups/vigia`; 30 días en R2 con regla de ciclo de vida, y **bloqueo del bucket** (bucket lock) de 14 días si R2 lo ofrece, para que alguien con el servidor no pueda borrar las copias externas.
- **Clave de R2:** token limitado a **un solo bucket**, lectura y escritura de objetos. Va en `/opt/vigia/.env` con un script que la pide sin mostrarla (`add-backup-secrets.sh`), nunca en el chat ni en el repo.
- **Resultado:** tabla `backup_runs` (`status`: `ok` | `local_only` | `failed`, `size_bytes`, `offsite`, `error_code`, `error_message`, `items`, `started_at`, `finished_at`) y `restore_tests` (`at`, `backup_run_id`, `status`, `checks` jsonb). Rol de BD `vigia_backup`: `pg_read_all_data` + `INSERT, SELECT` en esas dos tablas y nada más.
- **Avisos:** reglas nuevas `backup-failed` (system, warning; al ver una fila `failed` o `local_only`, una vez por fila) y `backup-late` (system, warning; sin copia `ok` en 26 h) y `restore-due` (system, info; sin restauración buena en 35 días). Las comprueba el worker cada 15 min. Las fallidas también entran en la línea de tiempo (`kind: 'backup'`).
- **Horario:** `vigia-backup.timer` a las 04:00 hora del servidor, `Persistent=true` (si estaba apagado, la hace al encender). La API calcula «próxima copia» con esa hora.
- **App de prueba (`sample-app`):** `node:http` sin dependencias, `mem_limit: 96m`, etiqueta `vigia.manageable=true`, solo en `vigia_net` con IP fija `172.30.0.40`. Rutas: `/health`, `/orders`; con `SAMPLE_CHAOS=on`: `/chaos/error` (excepción con traza a stderr), `/chaos/db` (error tipo `ECONNREFUSED` de base de datos), `/chaos/slow` (5 s), `/chaos/memory` (reserva hasta pasar el límite → OOM), `/chaos/crash` (`process.exit(1)` → reinicio).
- **Simulador (`tools/traffic-sim`):** CLI `traffic-sim <escenario>` con escenarios `normal`, `errors`, `slow`, `memory-leak`, `crash`, `all`; se lanza con `docker compose --profile sim run --rm traffic-sim <escenario>`.
- **job-ops:** archivo `infra/apps/job-ops/compose.override.yml` en el repo (se copia junto a su compose en el servidor): imagen fijada por digest, `mem_limit: 768m`, `cpus: 1.5`, `pids_limit: 200`, `no-new-privileges`, `cap_drop: [ALL]`, etiqueta `vigia.manageable=true`, límite de logs. `read_only` y usuario no-root **solo si no la rompen**: se prueba cada opción y lo que no se pueda queda como excepción con motivo en `infra/compose/audit-exceptions.txt`.
- **Límites de CPU** para todo el stack de Vigía (`cpus`), valores fijados en el Paso 7 tras mirar `docker stats`.

## Global Constraints

- Chat en español; código, nombres, commits, README y ADR en inglés. Secretos nunca en el chat ni en el repo: la clave de R2 y la clave privada de age las maneja Arin; pruebas con valores falsos obvios (`R2_TESTONLY…`, una identidad age generada en la propia prueba).
- 0 puertos abiertos; ningún contenedor publica en `0.0.0.0` (solo `127.0.0.1` o la IP de Tailscale). Único tráfico saliente nuevo: HTTPS de `backup` a `<cuenta>.r2.cloudflarestorage.com`.
- Presupuesto: stack Vigía < 500 MB en reposo, CPU < 10 % de media; portero < 60 MB. Copias locales 14 días; aviso con disco > 85 % (regla ya existente).
- Códigos de error con nombre: `BACKUP_DUMP_FAILED`, `BACKUP_SQLITE_FAILED`, `BACKUP_ENCRYPT_FAILED`, `BACKUP_UPLOAD_FAILED`, `BACKUP_RECORD_FAILED`, `BACKUP_CONFIG_INVALID`, `RESTORE_DOWNLOAD_FAILED`, `RESTORE_DECRYPT_FAILED`, `RESTORE_CHECK_FAILED`.
- Pantalla según boceto y `design/DESIGN.md`: móvil desde 375 px, claro y oscuro, es/en en `apps/web/src/i18n/locales/*.json`; termina con `vectorlab-ux-skills:ux-audit`.
- Cobertura ≥ 80 % en `apps/backup/src/**` y `apps/api/src/backups/**`.
- **Ley de código fácil de depurar:** una cosa por archivo, carpetas por tema, ideal 100–150 líneas, tope 200 (también pruebas y estilos).
- Nada nuevo a mitad de camino: ideas a `docs/IDEAS.md`. No se commitean los cambios ajenos de `infra/blindaje/check-connection.sh`, `infra/compose/deploy.sh`, `infra/compose/status.sh` ni `docs/BITACORA-servidor-antigua.md`. Commits sin firma de Claude.

## Review Focus

1. **La base de datos está caída a las 04:00:** la copia no puede apuntar su fila. Debe salir con código ≠ 0 y `BACKUP_RECORD_FAILED` en stderr (journald → problema), y el worker avisa `backup-late` al pasar 26 h. → `record failure exits non-zero with named error` (Paso 3) y `no ok run in 26h raises backup-late` (Paso 2).
2. **R2 no responde o la clave caducó:** la copia local se guarda igual y queda `local_only` con aviso, no `failed`. → `upload failure keeps local copy as local_only` (Paso 3).
3. **job-ops escribiendo mientras se copia (WAL):** la copia de `jobs.db` es coherente y pasa `PRAGMA integrity_check`. → `sqlite copy of a db with open wal passes integrity_check` (Paso 3).
4. **La clave privada de age en disco o en un log del servidor:** nunca; llega por stdin y no se escribe. → `restore reads identity from stdin and never writes it` (Paso 3) y comprobación con `grep` en el servidor (Paso 5).
5. **Se llena el disco de copias:** la retención borra solo `vigia-*.tar.age` de más de 14 días y nada más de la carpeta. → `prune keeps 14 days and ignores foreign files` (Paso 3).

---

### Bloque 8 · Paso 1 de 8 — Plan

- [x] Cerrar con Arin qué apps suben (job-ops; arinromero.com vigilada desde fuera) y dónde va la copia externa (Cloudflare R2); leer mapa, PRD y código; escribir este plan.

**Terminado cuando:** el plan está en `docs/superpowers/plans/` y commiteado.

### Bloque 8 · Paso 2 de 8 — Tablas, API y avisos de copias
**Skills:** `superpowers:test-driven-development`, `superpowers:verification-before-completion`.
**Archivos:**
- Crear `packages/db/src/schema/backups.ts` (`backupRuns`, `restoreTests`, con índice por `server_id, started_at desc`) + prueba; exportar en `schema/index.ts`; generar migración `0007` que también crea el rol `vigia_backup` sin contraseña (`NOLOGIN` hasta el Paso 5) con los permisos de «Decisiones».
- Crear `packages/shared/src/backups/` — `backup-status.ts` (Zod: `BackupRunSchema`, `RestoreTestSchema`, `BackupsOverviewSchema` = `{ lastRun, lastOkRun, nextRunAt, lastRestore, history: BackupRun[] (30) }`) + prueba.
- Ampliar `packages/shared/src/alerts/rules.ts` con `backup-failed`, `backup-late` (`params: { hours: 26 }`), `restore-due` (`params: { days: 35 }`) y sus textos es/en.
- Crear `apps/api/src/backups/` — `next-run.ts` (`nextBackupAt(now: Date, hour = 4, timeZone: string): Date`), `backups-routes.ts` (`GET /api/backups`, `requireSession`) + pruebas; registrar en `server.ts`.
- Crear `apps/worker/src/backups/backup-watch.ts` (`runBackupWatch(o: { db; serverId; now; log }): Promise<void>`, nunca lanza) + prueba; registrarlo cada 15 min en `main.ts`.
**Pruebas clave:** `failed run raises backup-failed once`, `local_only run raises backup-failed`, `no ok run in 26h raises backup-late`, `restore older than 35 days raises restore-due`, `next run after 04:00 is tomorrow`, `GET /api/backups needs a session`. (Que el rol `vigia_backup` no puede escribir otras tablas se comprueba en el servidor en el Paso 5: PGlite no sirve para roles.)
**Terminado cuando:** pruebas de `@vigia/db`, `@vigia/shared`, `@vigia/api` y `@vigia/worker` en verde por paquete; migración aplicada en PGlite; commit.

### Bloque 8 · Paso 3 de 8 — Programa de copias `apps/backup`
**Skills:** `superpowers:test-driven-development`, `superpowers:verification-before-completion`.
**Archivos (`apps/backup/src/`):** `config.ts` (Zod de env: `DATABASE_URL`, `VIGIA_BACKUP_AGE_RECIPIENT`, `VIGIA_R2_*`, `BACKUP_DIR`, `JOBOPS_DATA_DIR`, `SERVER_ID`; falla con `BACKUP_CONFIG_INVALID`), `errors.ts`, `dump/postgres-dump.ts` (spawn `pg_dump -Fc`), `dump/sqlite-copy.ts` (`node:sqlite` `backup()` + `integrity_check`), `pack/archive.ts` (tar), `crypto/age.ts` (`encryptFile(path, recipient)`, `decryptStream(identityFromStdin)` con el binario `age`), `offsite/r2-client.ts` (`putObject`, `getLatestObject` con `aws4fetch`), `retention/local-prune.ts`, `report/record-run.ts`, `commands/run.ts`, `commands/restore-test.ts` (restaura en el PostgreSQL temporal `restore-db` que arranca el script del host del Paso 5; compara recuentos de `problems`, `audit_log`, `backup_runs`; abre `jobs.db` y cuenta filas), `main.ts` (`backup run` | `backup restore-test`). Pruebas junto a cada archivo, con fakes de spawn y de `fetch`.
- `apps/backup/Dockerfile` (node 26 alpine + `pg_dump` 18 + `age`; si Alpine no trae el cliente 18, copiar desde la imagen fijada `postgres:18.7-alpine` en varias etapas), usuario no-root.
- `docs/adr/0011-backups.md` (qué, dónde, cifrado, retención, por qué systemd y no el worker, cómo restaurar).
- Sumar `vigia-backup` a `.github/workflows/ci.yml` (build, Trivy, push).
**Pruebas clave:** las de Review Focus 1–5 más `encrypted file is not readable without identity` y `run writes ok row with size and offsite=true`.
**Terminado cuando:** cobertura ≥ 80 % en `apps/backup/src/**`; la imagen se construye en local o en CI; ningún archivo > 200 líneas; commit.

### Bloque 8 · Paso 4 de 8 — Pantalla «Copias»
**Skills:** `frontend-design:frontend-design`, `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.
**Archivos:** `apps/web/src/backups/` — `backups-page.tsx` (ruta del menú), `backups-summary.tsx` (estado, última copia, tamaño, fuera del servidor, próxima copia, prueba de restauración), `backups-nights.tsx` (franja de 30 noches como `uptime-strip`), `backups-history.tsx` (tabla), `use-backups.ts` (consulta a `/api/backups`) + pruebas; textos en `locales/es.json` y `en.json`; e2e en `e2e/backups.spec.ts` con datos falsos.
**Terminado cuando:** se ve igual que `design/mockups/backups.html` en 375 px y escritorio, claro y oscuro, es/en; estados vacío («aún no hay copias»), al día, fallida y solo en el servidor; `ux-audit` hecho; `pnpm --filter @vigia/web build` y e2e en verde; commit.

### Bloque 8 · Paso 5 de 8 — Copias en el servidor real y prueba de restauración
**Skills:** `superpowers:verification-before-completion`. Arin con sus manos (guía de un paso cada vez).
**Hace Arin:** crear el bucket en R2 y un token limitado a ese bucket; activar la regla de 30 días y el bloqueo si existe; `sudo apt install age` y `age-keygen` en el Mint; guardar la clave privada en `~/privado/home_lab/backup/` y en papel; ejecutar `add-backup-secrets.sh` en el servidor; mirar la prueba de restauración.
**Archivos:** `infra/host/vigia-backup.service`, `infra/host/vigia-backup.timer`, `infra/compose/add-backup-secrets.sh`, `infra/compose/gen-backup-db-password.sh` (activa `LOGIN` del rol), `infra/compose/restore-test.sh` (arranca `restore-db` en memoria, pasa la clave privada por stdin a `backup restore-test`, para `restore-db` aunque falle), servicios `backup` y `restore-db` (perfiles) en `docker-compose.yml` con `/var/backups/vigia` y `/home/arin/job-ops/data` (este en solo lectura salvo que el WAL lo impida; si pasa, se anota el motivo), `docs/seguridad/emergencia.md` (sección «recuperar desde una copia»).
**Terminado cuando:** desplegado con CI verde; una copia real `ok` sale en la pantalla con `offsite: true` y el archivo está en R2; `restore-test` pasa delante de Arin y aparece en la pantalla; `grep -r "AGE-SECRET-KEY" /var/backups /opt/vigia` en el servidor no encuentra nada; `vigia_backup` no puede hacer `INSERT` en `problems`; apagar a mano la salida a R2 una vez da `local_only` y aviso; commit.

### Bloque 8 · Paso 6 de 8 — App de prueba y simulador de visitas
**Skills:** `superpowers:test-driven-development`, `superpowers:verification-before-completion`.
**Archivos:** `apps/sample-app/src/` (`server.ts`, `routes/orders.ts`, `routes/chaos.ts`, `main.ts`) + pruebas; `tools/traffic-sim/src/` (`scenarios/*.ts` uno por escenario, `runner.ts` con ritmo y duración, `main.ts`) + pruebas; `apps/sample-app/Dockerfile` que mete los dos (imagen `vigia-sample`, no-root, solo lectura); CI suma `vigia-sample`; en compose, `sample-app` sustituye a `test-app` y `traffic-sim` va en perfil `sim`.
**Pruebas clave:** `chaos routes are 404 when SAMPLE_CHAOS is off`, `chaos error writes a stack trace to stderr`, `memory scenario stops at the configured cap`, `runner respects duration and rate`.
**Terminado cuando:** pruebas por paquete en verde; `docker compose config` válido; commit.

### Bloque 8 · Paso 7 de 8 — job-ops blindado, arinromero.com vigilada y revisión de contenedores
**Skills:** `superpowers:systematic-debugging` (si una opción rompe job-ops), `superpowers:verification-before-completion`.
**Archivos:** `infra/apps/job-ops/compose.override.yml`; `infra/compose/audit-containers.sh` (por cada contenedor en marcha: usuario, `ReadonlyRootfs`, `CapDrop`, `SecurityOpt`, `Memory`, `NanoCpus`, `PortBindings` sin `0.0.0.0` ni IP vacía; sale con 1 si algo falla y no está en `audit-exceptions.txt`) + `infra/compose/audit-exceptions.txt` (cada excepción con su motivo); `cpus` en todos los servicios de `docker-compose.yml`; `docs/seguridad/blindaje.md` (sección contenedores, salida del script pegada).
**En el servidor:** aplicar el override a job-ops probando cada opción; job-ops sigue funcionando (Arin lo abre); sale en el panel y se puede reiniciar con código. Arin crea en el panel la comprobación web de `https://arinromero.com` (y de job-ops si el worker llega; si no, se anota).
**Terminado cuando:** `audit-containers.sh` pasa en el servidor; `ss -ltn` no muestra ningún `0.0.0.0` de Docker; arinromero.com aparece con su tiempo de respuesta; commit.

### Bloque 8 · Paso 8 de 8 — Medición publicada, simulador en real y cierre del Bloque 8
**Skills:** `superpowers:verification-before-completion`, `superpowers:requesting-code-review`.
**Archivos:** `infra/compose/measure-memory.sh` (muestras de `docker stats` cada 30 s durante 10 min; media y máximo por contenedor y total del stack Vigía y de job-ops por separado) y `docs/medicion/memoria.md` con la tabla y la fecha; una línea en `README.md` con la cifra.
**En el servidor:** medir en reposo; lanzar `traffic-sim all` y comprobar que salen problemas nuevos con explicación de la IA, que el OOM y el crash se ven como caída y reinicio en la línea de tiempo y que llega el aviso al móvil.
**Terminado cuando:** cifra del stack Vigía < 500 MB publicada; los escenarios se detectan y explican; suite completa sola en verde; revisión de código hecha; Bloque 8 cerrado en la bitácora con el prompt del Bloque 9 · Paso 1.
