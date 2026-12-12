# Bloque 6 — Acciones simples y auditoría: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 7» es **una ventana**. El orquestador (ventana principal) planifica, verifica y cierra; el agente `programador` solo recibe un paso ya detallado; el agente `lector` busca y resume. Un solo agente a la vez; pruebas por paquete con `--maxWorkers=2` y la suite completa solo al final, sola (mirar `free -h` antes). Al terminar cada paso: entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` (qué y por qué + 3 preguntas de entrevista), «CONTINUAR AQUÍ» reescrito con el prompt del paso siguiente, cierre corto.

**Goal:** que Arin pueda reiniciar, parar o arrancar una app gestionable desde el móvil, dando siempre su código de 6 cifras, y que cada entrada, intento fallido, acción y cambio de ajustes quede apuntado en un registro que nadie (tampoco la API) puede cambiar ni borrar.

**Architecture:** la API recibe la acción, comprueba sesión + CSRF + límite de frecuencia + código TOTP (re-autenticación con la misma protección contra reutilización del login), apunta «pedido» en `audit_log`, pide al portero la operación firmada que **ya existe** (`restartApp`/`stopApp`/`startApp`, que exige la etiqueta `vigia.manageable=true`), apunta el resultado, añade un evento `action` a la línea de tiempo y lanza el aviso `action-done`. La tabla `audit_log` es de solo añadir por dos vías: la API se conecta con un rol nuevo `vigia_api` que **no tiene** UPDATE, DELETE ni TRUNCATE sobre ella, y un disparador rechaza cualquier cambio aunque lo intente el dueño. Las frases del registro no se guardan redactadas: se guarda un código de evento y unos pocos datos, y la web los traduce (es/en).

**Tech Stack:** TypeScript estricto, Node 26, pnpm, Fastify 5 (+ `@fastify/rate-limit`), Zod 4, Drizzle + PostgreSQL 18 (PGlite en pruebas), React 19 + react-i18next, Vitest, Playwright, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (§7.4 flujo de una acción, F1 «re-autenticación con TOTP para cada acción», F7, F8, F13 · 4 «queda en la auditoría», §9.2) y la sección «Bloque 6» de `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md`. Bocetos: `design/mockups/app-detail.html` (+ `app-detail/restart-dialog.js`), `design/mockups/audit.html` (+ `audit/audit-rows.js`), `design/DESIGN.md` §12 «Dialog» y «App actions».

## Hechos comprobados (2026-12-12, solo lectura)

- **Portero:** las tres acciones ya existen y están registradas (`apps/gatekeeper/src/docker/app-actions.ts`, `handlers.ts:22-24`, contrato en `packages/shared/src/gatekeeper-ops.ts`). Sin la etiqueta → `GK_NOT_MANAGEABLE` (403). 304 de Docker cuenta como hecho. Solo `test-app` lleva la etiqueta en `infra/compose/docker-compose.yml`. La etiqueta real es `vigia.manageable` (el PRD dice `vigia.gestionable`: manda el código).
- **API:** no expone ninguna acción (`apps/api/src/apps/apps-routes.ts` solo GET). Cliente firmado en `apps/api/src/gatekeeper-client/` (`call-op.ts`, `post-op.ts`, con `timeoutMs`). El ADR 0003 dice que solo hay `getHostStatus`: está desactualizado.
- **TOTP:** `checkTotp(secret, code, now, lastStep)` en `apps/api/src/auth/totp.ts` (±1 paso, rechaza `step <= lastStep`); el login guarda `users.totp_last_step` con un UPDATE condicional (`login.ts:58-65`). No hay re-autenticación reutilizable. Ventana de fallos en memoria: `apps/api/src/auth/failure-window.ts`.
- **Auditoría:** no existe nada. Un solo usuario de base de datos `vigia` (dueño) para `migrate`, `api` y `worker`; sin GRANT en el repo. El servicio `migrate` (una vez por despliegue) corre `packages/db/src/migrate.ts`. Última migración `0004`; último ADR `0008`.
- **pg-boss** solo lo usa el worker (crea su propio esquema `pgboss`): el worker sigue con el dueño `vigia`.
- **Línea de tiempo:** el tipo `action` ya existe (`packages/shared/src/timeline.ts`) y la web ya lo pinta (`timeline-kinds.ts`, `timeline-phrase.tsx`); nadie lo produce. Escritura con `insertTimelineEvent` (`packages/db/src/timeline/write.ts`).
- **Avisos:** la regla `action-done` existe (sección seguridad, azul, **apagada por defecto**, silencio 30 min) con su frase en `phrases.ts`; nadie la lanza. `raiseAlert(db, serverId, input, now)` en `packages/db/src/alerts/raise-alert.ts`.
- **Rutas que cambian algo hoy** (a auditar): `PUT /api/alerts/rules`, `POST /api/maintenance`, `PATCH /api/maintenance/:id`, `PUT /api/settings/notify`, `POST` y `DELETE /api/push/subscriptions`, `PATCH /api/problems/:id`, `POST`/`PATCH`/`DELETE /api/checks`, login y logout en `auth/routes.ts`. Las notas de problemas **no** se auditan (son texto privado, no ajustes).
- **Web:** detalle de app en `apps/web/src/app-detail/` sin botones; auditoría desactivada en `apps/web/src/shell/menu-items.ts:18`; diálogo de confirmación de ejemplo en `apps/web/src/web-checks/delete-web.tsx`; cliente `apps/web/src/api/api-fetch.ts`. No hay modo demo (llega en el Bloque 10).

## Decisiones de este plan

- **Rol `vigia_api` (ADR `0009-audit-append-only.md`):** lo crea `migrate.ts` en cada despliegue (idempotente) con la clave de `VIGIA_API_DB_PASSWORD`: `GRANT USAGE ON SCHEMA public`, `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public`, `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public`, y después `REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM vigia_api`. Al repetirse en cada despliegue, las tablas nuevas reciben permisos y la auditoría nunca los recupera. Sin `VIGIA_API_DB_PASSWORD` → `DB_ROLE_SETUP_FAILED` y `migrate` sale con error (la API no arranca a medias). El worker sigue con `vigia` (pg-boss necesita crear su esquema); el disparador protege la tabla también frente a él.
- **Disparador `audit_log_append_only`:** `BEFORE UPDATE OR DELETE OR TRUNCATE` → `RAISE EXCEPTION 'audit_log is append-only'`. Defensa doble y, además, comprobable con PGlite.
- **Fallar cerrado:** si no se puede escribir «pedido» en la auditoría, la acción **no** se ejecuta (`AUDIT_WRITE_FAILED`, 503). Los demás apuntes (login, ajustes) nunca rompen la petición: si fallan, log con `AUDIT_WRITE_FAILED` y la petición sigue.
- **Re-TOTP compartido con el login:** usa el mismo `totp_last_step`. Si Arin entra y actúa con el mismo código en los mismos 30 s, se rechaza con `ACTION_CODE_USED` y la web dice «Ese código ya se usó. Espera al siguiente.» 5 códigos malos en 10 min (por usuario, en memoria, con `failure-window.ts`) → acciones bloqueadas 15 min (`ACTION_CODE_LOCKED`), apunte en auditoría y aviso `login-failed`.
- **Límite de frecuencia:** 6 acciones por minuto por sesión (`@fastify/rate-limit` en la ruta) → 429 `ACTION_RATE_LIMITED`.
- **Lista negra en la API además de la etiqueta:** nombres `vigia-*` y `caddy` se rechazan antes de pedir el código (403 `ACTION_NOT_ALLOWED`); el portero sigue siendo la última palabra con la etiqueta.
- **Tiempo de espera de acciones:** 30 s (Docker espera hasta 10 s al parar). Si se agota → `ACTION_FAILED` con razón `timeout` y apunte «sin respuesta».
- **Aviso «Arin reinició X»:** `action-done` pasa a **encendida por defecto** (el PRD §7.4 lo pide). Si Arin ya guardó la regla apagada, se respeta su fila.
- **Qué se audita** (código de evento → tipo de la pantalla): `login.ok`, `login.failed`, `logout` → `access`; `action.requested`, `action.done`, `action.failed`, `action.code-rejected`, `action.code-locked` → `action`; `rules.changed`, `maintenance.started`, `maintenance.extended`, `maintenance.ended`, `notify.changed`, `push.added`, `push.removed`, `check.created`, `check.changed`, `check.deleted` → `settings`; `problem.status` → `problem`. Pedido y resultado son dos líneas (PRD §7.4), las dos visibles.
- **Quién y desde dónde:** quién = nombre de usuario, o `vigia` para lo que hace el propio servidor (fin automático del mantenimiento, desde el worker). Desde = la etiqueta de `device-label.ts` («iPhone», «Linux», «otro»); **nunca IP**. El nombre del aparato en Tailscale que muestra el boceto va a `docs/IDEAS.md`.
- **Datos de cada línea:** `detail` solo admite claves de una lista cerrada (`app`, `action`, `rule`, `from`, `to`, `scope`, `minutes`, `status`, `title`, `reason`, `label`); textos cortados a 120. Nunca códigos TOTP, contraseñas, notas ni endpoints push.
- **Sin borrado por antigüedad:** la limpieza de las 03:30 no toca `audit_log` (es pequeño: unas decenas de líneas al día).

## Global Constraints

- Chat en español; código, nombres, commits, README y ADR en inglés. Secretos nunca en el chat ni en el repo: `VIGIA_API_DB_PASSWORD` se genera en el servidor y solo vive en `/opt/vigia/.env`.
- 0 puertos abiertos; ningún contenedor publica puertos. Presupuesto: stack < 500 MB en reposo.
- Rutas nuevas: `requireSession`; las que cambian algo, también CSRF (ya global en `/api/`). Códigos de error con nombre: `ACTION_CODE_INVALID` (401), `ACTION_CODE_USED` (401), `ACTION_CODE_LOCKED` (423), `ACTION_NOT_ALLOWED` (403), `ACTION_RATE_LIMITED` (429), `ACTION_FAILED` (502), `AUDIT_WRITE_FAILED` (503), `AUDIT_QUERY_INVALID` (400), `DB_ROLE_SETUP_FAILED`.
- Código de acción: exactamente 6 cifras (`/^\d{6}$/`), si no → 400 antes de mirar el TOTP.
- Pantallas según bocetos y `design/DESIGN.md`: móvil desde 375 px, claro y oscuro, es/en con todos los textos en `apps/web/src/i18n/locales/*.json`. Diálogo máx. 440 px, acciones a ancho completo bajo 560 px. Reiniciar = principal, Parar = peligro, Arrancar ocupa el sitio de Parar si la app está parada.
- Auditoría en la web: 10 líneas por página, lo más reciente primero, filtros por tipo y fecha (hoy, 7 días, 30 días, todo), sin enlaces ni edición.
- Cobertura ≥ 80 % en `packages/db/src/audit/**`, `apps/api/src/actions/**` y `apps/api/src/audit/**`.
- **Ley de código fácil de depurar:** una cosa por archivo, carpetas por tema, ideal 100–150 líneas, tope 200 (también pruebas).
- Nada nuevo a mitad de camino: ideas a `docs/IDEAS.md`. No se commitean los cambios ajenos de `infra/blindaje/check-connection.sh`, `infra/compose/deploy.sh`, `infra/compose/status.sh` ni `docs/BITACORA-servidor-antigua.md`. Commits sin firma de Claude.

## Review Focus

1. **Mismo código dos veces** (Arin entra y reinicia en los mismos 30 s, o un doble toque manda dos peticiones): la segunda se rechaza con `ACTION_CODE_USED` y no se ejecuta dos veces. → pruebas `code used for login is rejected for action` y `same code twice runs the action once` (Paso 3).
2. **La auditoría no se puede escribir** (base de datos llena o caída): la acción no se ejecuta. → prueba `action is not run when audit write fails` (Paso 3).
3. **Pedir parar el propio panel** (`vigia-api`, `vigia-db`, `vigia-gatekeeper`, `caddy`) incluso con código bueno: rechazado sin llamar al portero. → pruebas `vigia containers are not allowed` y `app without label is rejected by the gatekeeper` (Paso 3).
4. **El portero no contesta** (reinicio lento, portero caído): la web no se queda esperando para siempre; queda «pedido» + «falló: sin respuesta» en la auditoría y el móvil muestra el error con qué hacer. → pruebas `gatekeeper timeout is audited as failed` (Paso 3) y `dialog shows error and keeps the code field` (Paso 5).
5. **Datos sensibles en el registro:** ninguna línea guarda el código, la IP, el texto de una nota ni el endpoint push. → prueba `detail keeps only allowed keys` (Paso 2) y `audit rows never contain the code` (Paso 3).

---

### Bloque 6 · Paso 1 de 7 — Plan

- [x] Leer mapa, PRD (§7.4, F7, F8), bitácora, bocetos y código (con el agente `lector`); escribir este plan.

**Terminado cuando:** el plan está en `docs/superpowers/plans/` y commiteado.

### Bloque 6 · Paso 2 de 7 — Tabla de auditoría, disparador y rol `vigia_api`

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` (Sonnet) escribe.

**Archivos e interfaces (produce):**
- `packages/shared/src/audit.ts`: `AuditKind = 'access' | 'action' | 'settings' | 'problem'`; `AuditEvent` = unión de los códigos de «Decisiones»; `AUDIT_KIND_OF: Record<AuditEvent, AuditKind>`; `AuditResult = 'ok' | 'rejected' | 'failed' | 'pending'`; `AuditDetail = Partial<Record<'app' | 'action' | 'rule' | 'from' | 'to' | 'scope' | 'minutes' | 'status' | 'title' | 'reason' | 'label', string | number>>`; `AuditEntry = { id: string; at: string; actor: string; event: AuditEvent; kind: AuditKind; target: string | null; detail: AuditDetail; device: string | null; result: AuditResult }`; `AuditQuerySchema` (Zod: `kind?`, `range: 'today' | '7d' | '30d' | 'all'` por defecto `'7d'`, `page` ≥ 1 por defecto 1).
- `packages/db/src/schema/audit.ts` + migración `0005`: `audit_log (id bigserial pk, server_id, at timestamptz not null default now(), actor text not null, event text not null, kind text not null, target text null, detail jsonb not null default '{}', device text null, result text not null)`, índice `(server_id, at desc)` y `(server_id, kind, at desc)`; en el mismo SQL, la función y el disparador `audit_log_append_only` (UPDATE, DELETE, TRUNCATE).
- `packages/db/src/audit/write-audit.ts`: `writeAudit(db, serverId, input: Omit<AuditEntry, 'id' | 'at' | 'kind'>, now: Date): Promise<void>` (el tipo sale de `AUDIT_KIND_OF`; `detail` filtrado y textos cortados a 120; fallo → `AuditWriteError` con `code = 'AUDIT_WRITE_FAILED'`).
- `packages/db/src/audit/list-audit.ts`: `listAudit(db, serverId, query, now): Promise<{ entries: AuditEntry[]; total: number }>` (10 por página, `at desc, id desc`).
- `packages/db/src/roles/ensure-api-role.ts`: `ensureApiRole(sql, password: string | undefined): Promise<void>` con los GRANT/REVOKE de «Decisiones»; sin clave → `DB_ROLE_SETUP_FAILED`. Llamado desde `migrate.ts` después de las migraciones (en PGlite de pruebas no se llama).
- ADR `docs/adr/0009-audit-append-only.md`; ADR 0003 corregido (las acciones ya existen).

- [ ] Arin aprobó el plan (commit del plan ya hecho en el Paso 1).
- [ ] Comprobar primero si PGlite admite `CREATE ROLE` + `SET ROLE` (prueba de 5 líneas). Si no, la prueba del rol se marca `skip` con el motivo y se hace en el servidor en el Paso 7.
- [ ] **Pruebas primero** (PGlite): `write-audit.test.ts`: `entry is written with kind from event`, `detail keeps only allowed keys` (RF 5), `long title is cut to 120`, `store failure throws AUDIT_WRITE_FAILED`. `append-only.test.ts`: `update on audit_log fails`, `delete on audit_log fails`, `truncate on audit_log fails`. `ensure-api-role.test.ts`: `api role can insert and select audit`, `api role cannot update audit`, `api role cannot delete audit`, `api role can update other tables`, `running twice is harmless`, `missing password throws DB_ROLE_SETUP_FAILED`. `list-audit.test.ts`: `newest first`, `filters by kind`, `today range`, `page 2 has the next 10`, `total counts all matches`. `audit.test.ts` (shared): `every event has a kind`, `bad range is invalid`.
- [ ] `pnpm --filter @vigia/shared test`, `pnpm --filter @vigia/db test` (`--maxWorkers=2`), `typecheck`, `lint`.
- [ ] Commit `feat(audit): append-only audit log and api role (block 6 step 2)`, push, CI verde.

**Terminado cuando:** un UPDATE, DELETE o TRUNCATE sobre `audit_log` falla en prueba (disparador siempre; rol si PGlite lo admite) y `writeAudit`/`listAudit` pasan sus pruebas.

### Bloque 6 · Paso 3 de 7 — API: re-TOTP y ruta de acciones

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` (Sonnet) escribe.

**Archivos e interfaces:**
- Consume: `writeAudit` (Paso 2), `callGatekeeper` (`gatekeeper-client/`), `insertTimelineEvent`, `raiseAlert`, `requireSession`, `checkTotp`, `failure-window.ts`, `device-label.ts`.
- `packages/shared/src/actions.ts`: `AppAction = 'restart' | 'stop' | 'start'`; `ActionRequestSchema = { action: AppAction; code: /^\d{6}$/ }`; `ActionResult = { app: string; action: AppAction; ok: true }`.
- `apps/api/src/auth/verify-action-code.ts`: `verifyActionCode(deps: { db; masterKey; now }, userId: string, code: string): Promise<'ok' | 'invalid' | 'used'>` — lee el secreto, `checkTotp` con `totp_last_step`, y guarda el paso con el mismo UPDATE condicional del login (si otro lo usó antes → `'used'`). Reutilizable por el Bloque 7.
- `apps/api/src/actions/action-guard.ts`: `isProtectedApp(name: string): boolean` (`vigia-*`, `caddy`).
- `apps/api/src/actions/code-lock.ts`: bloqueo de 15 min tras 5 fallos en 10 min por usuario (sobre `failure-window.ts`).
- `apps/api/src/actions/run-action.ts`: `runAction(deps, input: { user; device; app; action; code }): Promise<ActionResult>` con el orden exacto: protegido → `ACTION_NOT_ALLOWED`; bloqueado → `ACTION_CODE_LOCKED`; código → si malo, apunte `action.code-rejected` y `ACTION_CODE_INVALID`/`ACTION_CODE_USED` (al 5.º, `action.code-locked` + aviso `login-failed`); apunte `action.requested` (`pending`, si falla → `AUDIT_WRITE_FAILED` y **no** se llama al portero); portero con `timeoutMs: 30000`; apunte `action.done` (`ok`) o `action.failed` (`failed`, `reason`: `timeout`, `not-manageable`, `gatekeeper`); evento `action` en la línea de tiempo; `raiseAlert('action-done', vars { user, action, app })`.
- `apps/api/src/actions/actions-routes.ts`: `POST /api/apps/:name/actions` (`requireSession`, `rateLimit { max: 6, timeWindow: '1 minute' }`, clave = sesión). Registrada en `server.ts`.
- `packages/shared/src/alerts/rules.ts`: `action-done` con `defaultEnabled: true`.

- [ ] **Pruebas primero:** `verify-action-code.test.ts`: `good code is ok`, `wrong code is invalid`, `code used for login is rejected for action` (RF 1), `old step is rejected`. `run-action.test.ts` (PGlite + portero falso): `restart with good code calls gatekeeper and audits requested and done`, `wrong code does not call gatekeeper and is audited`, `same code twice runs the action once` (RF 1), `vigia containers are not allowed` (RF 3, sin llamar al portero ni pedir código), `app without label is rejected by the gatekeeper` (RF 3, `GK_NOT_MANAGEABLE` → `ACTION_NOT_ALLOWED` + `action.failed`), `action is not run when audit write fails` (RF 2), `gatekeeper timeout is audited as failed` (RF 4), `five wrong codes lock actions for 15 min`, `success adds timeline action and raises action-done`, `audit rows never contain the code` (RF 5). `actions-routes.test.ts`: `no session is 401`, `missing csrf is 403`, `bad body is 400`, `seventh action in a minute is 429`. Gatekeeper (si no existe ya): `vigia-db without label is not stopped`.
- [ ] `pnpm --filter @vigia/api test` y `--filter @vigia/gatekeeper test` (`--maxWorkers=2`), `typecheck`, `lint`.
- [ ] Commit `feat(actions): restart, stop and start apps with a fresh code (block 6 step 3)`, push, CI verde.

**Terminado cuando:** reiniciar sin código o con código malo falla, con código bueno llama al portero, apunta y avisa; parar el portero o la base de datos se rechaza (todo en prueba).

### Bloque 6 · Paso 4 de 7 — API y worker: apuntar lo que ya existe y leer la auditoría

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` (Sonnet) escribe.

**Archivos e interfaces:**
- Consume: `writeAudit`, `listAudit`, `AuditQuerySchema`.
- `apps/api/src/audit/audit-request.ts`: `auditFrom(request): { actor: string; device: string | null }` (usuario de la sesión + `device-label.ts`) y `safeAudit(deps, input)` que nunca lanza (log `AUDIT_WRITE_FAILED`).
- Apuntes en las rutas listadas en «Hechos comprobados»: login ok/fallo y logout (`auth/routes.ts`), reglas (`rules.changed` con `rule`, `from`, `to` por cada número o interruptor cambiado), mantenimiento (`started`, `extended`, `ended` con `scope`, `minutes`), avisos (`notify.changed`), móviles (`push.added`/`push.removed` con `label`), webs vigiladas (`check.*` con `title`), problemas (`problem.status` con `title`, `to`). Solo si la operación se guardó (o, en login, siempre).
- Worker `apps/worker/src/maintenance/`: al cerrar una ventana vencida, `maintenance.ended` con `actor 'vigia'`, `device null`, `reason 'auto'`.
- `apps/api/src/audit/audit-routes.ts`: `GET /api/audit?kind=&range=&page=` (`requireSession`; inválido → 400 `AUDIT_QUERY_INVALID`) → `{ entries, total, page }`.

- [ ] **Pruebas primero:** `audit-request.test.ts`: `device is a label never an ip`, `safe audit does not throw`. Una prueba por ruta en su archivo de pruebas existente: `login success is audited`, `wrong code at login is audited as rejected`, `rule change is audited with old and new value`, `maintenance start is audited`, `notify toggle is audited`, `push device added is audited without endpoint`, `check delete is audited`, `problem resolved is audited`, `failed save is not audited`. Worker: `auto end of maintenance is audited by vigia`. `audit-routes.test.ts`: `no session is 401`, `bad range is 400`, `filters by kind`, `second page`.
- [ ] Pruebas por paquete (`api`, `worker`), `typecheck`, `lint`; ningún archivo pasa de 200 líneas (si una ruta crece, se parte).
- [ ] Commit `feat(audit): record logins, settings and maintenance; audit api (block 6 step 4)`, push, CI verde.

**Terminado cuando:** cada ruta de la lista deja su línea en `audit_log` (prueba por ruta) y `GET /api/audit` devuelve filtrado y paginado.

### Bloque 6 · Paso 5 de 7 — Web: botones de acción y diálogo con código

**Skill:** `superpowers:test-driven-development` + `vectorlab-ux-skills:surfaces`, `forms`, `errors`, `keyboard`. **Modelo:** Opus orquesta, `programador` (Sonnet) escribe.

**Archivos e interfaces:**
- `apps/web/src/code-dialog/code-dialog.tsx`: `CodeDialog({ title, text, confirmLabel, danger?, onConfirm: (code) => Promise<void>, onClose })` — reutilizable (Conexiones, Bloque 7). Foco al campo al abrir, vuelve al botón al cerrar, Escape cierra, Intro confirma, solo cifras, 6 cifras habilitan el botón, el error se muestra junto al campo y el campo se vacía (no se cierra el diálogo).
- `apps/web/src/app-detail/app-actions.tsx`: Reiniciar (principal) y Parar (peligro) si está en marcha; Arrancar en el sitio de Parar si está parada; si `manageable` es falso, sin botones y la frase «Esta app no se puede manejar desde el panel». Tras el éxito, mensaje en línea «Hecho: reiniciaste nube» y recarga del estado de la app.
- `apps/web/src/api/actions.ts`: `postAppAction(name, action, code)`.
- Textos es/en: títulos y frases del boceto `restart-dialog.js` para las tres acciones; errores: `ACTION_CODE_INVALID` «El código no es correcto. Mira el nuevo en tu app de códigos.», `ACTION_CODE_USED` «Ese código ya se usó. Espera al siguiente.», `ACTION_CODE_LOCKED` «Demasiados códigos malos. Prueba otra vez en 15 minutos.», `ACTION_RATE_LIMITED` «Demasiadas acciones seguidas. Espera un minuto.», `ACTION_NOT_ALLOWED` «Esta app no se puede manejar desde el panel.», `ACTION_FAILED` «El servidor no pudo hacerlo. Mira el estado de la app y prueba otra vez.», `AUDIT_WRITE_FAILED` «No se pudo apuntar la acción, así que no se hizo. Prueba en un momento.»

- [ ] Comprobar con el `lector` si la lista de apps incluye contenedores parados (estado `exited`); si no, se apunta y se resuelve en este paso con prueba `stopped app is listed as stopped`.
- [ ] **Pruebas primero:** `code-dialog.test.tsx`: `button is disabled until six digits`, `letters are ignored`, `escape closes and focus returns`, `dialog shows error and keeps the code field` (RF 4), `enter confirms`. `app-actions.test.tsx`: `running app shows restart and stop`, `stopped app shows start`, `not manageable shows the sentence and no buttons`, `success shows done message`. e2e (Playwright, API falsa de e2e): diálogo a 375 px claro y oscuro, sin scroll lateral.
- [ ] `pnpm --filter @vigia/web test` (`--maxWorkers=2`), build + `pnpm e2e`, `typecheck`, `lint`. Capturas 375 y 1280 revisadas.
- [ ] Commit `feat(web): app actions with a code dialog (block 6 step 5)`, push, CI verde.

**Terminado cuando:** el diálogo pide el código, muestra cada error con qué hacer y la acción buena actualiza la app (pruebas + capturas).

### Bloque 6 · Paso 6 de 7 — Web: pantalla de auditoría

**Skill:** `superpowers:test-driven-development` + `vectorlab-ux-skills:page-patterns` (lista), `empty-states`, `loaders`, `viewports`. **Modelo:** Opus orquesta, `programador` (Sonnet) escribe.

**Archivos e interfaces:**
- `apps/web/src/audit/`: `audit-page.tsx` (ruta `/audit`, texto de cabecera del boceto), `audit-filters.tsx` (tipo y fecha, con «Quitar el filtro» y «Quitar todos»), `audit-table.tsx` (Cuándo, Quién, Qué, Desde, Resultado; bajo 560 px «quién, desde» pasa bajo «Qué»; Desde vacío → «el propio servidor»), `audit-phrase.ts` (`auditPhrase(entry, t): string`, una frase por evento con sus datos), `audit-pager.tsx` («1–10 de 46 líneas», Anterior/Siguiente). Estados vacíos del boceto («Hoy no ha cambiado ningún ajuste» con «Quitar los filtros» y «Ver los últimos 7 días»).
- `apps/web/src/api/audit.ts`: `fetchAudit(query)`. Menú: «Auditoría» activa en `menu-items.ts`; ruta en `app.tsx`.
- El buscador del boceto **no** entra (la API no busca texto): a `docs/IDEAS.md`.

- [ ] **Pruebas primero:** `audit-phrase.test.ts`: `every event has a phrase in es and en`, `restart done reads like the mockup`, `rule change says old and new value`. `audit-page.test.tsx`: `rows newest first`, `kind filter changes the query`, `empty filtered view offers to clear filters`, `pager shows range and total`, `server rows say the server itself`. e2e: `/audit` a 375 px claro y oscuro, sin scroll lateral.
- [ ] Pruebas web, build + `pnpm e2e`, `typecheck`, `lint`; suite completa sola al final (sin agentes vivos, `free -h` antes). Capturas 375 y 1280 revisadas.
- [ ] Commit `feat(web): audit screen (block 6 step 6)`, push, CI verde.

**Terminado cuando:** la pantalla de auditoría lista, filtra y pagina como el boceto, en es/en, claro y oscuro (pruebas + capturas).

### Bloque 6 · Paso 7 de 7 — Servidor, prueba de Arin y cierre del bloque

**Skill:** `superpowers:verification-before-completion` + `vectorlab-ux-skills:ux-audit`. **Modelo:** Opus, sin agentes.

- [ ] `infra/compose/gen-api-db-password.sh`: añade `VIGIA_API_DB_PASSWORD` a `/opt/vigia/.env` si no está (aleatoria de 32 bytes, sin imprimirla). `docker-compose.yml`: `migrate` recibe `VIGIA_API_DB_PASSWORD`; la `DATABASE_URL` de `api` pasa a `vigia_api`. Commit `chore(compose): api uses the restricted vigia_api role (block 6 step 7)`.
- [ ] Desplegar (`sudo` con `~/privado/home_lab/sudo.txt` por `sudo -S`, sin mostrarla). Contenedores sanos, panel 200, sin puertos nuevos, memoria total < 500 MB.
- [ ] **En la base real**, como `vigia_api`: `UPDATE audit_log …` y `DELETE FROM audit_log …` fallan con «permission denied»; como `vigia`, fallan por el disparador. Se apunta la salida (sin claves) en la bitácora.
- [ ] **Arin, con el iPhone:** abre la app `test-app`, pulsa Reiniciar, escribe un código malo → ve el error; escribe el bueno → se reinicia, llega el aviso «Arin reinició test-app» y aparecen la línea en Auditoría y el evento en la Línea de tiempo. Si la regla «Acción hecha» está apagada en su panel, Claude le dice dónde encenderla.
- [ ] Con `curl` dentro de la red: parar `vigia-db` con código bueno → 403 `ACTION_NOT_ALLOWED`.
- [ ] `ux-audit` de las pantallas del bloque; «Terminado cuando» del mapa repasado uno a uno con su prueba.
- [ ] Commit `docs: close block 6 (block 6 step 7)`; «CONTINUAR AQUÍ» con el Paso 1 del Bloque 7.

**Terminado cuando** (mapa): reiniciar sin código o con código malo falla; con código bueno funciona y avisa; parar el portero o la base de datos se rechaza (prueba); un UPDATE o DELETE sobre la auditoría con el usuario de la API falla (prueba y en la base real); `ux-audit` hecho.

## Riesgos de este bloque

1. **Cambiar el usuario de la API rompe el despliegue** (falta la clave o un permiso). → `migrate` falla antes de que arranque la API (`DB_ROLE_SETUP_FAILED`); el despliegue ya vuelve a la versión anterior si la salud falla; se prueba primero en el Paso 7 con Claude delante.
2. **PGlite no admite roles.** → El disparador se prueba siempre en PGlite; el rol se prueba en la base real en el Paso 7.
3. **Un código robado junto con la sesión.** → Re-TOTP de un solo uso, 5 fallos → bloqueo de 15 min y aviso, límite de 6 por minuto, todo apuntado.
4. **Ruido del aviso «Acción hecha».** → Silencio de 30 min y regla apagable (decisión de Arin).
