# Bloque 5 — Avisos al móvil y utilidades de vigilancia: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 11» es **una ventana**. El orquestador (ventana principal) planifica, verifica y cierra; el agente `programador` solo recibe un paso ya detallado; el agente `lector` busca y resume. Nunca se avanza al paso siguiente en la misma ventana. Al terminar cada paso: entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` (qué y por qué + 3 preguntas de entrevista), «CONTINUAR AQUÍ» reescrito con el prompt del paso siguiente, cierre corto.

**Goal:** que el iPhone de Arin reciba avisos (Web Push de la PWA) cuando algo va mal, sin repeticiones de más, que un vigilante externo mande un email si Vigía deja de dar señales, y que el panel tenga modo mantenimiento, tendencias semanales y avisos de caducidad.

**Architecture:** quien detecta algo (API: datos del host, apps, problemas, entradas; worker: comprobaciones de webs, tendencias, caducidades) llama a **una sola función** `raiseAlert` (en `@vigia/db`). Esa función mira si la regla está activa, si hay mantenimiento y si la regla está en su silencio; si pasa, escribe el aviso ya redactado en una **bandeja de salida** (`alert_outbox`). El **worker** es el único que tiene la clave privada VAPID: cada 5 s lee la bandeja y lo manda con `web-push` a todos los móviles suscritos. Las reglas son **por nivel**: mientras la condición dura, se vuelve a llamar a `raiseAlert` en cada vuelta y es el silencio guardado en la base de datos el que evita repetir (sobrevive a reinicios). El worker también da el latido a Healthchecks.io cada minuto, pero solo si la cadena portero → API → base de datos está viva. Un temporizador del host escribe un archivo pequeño con actualizaciones, reinicio pendiente y aparatos de Tailscale, que el portero lee en solo lectura (mismo patrón que el relevo de journald).

**Tech Stack:** TypeScript estricto, Node 26, pnpm, Fastify 5, Zod 4, Drizzle + PostgreSQL 18 (PGlite en pruebas), pg-boss, `web-push` (librería del PRD §11), React 19 + react-i18next, service worker escrito a mano (sin plugin de Vite), Vitest, Playwright, Docker Compose, systemd (timer en el host), Healthchecks.io, Cloudflare Email Routing.

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (F5, F13 · 4, 6 y 9, §9.5 G «aviso push de…», §10 auto-vigilancia y disco > 85 %, §6.6 canal de alertas, §7.6 origen fijo `server.mimbri.com`) y la sección «Bloque 5» de `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md`. Bocetos: `design/mockups/alerts.html` (+ `alerts/rule-sections.js`), `settings.html` (+ `settings/notifications.js`, `settings/maintenance.js`).

## Hechos comprobados (2026-12-12, solo lectura)

- Servidor: `/sys/class/power_supply/ADP1` (Mains, `online` = 1) y `BAT0`; `thermal_zone0`. No hay `/var/run/reboot-required` ahora. **No existe** `/usr/lib/update-notifier/apt-check`: las actualizaciones se cuentan con `apt-get -s upgrade`. Hay `openssl`. RAM libre unos 2,4 GB.
- `mimbri.com` **no tiene registros MX ni TXT**: Cloudflare Email Routing se puede activar sin pisar nada (Arin aprueba igualmente).
- Código: worker con pg-boss (`run-checks` cada minuto, `cleanup` 03:30) y bucle de internet cada 15 s fuera de pg-boss (`apps/worker/src/internet/internet-cron.ts`). El worker solo recibe `DATABASE_URL` y tiene `mem_limit 128m`; la API 256m.
- `HostStatus` (`packages/shared/src/metrics.ts`) ya trae `battery.pluggedIn`, `battery.levelPct`, `tempC`, memoria y disco (usado y total); llega a la API cada 5 s. `host_metric_minutes` **no** guarda `pluggedIn` ni totales. `app_metric_minutes` guarda `cpu_avg` y `mem_avg` por app y minuto (base de las tendencias); `check_results` guarda `duration_ms`.
- `AppInfo` trae `restartCount`, `memBytes`, `manageable`. Los contenedores de Vigía se llaman `vigia-…` (proyecto Compose `vigia`).
- Login en `apps/api/src/auth/login.ts` (`attemptLogin`: fallo en :55, éxito en :58). **No hay** tabla de auditoría ni de ajustes. Última migración `0003`; último ADR `0006`.
- Web: no hay service worker, manifiesto ni iconos; `alerts` y `settings` están en el menú pero desactivados (`apps/web/src/shell/menu-items.ts`). CSP en `apps/api/src/security/headers.ts`, sin `worker-src` ni `manifest-src`.
- `web-push` y VAPID no aparecen en el código. `maintenance` solo existe como tipo de la línea de tiempo.

## Decisiones de este plan (y choques con lo ya hecho)

- **Bandeja de salida en la base de datos (ADR `0007-alerts-outbox.md`):** la API no guarda la clave privada VAPID (si alguien rompe la API, no puede mandar avisos falsos al móvil). La API y el worker solo escriben filas; el worker las manda. Así un fallo del servicio de Apple no frena la API y los reintentos quedan a la vista.
- **Reglas por nivel + silencio guardado:** las condiciones con duración («RAM > 90 % durante 5 min») se miden en memoria en la API (con las muestras de cada 5 s); si la API se reinicia, la cuenta empieza de cero, pero el silencio vive en `alert_state` y no se repite el aviso. Lo silenciado se cuenta y el siguiente aviso dice «y N veces más».
- **Mantenimiento:** `scope = 'all'` o el nombre de una app. Silencia los avisos de esa app (o todos), **menos los de seguridad** (entradas al panel y por SSH, fallos repetidos, aparato nuevo): un intruso no debe poder esconderse tras un mantenimiento. El texto del boceto se completa con «Los avisos de seguridad sí llegan». Lo que pasa durante el mantenimiento se sigue apuntando; al acabar, si la condición sigue, el aviso llega en la siguiente vuelta. Queda como periodo `maintenance` en la línea de tiempo; la entrada de **auditoría** se añade en el Bloque 6, que crea la tabla de auditoría (el mapa lo pedía aquí; sin tabla no hay dónde).
- **Reglas que el boceto no tenía y pide el PRD:** «Entrada por SSH» (cada una), «Entradas fallidas en el panel», «Aparato nuevo en Tailscale» (en Seguridad); «Vigía deja de recibir datos» (portero caído), «Vigía gasta de más» (auto-vigilancia), y una sección nueva «Sistema» con «Caducidades y actualizaciones» y «Tendencias». Mismo componente que el boceto (interruptor + números); no hace falta boceto nuevo. «Acción hecha» existe apagada y la usará el Bloque 6; «cambio de clave en Conexiones» llega con el Bloque 7.
- **Aparato nuevo en Tailscale sí se puede detectar** sin clave de la API de Tailscale: el temporizador del host guarda la lista de aparatos de `tailscale status --json`; el primer día aprende la lista sin avisar.
- **Datos del host que el portero no puede leer** (actualizaciones, reinicio pendiente, Tailscale): `vigia-host-facts.timer` (cada 6 h y al arrancar) como root escribe `/run/vigia/host-facts.json` (`root:docker 0640`, escritura atómica); el portero ya monta `/run/vigia` en solo lectura. Cero código nuevo con poder en el host.
- **Certificado y dominio desde el worker:** el certificado se mira con una conexión TLS a `caddy:443` con SNI = `VIGIA_DOMAIN`; el dominio con RDAP (`https://rdap.org/domain/<dominio registrable>`, últimas dos etiquetas; sin respuesta → no se avisa y el semáforo no dice nada).
- **Notificación sin secretos:** título = color del semáforo + «Vigía» (`🔴 Vigía`, `🟡 Vigía`, `🔵 Vigía`); cuerpo = frase corta con el nombre de la app, unidad o usuario como mucho. **Nunca** IPs, mensajes de error, textos de notas ni rutas internas. El enlace al tocar es una ruta relativa del panel (`/problems/<id>`, `/apps/<nombre>`, `/`).
- **Pantalla de ajustes:** este bloque solo construye las secciones Notificaciones y Mantenimiento del boceto `settings.html` (Cuenta y Conexiones llegan en los Bloques 6 y 7; no se pintan huecos vacíos).
- **Claves VAPID:** se generan una sola vez en el servidor (`infra/compose/gen-vapid.sh`, dentro de la imagen del worker) y se añaden a `~/vigia-compose/.env`; la privada nunca se imprime. Cambiarlas obliga a volver a suscribir el móvil: no se rotan sin motivo.

## Global Constraints

- Chat en español; código, nombres, commits, README y ADR en inglés. Secretos nunca en el chat ni en el repo: claves VAPID, URL del latido de Healthchecks (`VIGIA_HEARTBEAT_URL`) y endpoints de suscripción viven solo en `.env` o en la base de datos.
- 0 puertos abiertos a internet; ningún contenedor publica puertos. El worker solo sale a: servicios push, `hc-ping.com`, `rdap.org`.
- Presupuesto: stack < 500 MB en reposo, CPU < 10 %; worker sigue en `mem_limit 128m`, portero < 60 MB.
- Silencios y números por defecto (los del boceto `alerts/rule-sections.js` más los nuevos): `power-loss` 30 min; `battery-low` < 20 %, 15 min; `app-down` bucle = 3 reinicios en 10 min, 30 min; `problem-new` 60 min; `memory-high` > 90 % durante 5 min, 30 min; `disk-high` > 85 %, 6 h; `temp-high` > 80 °C durante 2 min, 30 min; `panel-login` sin silencio; `action-done` apagada, 30 min; `ssh-failed` 5 fallos en 10 min, 30 min; `ssh-login` sin silencio; `login-failed` 5 fallos en 10 min, 30 min; `tailscale-device` sin silencio; `gatekeeper-silent` 2 min sin datos, 30 min; `panel-heavy` > 500 MB durante 10 min, 6 h; `expiry` certificado < 14 días, dominio < 30 días, 24 h; `updates` reinicio pendiente o actualizaciones de seguridad durante 3 días, 24 h; `trends` +30 %, 7 días.
- Límites de los números editables: porcentajes 1–100, °C 40–110, minutos 1–1440, veces 1–100. Inválido → 400 `ALERT_RULE_INVALID`.
- Push: TTL 3600 s, urgencia `high` para rojo y `normal` para el resto, cuerpo cifrado ≤ 3 KB, `tag` = `regla:asunto` (el móvil sustituye en vez de apilar). Bandeja: hasta 5 intentos (30 s × intento), se abandona a la hora → `PUSH_GAVE_UP`. Respuesta 404/410 → se borra esa suscripción.
- Latido: cada 60 s, timeout 10 s; solo si la última fila de `host_metric_minutes` tiene ≤ 3 min. Healthchecks: periodo 1 min, gracia 2 min (email a los ~3 min).
- Mantenimiento: duraciones 30 min, 1 h, 2 h, 4 h (boceto); alargar suma 30 min; máximo 24 h en total; uno activo por `scope`.
- Sesión: rutas nuevas con `requireSession`; las que cambian algo también con CSRF. CSP añade `manifest-src 'self'` y `worker-src 'self'`; `/sw.js` se sirve con `Cache-Control: no-cache`.
- Pantallas según bocetos (`alerts.html`, `settings.html`, `design/DESIGN.md`): móvil desde 375 px, claro y oscuro, es/en con todos los textos en `apps/web/src/i18n/locales/*.json`; los textos de las notificaciones (que redacta el servidor) en `packages/shared/src/alerts/phrases.ts`, es/en, con el idioma guardado al suscribir. Se cierra con `vectorlab-ux-skills:ux-audit`.
- Cobertura ≥ 80 % en `packages/db/src/alerts/**`, `apps/api/src/alerts/**` y `apps/worker/src/push/**`.
- **Ley de código fácil de depurar:** una cosa por archivo, carpetas por tema, ideal 100–150 líneas, tope 200 (también pruebas). Errores con nombre y `code`: `ALERT_RULE_INVALID`, `ALERT_STORE_FAILED`, `PUSH_SUBSCRIPTION_INVALID`, `PUSH_SEND_FAILED`, `PUSH_GAVE_UP`, `PUSH_NOT_CONFIGURED`, `HEARTBEAT_FAILED`, `MAINTENANCE_INVALID`, `MAINTENANCE_NOT_FOUND`, `GK_HOST_FACTS_UNAVAILABLE`, `EXPIRY_CHECK_FAILED`, `TRENDS_FAILED`.
- Nada nuevo a mitad de camino: ideas a `docs/IDEAS.md`. `sudo` en el servidor: Claude con `~/privado/home_lab/sudo.txt` por `sudo -S`, sin mostrarla. No se commitean los cambios ajenos de `infra/` ni `docs/BITACORA-servidor-antigua.md`.

## Review Focus

1. **Un móvil que ya no existe** (Arin borró la PWA o cambió de iPhone): el servicio push responde 410 → se borra solo esa suscripción, el aviso sigue a los demás y no hay bucle de reintentos. → prueba `gone subscription is deleted and others still receive` (Paso 3).
2. **Valor que baila en el límite** (RAM 89 % / 91 % cada 5 s): «durante 5 min» exige 5 min **seguidos**; y dentro del silencio sale un solo aviso, con «y N veces más» en el siguiente. → pruebas `memory above limit with a dip does not alert` y `second alert says how many were silenced` (Pasos 2 y 5).
3. **Reinicio de la API o del servidor:** al volver, no se repiten los avisos que están dentro de su silencio, y no se avisa de «corte de luz» solo porque la API no recuerda el estado anterior (primera muestra = aprender). → pruebas `restart keeps silence` y `first sample on mains does not alert` (Pasos 2 y 5).
4. **El mantenimiento acaba con el fallo aún presente:** el aviso llega en la siguiente vuelta después del fin; y los avisos de seguridad llegan también durante el mantenimiento. → pruebas `alert arrives after maintenance ends` y `security alert ignores maintenance` (Paso 2).
5. **Secretos en la notificación:** ningún cuerpo lleva IP, mensaje de error, texto de nota ni usuario de base de datos; el enlace es relativo y el service worker no abre URLs de otro origen. → pruebas `ssh login body has user but no ip`, `problem body has app but not the error text` (Paso 2) y `notification click ignores absolute urls` (Paso 8).

---

## Mapa de archivos (lo que crea o cambia el bloque)

```
docs/adr/                  0007-alerts-outbox.md, 0008-host-facts-timer.md
infra/host/facts/          vigia-host-facts.service, vigia-host-facts.timer, host-facts.sh, install-facts.sh
infra/compose/             docker-compose.yml (env push y latido), .env.example, gen-vapid.sh
packages/shared/src/alerts/ rules.ts (ids, sección, nivel, esquemas de números, valores por defecto), phrases.ts,
                           push.ts (suscripción, payload), maintenance.ts, settings.ts (+ .test.ts)
packages/shared/src/       metrics.ts (HostFacts), traffic-light/{types,rules,compute}.ts (cambian)
packages/db/src/           schema/alerts.ts, drizzle/0004_*.sql,
                           alerts/{raise-alert,rule-config,silence,maintenance-query,render}.ts (+ .test.ts)
apps/gatekeeper/src/host/  host-facts.ts (lee el archivo, caché 60 s)
apps/api/src/alerts/       rules-routes.ts, push-routes.ts, maintenance-routes.ts, settings-routes.ts,
  producers/               host-alerts.ts, app-alerts.ts, security-alerts.ts, vigia-alerts.ts, facts-alerts.ts
apps/api/src/              auth/login.ts, ingest/*, problems/grouping/record-events.ts (llaman a los productores),
                           security/headers.ts (CSP), web/ (cabecera de /sw.js)
apps/worker/src/push/      outbox-sender.ts, vapid-config.ts, push-cron.ts
apps/worker/src/           heartbeat/heartbeat.ts, checks/ (llama a raiseAlert), expiry/{cert-expiry,domain-expiry}.ts,
                           trends/{trends-query,trends-rules}.ts, maintenance/maintenance-closer.ts, boss.ts
apps/web/public/           manifest.webmanifest, sw.js, icons/{icon-192,icon-512,apple-touch-icon}.png
apps/web/src/              pwa/ (registro, suscripción, guía de instalación en iPhone), settings/ (notificaciones,
                           mantenimiento), alerts/ (reglas por secciones), shell/menu-items.ts, i18n/locales/*.json
infra/blindaje/CHECKLIST.md filas X1–X3; docs/seguridad/blindaje.md (medición)
```

---

### Bloque 5 · Paso 1 de 11 — Plan detallado (este documento)

- [x] Leer mapa, spec, bitácora, bocetos y código; comprobar en el servidor batería, temperatura, reinicio pendiente y apt (solo lectura) y los MX de `mimbri.com`; escribir este plan.

### Bloque 5 · Paso 2 de 11 — Contratos, tablas y `raiseAlert`

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces (produce):**
- `AlertRuleId = 'power-loss' | 'battery-low' | 'app-down' | 'problem-new' | 'memory-high' | 'disk-high' | 'temp-high' | 'gatekeeper-silent' | 'panel-heavy' | 'expiry' | 'updates' | 'trends' | 'panel-login' | 'login-failed' | 'ssh-login' | 'ssh-failed' | 'tailscale-device' | 'action-done'`. `RULES: Record<AlertRuleId, { section: 'power' | 'apps' | 'server' | 'system' | 'security'; level: 'critical' | 'warning' | 'info'; defaultEnabled: boolean; params: ZodObject; defaults: Record<string, number> }>` con los valores de Global Constraints (`silenceMin` en todas; `limitPct`, `limitC`, `forMin`, `limit`, `windowMin`, `loopRestarts`, `loopWindowMin`, `certDays`, `domainDays`, `pct` según la regla). Nivel: rojo `power-loss`, `app-down`, `gatekeeper-silent`, `login-failed`, `ssh-failed`, `tailscale-device`; azul `panel-login`, `ssh-login`, `action-done`; amarillo el resto.
- `AlertRuleConfig = { id; enabled; params }`, `AlertRulesUpdate = { rules: AlertRuleConfig[] }`. `PushSubscriptionInput = { endpoint: https URL ≤ 1000; keys: { p256dh; auth } ; label: string ≤ 60; lang: 'es' | 'en' }`. `PushPayload = { title; body ≤ 200; url: string /^\/[^/]/ ; tag }`. `MaintenanceInput = { scope: 'all' | string; minutes: 30 | 60 | 120 | 240 }`, `MaintenanceWindow = { id; scope; startsAt; endsAt; endedAt: string | null }`. `NotifySettings = { enabled: boolean; heartbeat: { lastOkAt: string | null; lastError: string | null } }`.
- Tablas (`packages/db/src/schema/alerts.ts`, migración `0004`): `alert_rules (server_id, rule_id, enabled, params jsonb, updated_at; PK (server_id, rule_id))`; `alert_state (server_id, rule_id, subject_key text, last_sent_at, silenced_count int default 0; PK (server_id, rule_id, subject_key))`; `alert_outbox (id bigserial, server_id, rule_id, created_at, title, body, url, tag, urgency, attempts int default 0, next_try_at, sent_at null, gave_up_at null, last_error null)` con índice parcial `(next_try_at) where sent_at is null and gave_up_at is null`; `push_subscriptions (id uuid, server_id, endpoint text unique, p256dh, auth, label, lang, created_at, last_ok_at null, last_error null)`; `maintenance_windows (id uuid, server_id, scope, starts_at, ends_at, ended_at null)`; `app_settings (server_id, key, value jsonb, updated_at; PK (server_id, key))`.
- `AlertInput = { rule: AlertRuleId; subject: string | null; app: string | null; vars: Record<string, string | number>; url: string }`.
- `raiseAlert(db, serverId, input: AlertInput, now: Date): Promise<'queued' | 'disabled' | 'notify-off' | 'maintenance' | 'silenced'>`, en una transacción y en este orden: regla apagada → `disabled`; ajuste `notify.enabled` falso → `notify-off`; regla no `security` y mantenimiento activo con `scope 'all'` o `= input.app` → `maintenance`; `alert_state` con `now − last_sent_at < silenceMin` → `silenced_count + 1`, `silenced`; si no → `renderAlert` + fila en `alert_outbox` + `last_sent_at = now`, `silenced_count = 0`. Fallo → `ALERT_STORE_FAILED`.
- `renderAlert(input, rule, lang, silencedCount): PushPayload` (frases de `phrases.ts`; si `silencedCount > 0`, añade « (y N veces más)»). `getRuleConfig(db, serverId, id)` (fila o valores por defecto). `activeMaintenance(db, serverId, now): MaintenanceWindow[]`.

- [ ] Arin aprobó el plan (commit del plan ya hecho en el Paso 1).
- [ ] **Pruebas primero:** `rules.test.ts`: `every rule has defaults that pass its schema`, `percent over 100 is invalid`, `security rules are panel-login, login-failed, ssh-login, ssh-failed, tailscale-device, action-done`. `push.test.ts`: `endpoint must be https`, `payload url must be relative` (RF 5). `raise-alert.test.ts` (PGlite): `first alert is queued`, `second within silence is silenced and counted`, `second alert says how many were silenced` (RF 2), `restart keeps silence` (estado leído de la base, RF 3), `disabled rule is not queued`, `notify off queues nothing`, `maintenance for all silences app-down`, `maintenance for one app silences only that app`, `security alert ignores maintenance` (RF 4), `alert arrives after maintenance ends` (RF 4), `ssh login body has user but no ip` (RF 5), `problem body has app but not the error text` (RF 5), `english phrases when lang is en`.
- [ ] `pnpm test`, `typecheck`, `lint`; migración aplicada con PGlite.
- [ ] ADR 0007. Commit `feat(alerts): rules, outbox tables and raiseAlert (block 5 step 2)`, push, CI verde.

### Bloque 5 · Paso 3 de 11 — Worker: envío de push, latido y claves VAPID

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces:**
- Consume: tablas y tipos del Paso 2.
- `readVapidConfig(env): { publicKey; privateKey; subject } | null` (falta alguna → `null` y un solo log `PUSH_NOT_CONFIGURED`; el worker no se cae).
- `sendOutbox(deps: { db; serverId; send: (sub, payload: string, opts: { TTL; urgency; topic? }) => Promise<{ statusCode: number }>; now; log }): Promise<{ sent: number; failed: number }>`: toma hasta 20 filas pendientes con `next_try_at ≤ now` (`for update skip locked`); para cada una manda a todas las suscripciones; 2xx → `last_ok_at`; 404/410 → borra la suscripción; otro error → `last_error` en la suscripción. La fila queda `sent_at` si algún envío fue bien **o** si no hay suscripciones (`last_error = 'no-subscriptions'`); si todos fallaron, `attempts + 1`, `next_try_at = now + 30 s × attempts`; con 5 intentos o más de 1 h → `gave_up_at`, log `PUSH_GAVE_UP`.
- `startPushCron({ intervalMs: 5000 })` como `internet-cron.ts`. `send` real = `webpush.sendNotification` con la config VAPID.
- `heartbeatOnce(deps: { db; serverId; url: string | null; fetch; now }): Promise<'ok' | 'stale' | 'failed' | 'off'>`: sin URL → `off`; última fila de `host_metric_minutes` con más de 3 min → `stale` (no se manda nada, para que Healthchecks avise); si no, `GET url` con 10 s → `ok` / `failed` (`HEARTBEAT_FAILED`); guarda `app_settings['heartbeat'] = { lastOkAt, lastError }`. Cada 60 s.
- `infra/compose/gen-vapid.sh`: si `.env` ya tiene `VAPID_PUBLIC_KEY`, no hace nada; si no, ejecuta `npx web-push generate-vapid-keys --json` dentro de la imagen del worker y añade `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:alertas@<dominio>` sin imprimir la privada. Compose: worker recibe las tres + `VIGIA_HEARTBEAT_URL`; la API solo `VAPID_PUBLIC_KEY`. `.env.example` con los nombres vacíos.

- [ ] **Pruebas primero:** `outbox-sender.test.ts` (PGlite + `send` falso): `sends one row to two phones`, `gone subscription is deleted and others still receive` (RF 1), `all failed retries after 30 s`, `gives up after 5 tries`, `gives up after one hour`, `no subscriptions marks sent`, `payload is under 3 KB`. `heartbeat.test.ts`: `fresh data pings`, `stale data does not ping` , `no url is off`, `failed ping is saved as lastError`. `vapid-config.test.ts`: `missing key returns null and logs once`.
- [ ] `pnpm test` (cobertura `push/**` ≥ 80 %), `typecheck`, `lint`; `docker compose config` y `test-compose.sh` verdes.
- [ ] Commit `feat(worker): push outbox sender, heartbeat and vapid keys (block 5 step 3)`, push, CI verde.

### Bloque 5 · Paso 4 de 11 — API: rutas de suscripción, reglas, mantenimiento y ajustes

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces:**
- `GET /api/push/config` → `{ publicKey: string | null }`. `POST /api/push/subscriptions` (`PushSubscriptionInput`, mismo endpoint = actualiza) → 201 `{ id }`; `GET` → `{ items: { id; label; createdAt; lastOkAt; lastError }[] }` (sin endpoint ni claves); `DELETE /api/push/subscriptions/:id`; `POST /api/push/test` → fila directa en la bandeja (sin reglas ni mantenimiento, frase «Notificación de prueba: si la ves, los avisos funcionan»), 202; sin suscripciones → 409 `PUSH_SUBSCRIPTION_INVALID`.
- `GET /api/alerts/rules` → `AlertRuleConfig[]` en el orden de `RULES`; `PUT /api/alerts/rules` (`AlertRulesUpdate`, parcial) → 400 `ALERT_RULE_INVALID` con la regla y el campo.
- `GET /api/maintenance` → `MaintenanceWindow[]` activos; `POST` (`MaintenanceInput`) → 201 y periodo `maintenance` en la línea de tiempo (`ref_id = id`); `PATCH /api/maintenance/:id` `{ action: 'end' | 'extend' }` (`extend` +30 min, tope 24 h → 400 `MAINTENANCE_INVALID`; `end` cierra el periodo); 404 `MAINTENANCE_NOT_FOUND`. Avisa al hub (`status`).
- `GET /api/settings/notify` → `NotifySettings`; `PUT` `{ enabled: boolean }`.
- CSP con `manifest-src 'self'; worker-src 'self'`; `/sw.js` con `Cache-Control: no-cache` y `Service-Worker-Allowed: /`.

- [ ] **Pruebas primero:** `push-routes.test.ts`: `subscribe twice with same endpoint keeps one`, `list never returns endpoint or keys`, `http endpoint is 400`, `test without phones is 409`, `requires session and csrf`. `rules-routes.test.ts`: `defaults when nothing saved`, `partial update keeps the rest`, `temperature 200 is 400 with field name`. `maintenance-routes.test.ts`: `start writes a maintenance period`, `second window for same scope is 400`, `extend past 24 h is 400`, `end closes the period`. `headers.test.ts`: `csp allows same-origin worker and manifest`, `sw.js is not cached`.
- [ ] `pnpm test`, `typecheck`, `lint`.
- [ ] Commit `feat(api): push subscriptions, alert rules, maintenance and notify settings routes (block 5 step 4)`, push, CI verde.

### Bloque 5 · Paso 5 de 11 — Productores de avisos: host, apps, auto-vigilancia y comprobaciones

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces:**
- `evaluateHost(state: HostAlertState, host: HostStatus, rules, now): { state; alerts: AlertInput[] }` (pura). `state` guarda desde cuándo dura cada condición y el último `pluggedIn`. Primera muestra: aprende `pluggedIn` sin avisar si está enchufado; si ya está en batería, avisa (`power-loss`). `power-loss` mientras `pluggedIn === false`; `battery-low` si además `levelPct < limitPct`; `memory-high` si `used/total ≥ limitPct` durante `forMin` seguidos (una muestra por debajo reinicia la cuenta); `disk-high` sin duración; `temp-high` como memoria; enlace `/server`.
- `evaluateApps(state, apps: AppInfo[], rules, now)`: `app-down` (solo `manageable`) si pasa de `running` a `exited|dead` o si `restartCount` sube `loopRestarts` veces en `loopWindowMin`; asunto y `app` = nombre, enlace `/apps/<nombre>`.
- `evaluateVigia(state, { hostAgeS; apps }, rules, now)` cada 15 s en la API: `gatekeeper-silent` si `hostAgeS ≥ forMin × 60`; `panel-heavy` si la suma de `memBytes` de los contenedores `vigia-*` ≥ `limitMb` durante `forMin`.
- Conexión: la ingesta de host y de apps llama a `evaluateHost` / `evaluateApps` y luego a `raiseAlert` por cada aviso (errores se registran, nunca rompen la ingesta). Worker: `detectCheckTransition` → `opened` y mientras siga `down` → `raiseAlert('app-down', subject = nombre de la comprobación)`.

- [ ] **Pruebas primero:** `host-alerts.test.ts`: `unplugged raises power-loss`, `first sample on mains does not alert` (RF 3), `battery 15 percent on battery raises battery-low`, `memory 92 percent for 5 minutes raises`, `memory above limit with a dip does not alert` (RF 2), `disk 86 percent raises at once`, `temp 85 for 2 minutes raises`. `app-alerts.test.ts`: `running to exited raises app-down`, `3 restarts in 10 minutes raises loop`, `non manageable is ignored`. `vigia-alerts.test.ts`: `no host data for 2 minutes raises gatekeeper-silent`, `vigia containers over 500 MB for 10 minutes raises panel-heavy`. Worker: `check down raises app-down while it stays down`. Integración (PGlite): `ingest of an unplugged host queues one outbox row`.
- [ ] `pnpm test` (cobertura `alerts/**` ≥ 80 %), `typecheck`, `lint`.
- [ ] Commit `feat(alerts): host, app, self-monitoring and check alert producers (block 5 step 5)`, push, CI verde.

### Bloque 5 · Paso 6 de 11 — Productores de seguridad y problemas; mantenimiento en el semáforo

**Skill:** `superpowers:test-driven-development`. **Modelo:** Opus orquesta, `programador` escribe.

**Interfaces:**
- `attemptLogin`: éxito → `raiseAlert('panel-login', vars { device: etiqueta corta del user-agent «iPhone» / «Linux» / «otro» })`; fallo → ventana deslizante en memoria (`createFailureWindow(windowMin)`), al llegar a `limit` → `login-failed`.
- `recordEvents` devuelve también `{ newProblems: {id; title; app}[]; reopened: …[]; sshLogins: {user}[]; sshFailedInWindow: number }`; la ingesta llama a `raiseAlert`: `problem-new` (asunto = huella, enlace `/problems/<id>`, cuerpo con el título de `problemTitle` en versión servidor —tipo y app—, nunca `sample`), `ssh-login` (`vars.user`, sin IP), `ssh-failed` si los eventos `ssh-failed` de los últimos `windowMin` ≥ `limit`.
- Semáforo: `RuleInput` añade `maintenance: { scope: string; endsAt: string }[]`; razón nueva `maintenance` de nivel informativo que **no** cambia el color («En mantenimiento hasta las {{until}}: {{scope}}»; `all` → «todo el servidor»). Si `compute` no admite razones informativas, se añade el nivel `info` a `types.ts`.
- Worker: `closeEndedMaintenance(db, now)` cada 60 s → `ended_at = ends_at` y cierra el periodo de la línea de tiempo.

- [ ] **Pruebas primero:** `security-alerts.test.ts`: `successful login raises panel-login`, `5 failed logins in 10 minutes raise login-failed once`, `4 failures do not`, `ssh login raises ssh-login with user`, `5 ssh failures in 10 minutes raise ssh-failed`. `record-events` amplía: `new problem is returned for alerting`, `reopened problem is returned`. Semáforo: `maintenance adds a reason but keeps green`, `maintenance phrase names the app`. Worker: `ended maintenance is closed with its end time`.
- [ ] `pnpm test`, `typecheck`, `lint`; prueba de claves i18n en verde (frases nuevas es/en).
- [ ] Commit `feat(alerts): security and problem alerts, maintenance in traffic light (block 5 step 6)`, push, CI verde.

### Bloque 5 · Paso 7 de 11 — Datos del host, caducidades y tendencias

**Skill:** `superpowers:test-driven-development` + `superpowers:verification-before-completion` (host). **Modelo:** Opus; `programador` para el código.

**Interfaces:**
- `host-facts.sh` (bash, `set -euo pipefail`): escribe `{ "at", "rebootRequired": bool, "updates": n, "securityUpdates": n, "tailscalePeers": [{ "id", "name" }] }` en `/run/vigia/host-facts.json.tmp` y lo mueve (atómico), `chown root:docker`, `chmod 0640`. Actualizaciones: `apt-get -s upgrade` (`^Inst` = total; con `-security` = seguridad). `vigia-host-facts.service` (`Type=oneshot`, `ProtectHome=yes`, `NoNewPrivileges=yes`, `PrivateTmp=yes`) + `.timer` (`OnBootSec=2min`, `OnUnitActiveSec=6h`). `install-facts.sh` idempotente.
- `HostFacts` (Zod) en `metrics.ts`; `HostStatus.facts: HostFacts | null`; portero `readHostFacts(path)` con caché 60 s (archivo que falta → `null` y un solo `GK_HOST_FACTS_UNAVAILABLE`).
- API `evaluateFacts(state, facts, rules, now)`: `updates` si `rebootRequired` o `securityUpdates > 0` desde hace ≥ 3 días; `tailscale-device` por cada `id` que no está en `app_settings['tailscale.knownPeers']` (la primera vez solo aprende), y la guarda.
- Worker (pg-boss, diario 09:00, misma zona que `cleanup`): `certDaysLeft(host: 'caddy', servername: VIGIA_DOMAIN): Promise<number | null>` (`tls.connect`, `getPeerCertificate().valid_to`); `domainDaysLeft(domain): Promise<number | null>` (RDAP, evento `expiration`, 10 s); guarda en `app_settings['expiry']`; `expiry` si certificado < `certDays` o dominio < `domainDays`. `EXPIRY_CHECK_FAILED` sin romper.
- Worker (pg-boss, diario 09:10): `weeklyTrends(db, serverId, now): Trend[]` compara los últimos 7 días completos con los 7 anteriores, por app: memoria y CPU media (`app_metric_minutes`), errores (`error_events`), tiempo de respuesta medio (`check_results`). Aviso `trends` si sube ≥ `pct` **y** además: memoria +50 MB, CPU +2 puntos, errores ≥ 20, respuesta +100 ms; solo con ≥ 5 días de datos en cada semana. Asunto = `app:métrica`.
- Semáforo amarillo: `reboot-required`, `security-updates`, `cert-expiring`, `domain-expiring` (frases es/en).

- [ ] **Pruebas primero:** `host-facts.test.ts` (portero): `reads facts`, `missing file is null and logs once`, `invalid json is null`. `facts-alerts.test.ts`: `reboot pending raises updates`, `security updates for 2 days do not`, `first peers list is learned without alert`, `new peer raises tailscale-device`. `cert-expiry.test.ts` (servidor TLS de prueba con certificado propio): `reads days left`, `unreachable is null`. `domain-expiry.test.ts` (fetch falso): `reads expiration event`, `no answer is null`. `trends-rules.test.ts`: `memory up 35 percent and 80 MB raises`, `memory up 35 percent but 10 MB does not`, `less than 5 days of data does not`. Semáforo: `cert in 10 days is yellow`.
- [ ] `pnpm test`, `typecheck`, `lint`; `shellcheck infra/host/facts/*.sh`.
- [ ] Host: copiar `infra/host/facts/` al servidor y `install-facts.sh` con `sudo`; `systemctl start vigia-host-facts.service`; comprobar `stat -c '%U:%G %a' /run/vigia/host-facts.json` → `root:docker 640` y JSON válido con `tailscalePeers` (2 aparatos o más).
- [ ] ADR 0008. Commit `feat(alerts): host facts timer, expiry checks and weekly trends (block 5 step 7)`, push, CI verde.

### Bloque 5 · Paso 8 de 11 — Web: PWA, suscripción y ajustes (notificaciones y mantenimiento)

**Skill:** `superpowers:test-driven-development` + `vectorlab-ux-skills:forms`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos e interfaces:**
- `public/manifest.webmanifest` (`name` «Vigía», `start_url` «/», `scope` «/», `display` «standalone», colores de `DESIGN.md`, iconos 192 y 512 PNG); `apple-touch-icon` 180 px; `index.html` enlaza manifiesto, icono y `apple-mobile-web-app-capable`. Iconos generados **una vez** con Playwright desde el logotipo SVG del diseño y commiteados.
- `public/sw.js` (escrito a mano, sin dependencias): `push` → `showNotification(title, { body, tag, data: { url } })`; `notificationclick` → solo si `url` empieza por `/` y no por `//`, abre o enfoca esa ruta del mismo origen; si no, abre `/`. Sin caché de páginas (no es objetivo funcionar sin red).
- `pwa/register-sw.ts`, `pwa/use-push.ts` (`status: 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'`; `needs-install` = iPhone en Safari sin modo `standalone`), `pwa/subscribe.ts` (`Notification.requestPermission` solo tras pulsar un botón; `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` y `POST /api/push/subscriptions` con `label` «iPhone» / navegador e idioma actual).
- `settings/` según `settings/notifications.js` y `settings/maintenance.js`: interruptor «Avisos al móvil» (se guarda al momento), «Dónde llegan» (lista de suscripciones con fecha y último envío; botón «Activar en este móvil» si este no está), «Enviar notificación de prueba» (estado «Enviada…» del boceto), vigilante externo («Última señal hace X» / «Sin configurar» / error en texto humano); mantenimiento con selector de app, control segmentado de duración, «Si empieza ahora, se acaba solo a las HH:MM», vista activa con «Terminar ahora» y «Alargar 30 min», y la frase añadida «Los avisos de seguridad sí llegan». Guía `needs-install`: «Para recibir avisos, añade Vigía a la pantalla de inicio: Compartir → Añadir a pantalla de inicio, y ábrela desde allí».
- Ruta `/settings` activa en el menú (secciones Notificaciones y Mantenimiento).

- [ ] **Pruebas primero:** `use-push.test.ts`: `iphone safari tab needs install`, `standalone with permission granted and subscription is on`, `denied permission shows how to allow it`. `subscribe.test.ts`: `asks permission only after click`, `sends label and language`. `sw.test.ts` (eventos falsos): `push shows title and body`, `notification click opens relative url`, `notification click ignores absolute urls` (RF 5). Ajustes: `test button disabled without phones`, `switch saves at once`, `maintenance shows end time before starting`, `running maintenance offers end and extend`, `security sentence is visible`. Playwright: ajustes a 375 px, claro y oscuro; `/manifest.webmanifest` y `/sw.js` responden con tipo correcto.
- [ ] `pnpm test`, `pnpm --filter @vigia/web build` + `pnpm e2e`, `typecheck`, `lint`.
- [ ] Commit `feat(web): pwa, push subscription and settings for notifications and maintenance (block 5 step 8)`, push, CI verde.

### Bloque 5 · Paso 9 de 11 — Web: alertas y reglas; auditoría de pantallas

**Skill:** `superpowers:test-driven-development` + `vectorlab-ux-skills:forms`, al final `vectorlab-ux-skills:ux-audit`. **Modelo:** Opus orquesta, `programador` escribe.

**Archivos e interfaces:** `apps/web/src/alerts/` según `alerts.html` y `alerts/rule-sections.js`: secciones Luz y batería, Apps, Servidor, **Sistema** (nueva: Caducidades y actualizaciones, Tendencias) y Seguridad (con las tres reglas nuevas); cada regla = interruptor que se guarda al momento + números que se guardan con «Guardar cambios» de su sección (botón desactivado hasta que cambie un número); regla apagada oculta sus números; validación al salir del campo con el límite en texto («Entre 1 y 100»); error de la API → mensaje junto al campo. Ruta `/alerts` activa en el menú. Frase del semáforo de mantenimiento en Inicio.

- [ ] **Pruebas primero:** `switch saves at once and keeps numbers`, `off rule hides its numbers`, `save is disabled until a number changes`, `out of range shows the limit on blur`, `api error is shown next to the field`, `system section lists expiry and trends`, `home shows maintenance until time`. Playwright: alertas a 375 px, claro y oscuro, sin scroll lateral.
- [ ] `pnpm test`, build + `pnpm e2e`, `typecheck`, `lint`.
- [ ] `vectorlab-ux-skills:ux-audit` sobre alertas, ajustes, guía de instalación y frase de mantenimiento; arreglar lo que salga.
- [ ] Commit `feat(web): alert rules page and block 5 ux audit (block 5 step 9)`, push, CI verde.

### Bloque 5 · Paso 10 de 11 — Despliegue y pruebas con el iPhone

**Skill:** `superpowers:verification-before-completion`. **Modelo:** Opus (sin `programador`).

- [ ] Mirar `reboot-required` (si está pendiente, se para y se pregunta a Arin). Copiar `infra/compose/*`, `gen-vapid.sh` en el servidor (comprobar que `.env` tiene las tres claves sin mostrarlas), desplegar con `deploy.sh <versión>`; todo sano; `ss -tlnH` sin puertos nuevos.
- [ ] **Arin, en el iPhone (iOS 16.4 o más, Tailscale activo):** abre `https://server.mimbri.com`, Compartir → Añadir a pantalla de inicio, abre Vigía desde el icono, entra, Ajustes → «Activar en este móvil» → Permitir.
- [ ] **Arin:** pulsa «Enviar notificación de prueba» → llega en < 15 s con el móvil bloqueado.
- [ ] Claude lanza `provoke-error.sh` → llega «Problema nuevo…» y al tocarlo abre el detalle del problema.
- [ ] **Arin:** desenchufa el portátil-servidor → llega «Corte de luz» en < 30 s; lo vuelve a enchufar y desenchufar → **no** llega otro dentro de los 30 min (criterio del mapa). Volver a enchufar.
- [ ] **Arin:** empieza un mantenimiento de «todo el servidor» 30 min; Claude lanza `provoke-error.sh` → no llega aviso y el semáforo dice «En mantenimiento hasta las…»; Arin pulsa «Terminar ahora» → el siguiente error provocado sí avisa (criterio del mapa). Una entrada SSH durante el mantenimiento sí avisa.
- [ ] Memoria en reposo (3 tomas): worker < 128 MB, stack < 500 MB; CPU media < 10 % (5 min). Checklist del servidor: filas X1 `host-facts.json root:docker 640`, X2 timer activo, X3 la API no tiene `VAPID_PRIVATE_KEY` (`docker compose exec api printenv` sin ella). Apuntar en `docs/seguridad/blindaje.md`.
- [ ] Commit `docs: block 5 phone tests (block 5 step 10)`, push.

### Bloque 5 · Paso 11 de 11 — Vigilante externo por email y cierre del bloque

**Skill:** `superpowers:verification-before-completion`. **Modelo:** Opus (sin `programador`).

- [ ] **Arin (Claude le guía paso a paso):** en Cloudflare, Email Routing de `mimbri.com` → dirección `alertas@mimbri.com` que reenvía a su correo; Claude enseña antes los registros MX y TXT que se añadirán (hoy no hay ninguno) y Arin aprueba. Prueba: un correo a `alertas@mimbri.com` llega.
- [ ] **Arin:** crea la cuenta de Healthchecks.io con verificación en dos pasos; un check «vigia» con periodo 1 min y gracia 2 min; integración email a `alertas@mimbri.com` (confirma el correo de verificación). Copia la URL de ping **solo** en el servidor: Claude le da la orden para añadir `VIGIA_HEARTBEAT_URL=…` a `~/vigia-compose/.env` sin que pase por el chat; se reinicia el worker.
- [ ] El panel dice «Última señal hace X s» en Ajustes.
- [ ] **Arin:** apaga el servidor (`sudo poweroff` que Claude le da, o botón) → el email llega a los ~3 min (criterio del mapa); lo enciende → Healthchecks vuelve a «up» y el panel vuelve a dar señal; checklist sin FAIL nuevos.
- [ ] `ux-audit` de repaso; «Terminado cuando» del mapa repasado uno a uno con su prueba.
- [ ] Commit `docs: close block 5 (block 5 step 11)`; «CONTINUAR AQUÍ» con el Paso 1 del Bloque 6.

**Terminado cuando** (mapa): llega la notificación de prueba al iPhone y la de un error provocado; desenchufar el portátil avisa y la misma alerta no se repite dentro de su silencio; con el servidor apagado llega el email a los ~3 min; en mantenimiento no llegan avisos y el semáforo lo dice, y al acabar vuelven; `ux-audit` hecho.

## Riesgos de este bloque

1. **iOS no entrega el push** (PWA no abierta desde el icono, permisos, modo concentración). → Guía `needs-install`, botón de prueba con resultado visible (`lastOkAt` / `lastError`) y prueba real en el Paso 10 antes de cerrar nada.
2. **Ruido que hace que Arin ignore los avisos** (entradas SSH de Claude en cada `ssh`, reinicios). → Silencios por regla, `tag` que sustituye en el móvil, cada regla se puede apagar. Las entradas SSH de Claude son reales y se avisan; si molestan, Arin apaga «Entrada por SSH» (decisión suya, no del plan).
3. **El latido miente** (worker vivo pero portero o API muertos). → El latido solo sale si hay métricas de hace ≤ 3 min: la cadena entera tiene que estar viva.
4. **Clave privada VAPID filtrada.** → Solo en `.env` del servidor y en el worker; la API no la tiene (fila X3 del checklist); gitleaks sigue en CI.
5. **El worker se queda corto de memoria** con `web-push` y los trabajos nuevos. → Medición en el Paso 10; si pasa de 100 MB en reposo, se apunta y se decide con Arin antes de subir el límite.
