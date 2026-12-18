# V2 · Bloque 3 — Errores de verdad: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 10» es **una ventana**. Al terminar: comprobación, commit local por ruta, `BITACORA.md`, `docs/aprendizaje/APRENDIZAJE.md` (3 preguntas), «CONTINUAR AQUÍ» con el prompt siguiente y cierre corto. Nunca dos pasos en la misma ventana.
>
> **Quién ejecuta:** Sonnet, esfuerzo alto, todos los pasos (decisión de Arin; manda sobre los modelos del mapa). El plan ya trae las decisiones: si algo no coincide con lo que dice, o una orden falla dos veces, **parar y avisar**; no improvisar.

**Goal:** el número de problemas dice la verdad. El ruido no nace, y lo callado se sigue contando a la vista.

**Architecture:** la API clasifica cada error nuevo al llegar (`recordEvents`): viene de una app de prueba (ficha `test`), cae en una ventana de arranque (5 minutos antes y después de encender el servidor o de arrancar Vigía) o lo tapa una regla de ruido aprobada. Esos errores son **callados**: se guardan y se agrupan como siempre, pero nunca hacen más ruidoso un problema. Un problema que nace callado lleva sus marcas (`is_test`, `startup_only`, `muted_by`) y no cuenta en el número, ni en la luz, ni avisa. Un solo error **ruidoso** (app real, fuera de la ventana, sin regla, o de la lista de lo que nunca se calla) lo vuelve real. Esa lista vive en `@vigia/shared` y se mira antes que la ventana y que las reglas. Las reglas de ruido (`noise_rules`) las propone Claude con una orden dentro del contenedor de la API y Arin las aprueba en Ajustes, varias con un solo código. Avisos de entrada: aparato nuevo (galleta en el panel, dirección ya vista en SSH) y fallos una vez al día. Webs lentas en el worker.

**Tech Stack:** TypeScript, Zod 4, Drizzle (PGlite en pruebas), Fastify, React 19, Vitest, Playwright, pg-boss, systemd y journald en el servidor.

**Spec:** [2026-12-16-vigia-v2-design.md](../specs/2026-12-16-vigia-v2-design.md), §1 (objetivos 1 y 5, «llegar a 0 escondiendo fallos reales» es fracaso), §5 (errores de verdad), §8 (avisos de entrada, móviles viejos), §10 (reglas de ruido), §14. Mapa: [2026-12-16-vigia-v2-mapa.md](2026-12-16-vigia-v2-mapa.md), «Bloque 3» y «Reglas para todos los pasos».

## Decisiones del Paso 1 (lo que el mapa dejaba abierto)

1. **Cómo se sabe que acaba de arrancar o instalarse.** La API conoce dos momentos al arrancar: el encendido del servidor (`ahora − os.uptime()`; dentro del contenedor es el del servidor: medido el 2026-12-17, 450252,26 s fuera y 450252,58 s dentro) y el arranque de Vigía (el de la propia API; instalar y actualizar siempre la recrean). La ventana va de **5 minutos antes a 5 minutos después** de cada uno, porque parar también hace ruido: el 2026-12-17 el portero falló al informar desde 25 s antes hasta 11 s después de que arrancara la API nueva, y la base escribe «shutting down» antes de apagar. Se mira la hora del error (`at`), no la de llegada. Lo de la lista de la decisión 2 nunca se retiene.
2. **Lo que nunca se calla** (ni ventana de arranque ni regla de ruido), en `packages/shared/src/noise/never-mute.ts`:
   - Tipos de error: `oom-kill` (falta de memoria), `disk-error` (disco), `service-failed` (un servicio del sistema caído), `ssh-failed` y `ssh-login` (accesos).
   - Unidades del registro del sistema: `sshd`, `sshd-session`, `sudo`, `su`, `login` (accesos) y `smartd` (disco).
   - Apps cuyo nombre empieza por `vigia-backup` (copias).
   - Textos: `vigia-backup` (copias), `out of memory` (memoria) y `temperature`, `thermal` o `throttl` (temperatura), sin distinguir mayúsculas en los dos últimos.
   - Lo que no es un error del registro ya no lo puede tocar una regla por cómo está hecho: app caída, web caída, disco, memoria y temperatura del servidor, el resultado de las copias y las entradas al panel. Las pruebas del Paso 4 lo dejan fijado.
3. **Aparato nuevo.** Panel: al entrar se guarda una galleta propia (`vigia_device`, aleatoria, 400 días) y su huella en la tabla nueva `panel_devices`; sin galleta o con una desconocida, es nuevo. SSH: un par usuario y dirección que no sale antes en la línea de tiempo (que guarda 365 días). Tras actualizar, SSH no avisa de nada viejo (hay 608 entradas guardadas); en el panel, la primera entrada de cada navegador avisa **una vez** (Safari y la app instalada cuentan aparte).
4. **Columnas nuevas en `problems`:** `is_test`, `startup_only` y `muted_by`. El estado `open/resolved/ignored` no cambia. Cada problema cae en un solo grupo, en este orden: de prueba, callado, del arranque, real. Al volver a `v2.0.0-beta.2`, lo callado se ve abierto otra vez (lo dice el mapa).
5. **Los errores callados nunca reabren ni avisan; uno ruidoso vuelve real el problema**, y lo real se queda real. Así, lo resuelto en la limpieza no reabre al siguiente arranque.
6. **Forma de una regla de ruido:** origen (`container` o `journal`), sujeto exacto y obligatorio (nombre del contenedor o unidad del registro), patrón y motivo. El patrón no es una expresión regular: es texto literal donde `*` vale por cualquier trozo, se compara con la línea entera del título y distingue mayúsculas. Se comprueba en tiempo lineal, así que un patrón malicioso no bloquea nada. Aprobar pide el código (varias reglas con uno). Rechazar y quitar no lo piden: solo hacen Vigía más ruidosa, nunca más callada.
7. **Orden de consola** `apps/api/src/cli/problems-cli.ts` con `propose-rules` (deja reglas por aprobar) y `close-problems` (resuelve o marca de prueba, con motivo y en la auditoría). La usa Claude con `docker exec` en los Pasos 8 y 9, hasta que exista la llave del Bloque 6.
8. **La luz cuenta todos los problemas reales abiertos**, no solo los de 24 horas, para que Inicio, la luz y la lista digan lo mismo.
9. **SSH fallido sigue siendo un problema** (accesos), pero el aviso «problema nuevo» no suena por él: suena la regla `ssh-failed` (5 fallos en 10 minutos). El silencio de serie de `login-failed` y `ssh-failed` pasa de 30 minutos a 1440 (una vez al día como mucho). Lo que Arin apagó (`panel-login`, `ssh-login`, `ssh-failed`) sigue apagado: son filas guardadas y no se tocan. «Aparato nuevo» es la regla nueva `new-device`, encendida de serie.
10. **Web lenta:** regla nueva `web-slow` con `limitS: 3`, `limit: 5` y `silenceMin: 60`. Solo cuentan los resultados `up`; una web caída corta la racha y avisa como caída.
11. **Las consultas a mano no crean problemas:** `vsql` pasa `PGOPTIONS='-c log_min_messages=panic -c log_min_error_statement=panic'` (el usuario `vigia` es superusuario; comprobado: `show log_min_messages` da `panic` solo en esa sesión). 17 de los problemas abiertos vienen de consultas mal escritas.
12. **Líneas del mapa confirmadas el 2026-12-17:** `apps/worker/src/main.ts:59` es `caddyHost: 'caddy'` y Caddy usa `network_mode: host`; la ventana de 24 horas de la luz está en `apps/api/src/status/traffic-light-service.ts:29-45`; `apps/web/src/settings/devices-list.tsx` no tiene botón de quitar y la ruta `DELETE /api/push/subscriptions/:id` ya existe; las carpetas `grouping/`, `alerts/producers/`, `auth/`, `ai/jobs/`, `checks/`, `expiry/` y `heartbeat/` existen. Migraciones: `0000` a `0009`; la última de `v1.0.0` es `0008`.
13. **Servidor (solo lectura):** 78 problemas abiertos (el diseño decía 76), en 12 grupos. La lista es privada: `~/privado/home_lab/vigia-v2/problemas-bloque3-2026-12-17.md`. No hay comprobaciones de webs en el servidor. Hay 4 móviles para avisos, tres de ellos viejos.
14. **Migraciones del bloque:** `0010_problem_flags` (Paso 3), `0011_noise_rules` (Paso 4), `0012_panel_devices` (Paso 6).

## Global Constraints

- Rama local `v2/bloque-3-errores`. Un commit local por paso, sin subir. Un solo commit en `main` al cerrar (Paso 10).
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con el sí de Arin.
- El repositorio es público: ni IP, ni correos, ni nombres de equipos, ni el dominio privado del panel. Secretos nunca en el chat ni en el repositorio. La lista de problemas y los JSON de reglas viven en `~/privado/home_lab/vigia-v2/`.
- No se tocan `docs/BITACORA-servidor-antigua.md` ni `docs/GUIA-APPS.md`.
- Base de datos: solo se **añade** (columnas con valor de serie, tablas nuevas, una clave ajena). Nada se borra ni se renombra. Vuelta atrás: `sudo vigia update v2.0.0-beta.2`.
- La lista de lo que nunca se calla es exactamente la de la decisión 2. Ampliarla es un cambio de código con prueba; acortarla, no se hace.
- Ventana de arranque: `STARTUP_BEFORE_MS = 5 * 60_000`, `STARTUP_AFTER_MS = 5 * 60_000`.
- Sin contenedores nuevos. Vigía entera por debajo de 500 MB.
- Todo texto visible en español e inglés (`apps/web/src/i18n/locales/`). Código, commits y ADR en inglés.
- Archivos de 200 líneas como mucho. `free -h` antes de las pruebas (parar por debajo de 4 GB disponibles); pruebas por paquete con `--maxWorkers=2`; un solo agente a la vez.
- Lint: `NODE_OPTIONS=--max-old-space-size=4096 pnpm lint`.
- En el servidor, antes de cambiar un archivo del sistema: copia en `/root/vigia-b3/` y la orden para deshacerlo en la bitácora. Nunca se toca la red (netplan) ni se reinicia el servidor sin el sí de Arin.
- Arin no toca la terminal. Se le pide una cosa cada vez, en una frase.

## Review Focus

1. **La API se reinicia sola (un fallo suyo):** su último error cae en la ventana de arranque y no cuenta salvo que se repita. Lo de la lista de la decisión 2 sí cuenta. → Paso 3, tarea 3.3 (`a held error 4 minutes before the start stays held`, `an oom-kill inside the window counts`).
2. **Una regla que casa con todo (`*`) para una pieza o una app:** no tapa nada de la decisión 2 y la luz y los avisos de app o web caída siguen igual. → Paso 4, tarea 4.4.
3. **El mismo texto de error en una app de prueba y en una real:** el problema es real. → Paso 3, tarea 3.3 (`a test and a real app with the same error count as real`).
4. **Un error que pasó dentro de la ventana llega tarde** (el portero lo guardó mientras la API estaba caída): se compara su hora, no la de llegada. → Paso 3, tarea 3.3 (`an event from inside the window that arrives later is held`).
5. **Volver a `v2.0.0-beta.2` con problemas callados y regresar:** arranca, no pierde nada y las marcas siguen. → Paso 3, tarea 3.2 (prueba desde `v1.0.0`); Paso 9, tarea 9.3.

Además: un patrón con comillas, solo `*` o de 201 caracteres (Paso 4, tarea 4.1) y un patrón malicioso contra 4096 caracteres (Paso 4, tarea 4.1).

## Preparación de cada ventana

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"
VIGIA_SSH=…    # usuario@dirección: está en la nota final de «CONTINUAR AQUÍ»
VIGIA_SUDO=…   # archivo de la clave sudo: está en la misma nota
srv() { ssh -o BatchMode=yes "$VIGIA_SSH" "sudo -S -p '' bash -c $(printf %q "$1")" < "$VIGIA_SUDO"; }
vsql() { srv "docker exec -e PGOPTIONS='-c log_min_messages=panic -c log_min_error_statement=panic' vigia-db-1 psql -U vigia -d vigia -tAc $(printf %q "$1")"; }
git switch v2/bloque-3-errores && git status --short   # solo los dos ajenos
```

Las funciones no duran entre llamadas: se definen en cada una. Antes de cada `vsql`, mirar las columnas en `packages/db/src/schema/`. `vsql` siempre con `PGOPTIONS` (decisión 11).

## Plantilla del prompt de cada paso

```
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V2 · Bloque 3 · Paso N de 10: <nombre>.

Plan: docs/superpowers/plans/2026-12-17-v2-bloque-3-errores.md. Lee «Decisiones del Paso 1», «Global Constraints», «Review Focus», «Preparación de cada ventana» y el «Paso N de 10» entero. Nada más del plan.
Skill: <la del paso>. Rama v2/bloque-3-errores.
Sigue el paso al pie de la letra. Si algo no coincide con el plan o una orden falla dos veces, para y avísame en una frase.

<apartado «SERVIDOR Y SEGURIDAD» copiado de «CONTINUAR AQUÍ»>

CIERRE
Commit local del paso, entrada en BITACORA.md, sección en APRENDIZAJE.md con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso N+1 (esta misma plantilla) y el mismo prompt en el chat. Háblame en español, muy corto y sin jerga. No hagas el paso siguiente. Cierra con: «abre un chat nuevo en esta carpeta y escribe /estado».
```

**Cómo deshacer un paso de código:** `git reset --hard <commit del paso anterior>` en la rama. **Cómo deshacer un cambio del servidor:** copiar de vuelta el archivo guardado en `/root/vigia-b3/` y `systemctl daemon-reload` (la orden exacta queda en la bitácora del paso que lo cambió).

**Regla de parada (todos los pasos):** parar y avisar a Arin en una frase si una prueba que debía salir verde sigue roja tras dos intentos, si un archivo pasa de 200 líneas y no hay un corte con sentido, si una migración generada trae `DROP` o `ALTER` de algo que no es de este bloque, si el servidor no vuelve en 3 minutos tras un cambio, o si aparece un acceso que no viene de este ordenador.

---

## Paso 1 de 10 — Plan detallado

Hecho en esta ventana: rama creada, líneas confirmadas, decisiones arriba, lista privada de los 78 y este plan. Arin dice sí al plan.

---

## Paso 2 de 10 — Los cinco fallos que parecen reales

Skill: `superpowers:systematic-debugging` (y `superpowers:test-driven-development` para cada arreglo de código) · Depende de: Paso 1.

Para cada fallo: **primero la causa con pruebas** (órdenes y su salida, sin datos privados en la bitácora), después el arreglo o el motivo escrito. Ningún arreglo sin causa reproducida. Cada cambio de código lleva su prueba primero. Cada cambio del servidor, su copia en `/root/vigia-b3/` y su orden para deshacer.

### Task 2.1: Caducidad del certificado (`EXPIRY_CHECK_FAILED reading certificate`, a diario a las 09:00 UTC)

**Files:** Modify `apps/worker/src/main.ts` (línea 59) y, si hace falta, `infra/compose/docker-compose.yml` y `infra/compose/test-compose.sh`. Test `apps/worker/src/expiry/expiry-job.test.ts`.

- [ ] Reproducir: `srv 'docker exec vigia-worker-1 node -e "require(\"dns\").lookup(\"caddy\",(e,a)=>console.log(e?e.code:a))"'` → `ENOTFOUND` (el nombre `caddy` no existe en la red del worker porque Caddy usa la red del servidor).
- [ ] Probar desde el worker, sin escribir nada, las dos salidas posibles (el dominio está en la variable `VIGIA_DOMAIN` del contenedor; no copiarlo a ningún archivo del repositorio):
  - A: `tls.connect({ host: process.env.VIGIA_DOMAIN, port: 443, servername: process.env.VIGIA_DOMAIN, rejectUnauthorized: false })` e imprimir `getPeerCertificate().valid_to`.
  - B: lo mismo con `host: '172.30.0.1'` (la puerta de la red de Vigía) y el mismo `servername`.
- [ ] Decidir: si A funciona, `caddyHost: domain` en `main.ts:59` (sin variable nueva). Si solo B funciona, `extra_hosts: ["caddy:host-gateway"]` en el servicio `worker` del compose y una regla de `test-compose.sh` que lo compruebe; `main.ts` no cambia. Si ninguna, parar.
- [ ] Prueba primero (`expiry-job.test.ts`): `the certificate is read from the host the worker can reach` (con A: el `readCertExpiry` falso recibe `host === domain`). Roja, cambio, verde: `pnpm --filter @vigia/worker test --maxWorkers=2 src/expiry`.

### Task 2.2: Latido hacia el vigilante externo (`HEARTBEAT_FAILED (TypeError)`, 13 veces del 12 al 16 de diciembre)

**Files:** Modify `apps/worker/src/heartbeat/heartbeat.ts`. Test `heartbeat.test.ts`.

- [ ] Pruebas de la causa: horas de los 13 fallos (`vsql "select at from error_events e join problems p on p.id=e.problem_id where p.title like 'worker: HEARTBEAT_FAILED%' order by at"`) frente al registro del servidor en esos minutos (`journalctl --since … --until … -u systemd-resolved -u systemd-networkd -u tailscaled -o short-iso`) y frente a las actualizaciones de esos días (bitácora).
- [ ] Arreglo de código, siempre: el mensaje dice la causa de red. `fetch` lanza `TypeError` con `cause.code` (`ENOTFOUND`, `ECONNRESET`, `UND_ERR_CONNECT_TIMEOUT`…); el registro pasa a `worker: HEARTBEAT_FAILED (TypeError: ENOTFOUND)`. Sin `cause.code`, como hoy.
- [ ] Prueba primero: `a network failure names its cause` (un `fetch` falso que lanza `new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } })` → el texto registrado contiene `ENOTFOUND`). Roja, cambio, verde.
- [ ] Si los fallos coinciden con cortes de red del servidor, el motivo se escribe junto a la tarea 2.4. No se añaden reintentos: el vigilante externo ya avisa si faltan latidos.

### Task 2.3: Proceso cerrado por falta de memoria (2026-12-16 06:49 UTC)

**Files:** ninguno del producto, salvo que la causa sea de Vigía.

- [ ] Pruebas: `srv 'journalctl --since "2026-12-16 06:40" --until "2026-12-16 06:55" -o short-iso --no-pager'` (el informe del núcleo dice qué proceso murió y cuánto usaba), `srv 'ls -l /var/log/unattended-upgrades/; zgrep -h "2026-12-16 06:4" /var/log/unattended-upgrades/*.log*'`, `srv 'systemctl list-timers --all --no-pager | grep -i apt'` y la memoria de Vigía esa hora (`vsql "select minute, mem_used_avg from host_metric_minutes where minute between '2026-12-16 06:30' and '2026-12-16 07:00' order by 1"`).
- [ ] Decidir con lo visto: si fue la actualización automática, el cambio más pequeño y reversible (un ajuste de systemd para esa unidad, con su copia en `/root/vigia-b3/`) o, si fue una vez por una actualización grande, el motivo escrito. Si fue un contenedor de Vigía, parar y avisar (sería un fallo de Vigía de este bloque). No se añade memoria de intercambio ni se tocan parámetros del núcleo.

### Task 2.4: Espera de red agotada (`systemd-networkd-wait-online`, 16 veces)

**Files:** ninguno del producto.

- [ ] Pruebas: horas de las 16 veces frente a `systemctl list-timers` (`apt-daily`, `apt-daily-upgrade`, `motd-news`); `srv 'networkctl list --no-pager'` (qué enlaces espera y cuál no llega); `srv 'systemctl cat systemd-networkd-wait-online.service'`; quién la llama (`srv 'grep -rln wait-online /lib/systemd/system /usr/lib/apt 2>/dev/null'`). Los archivos de netplan tienen la clave de la WiFi: **nunca** se imprimen enteros (`grep -v -i password`).
- [ ] Hipótesis a confirmar: espera a todos los enlaces y uno (el cable sin conectar u otro) nunca llega.
- [ ] Arreglo permitido: un ajuste (drop-in) de `systemd-networkd-wait-online.service` con `--any`, guardado antes en `/root/vigia-b3/`, y `systemctl daemon-reload`. **No se toca netplan.** Comprobar: `srv 'time systemctl restart systemd-networkd-wait-online.service'` acaba en menos de 5 s; `srv 'systemctl start apt-daily.service'` y después `journalctl -u systemd-networkd-wait-online --since "-5 min"` sin `Timeout`. Si quien la llama no pasa por el servicio, apuntar el motivo y no tocar más.
- [ ] El grupo «networkctl» (interfaces `veth` que no existen y LLDP) no se toca aquí: lo decide el Paso 8.

### Task 2.5: Accesos fallidos con un usuario inventado

**Files:** ninguno.

- [ ] Pruebas: la bitácora del 2026-12-12 (Bloque 4) dice que se hizo `ssh nadie@…` a propósito. Comprobar que **todas** las veces vienen de este ordenador (la dirección va dentro del mensaje): `MYIP=$(tailscale ip -4)` y `vsql "select count(*) from error_events where kind = 'ssh-failed' and position('from $MYIP ' in message) = 0"` → `0`. La dirección no se escribe en la bitácora. Buscar quién lo hizo después del 12: `grep -rn "nadie@" ~/.bash_history ~/blindaje 2>/dev/null` y la bitácora.
- [ ] Si todas son de este ordenador y de pruebas: motivo escrito, sin cambios. **Si alguna viene de otra dirección: parar y avisar a Arin.**

### Task 2.6: Cierre del paso

- [ ] Suite del worker: `pnpm --filter @vigia/worker test --maxWorkers=2`; tipos y lint limpios.
- [ ] Bitácora con una línea por fallo: causa, prueba, arreglo o motivo, y la orden para deshacer cada cambio del servidor. Lo que solo se comprueba con la versión nueva (la caducidad del certificado leída bien) queda para el Paso 9.
- [ ] `git commit -m "fix: certificate expiry host and named heartbeat failures (block 3 step 2)"` (ajustar el texto a lo que cambió de verdad).

---

## Paso 3 de 10 — Arranque y apps de prueba

Skill: `superpowers:test-driven-development` · Depende de: Paso 1 (no necesita el Paso 2).

### Task 3.1: Contratos en shared

**Files:** Create `packages/shared/src/noise/never-mute.ts`, `never-mute.test.ts`, `packages/shared/src/noise/headline.ts`, `headline.test.ts`. Modify `packages/shared/src/problems.ts`, `problems.test.ts`, `index.ts`, `apps/api/src/problems/grouping/fingerprint.ts` (importa `headline` de shared y deja de definirla).

**Interfaces (Produces):**

```ts
// problems.ts
export const PROBLEM_SCOPES = ['real', 'test', 'startup', 'muted'] as const;
export const ProblemScope = z.enum(PROBLEM_SCOPES);
export type ProblemScope = z.infer<typeof ProblemScope>;
// ProblemSummary gana: scope: ProblemScope.default('real')
// ProblemDetail gana: mutedReason: z.string().nullable().default(null)   (se llena en el Paso 4)
// ProblemListQuery gana: scope: ProblemScope.default('real')
/** One scope per problem, in this order: test, muted, startup, real. */
export function scopeOf(flags: { isTest: boolean; mutedBy: string | null; startupOnly: boolean }): ProblemScope;

// noise/headline.ts (movida tal cual desde fingerprint.ts)
/** The line that names the error: the first one, or the last one of a Python traceback. */
export function headline(message: string): string;

// noise/never-mute.ts
export interface MatchableEvent {
  source: EventSource; kind: EventKind; app: string | null; unit: string | null; message: string;
}
export const NEVER_MUTE_KINDS = ['oom-kill', 'disk-error', 'service-failed', 'ssh-failed', 'ssh-login'] as const satisfies readonly EventKind[];
export const NEVER_MUTE_UNITS = ['sshd', 'sshd-session', 'sudo', 'su', 'login', 'smartd'] as const;
export const NEVER_MUTE_APP = /^vigia-backup(?:-|$)/;
export const NEVER_MUTE_TEXT: readonly RegExp[] = [/vigia-backup/, /out of memory/i, /temperature|thermal|throttl/i];
/** False for what no startup window and no noise rule may ever hide (design §5). */
export function canBeMuted(event: MatchableEvent): boolean;
```

`canBeMuted`: falso si `kind` está en la lista, si es `journal` y `unit` está en la lista de unidades, si `app` casa con `NEVER_MUTE_APP` o si el mensaje casa con algún texto. Si no, verdadero.

- [ ] **Pruebas** (`never-mute.test.ts`), una por fila con `it.each`: cada tipo de la lista → `false`; `journal` + `sshd`, `sudo`, `smartd` → `false`; app `vigia-backup-run-d71d` y `vigia-backup-1` → `false`; app `vigia-backupx` → `true`; `Failed to start vigia-backup.service` → `false`; `JavaScript heap out of memory` → `false`; `CPU0: Core temperature above threshold` → `false`; `app-error` de `shop` con `boom` → `true`; `system-error` de `networkctl` con `Interface "veth1" not found.` → `true`.
- [ ] **Pruebas** (`headline.test.ts`): la de hoy del traceback (`apps/api/src/problems/grouping/normalize.test.ts:67`) se mueve aquí, más una de primera línea. `normalize.test.ts` importa `headline` de `@vigia/shared`. `fingerprint` sigue dando las mismas huellas (las pruebas de `record-events` no cambian).
- [ ] **Pruebas** (`problems.test.ts`): `scopeOf` en las 8 combinaciones (prueba gana a todo, callado gana a arranque); un `ProblemSummary` sin `scope` se acepta y da `real`; `ProblemListQuery.parse({})` da `scope: 'real'`; `scope: 'x'` falla.
- [ ] `pnpm exec vitest run packages/shared --maxWorkers=2` → rojo; código → verde; `pnpm typecheck`.

### Task 3.2: Las columnas, la migración y la prueba desde v1.0.0

**Files:** Create `packages/db/src/problems/problem-scope.ts`, `problem-scope.test.ts`, `packages/db/drizzle/0010_problem_flags.sql` (generado) y su `meta/`. Modify `packages/db/src/schema/problems.ts`, `schema/problems.test.ts`, `packages/db/src/index.ts`, `packages/db/src/upgrade-from-v1.test.ts`.

**Interfaces (Produces):**

```ts
// schema/problems.ts, dentro de `problems`
isTest: boolean('is_test').notNull().default(false),
startupOnly: boolean('startup_only').notNull().default(false),
/** The noise rule that mutes this problem; the foreign key comes in 0011. */
mutedBy: uuid('muted_by'),

// problems/problem-scope.ts
/** SQL condition for one scope, with the same order as scopeOf. */
export function problemScopeWhere(scope: ProblemScope): SQL;
```

`real`: `is_test = false and muted_by is null and startup_only = false`. `test`: `is_test = true`. `muted`: `is_test = false and muted_by is not null`. `startup`: `is_test = false and muted_by is null and startup_only = true`.

- [ ] `pnpm --filter @vigia/db db:generate --name problem_flags` → `0010_problem_flags.sql` con solo tres `ALTER TABLE "problems" ADD COLUMN`. Cualquier otra cosa: parar.
- [ ] **Pruebas** (`problem-scope.test.ts`, con PGlite como `setup.test.ts`): ocho problemas con todas las combinaciones de marcas; cada `problemScopeWhere` devuelve exactamente los que `scopeOf` pone en ese grupo, y los cuatro grupos juntos suman ocho.
- [ ] **Prueba** (`upgrade-from-v1.test.ts`): ahora `problems` tiene columnas nuevas, así que la foto compara **solo las columnas que había antes**. Antes de migrar, leer de `information_schema.columns` las columnas de cada tabla; la foto de cada fila es `(SELECT jsonb_object_agg(k, v) FROM jsonb_each(to_jsonb(t)) AS e(k, v) WHERE k = ANY($1::text[]))::text`. Esperado: las mismas fotos; el problema de `v1` con `is_test = false`, `startup_only = false`, `muted_by = null`; `drizzle.__drizzle_migrations` con 11 filas.
- [ ] `pnpm exec vitest run packages/db --maxWorkers=2` → verde (las nuevas, rojas antes del código).

### Task 3.3: Clasificar al llegar

**Files:** Create `apps/api/src/problems/grouping/startup-windows.ts`, `startup-windows.test.ts`, `event-context.ts`, `event-context.test.ts`, `quiet-flags.ts`, `quiet-flags.test.ts`, `record-events-quiet.test.ts`. Modify `group-events.ts` (`TimedEvent` gana `quiet`), `record-events.ts`, `apply-groups.ts`, `apps/api/src/ingest/events-route.ts`, `apps/api/src/ingest/routes.ts`, `apps/api/src/server.ts`, `apps/api/test/app.ts`.

**Interfaces (Produces):**

```ts
// startup-windows.ts
export const STARTUP_BEFORE_MS = 5 * 60_000;
export const STARTUP_AFTER_MS = 5 * 60_000;
export interface StartupAnchors { bootAt: Date; vigiaStartAt: Date }
/** Anchors far in the past: no window. Test default. */
export const NO_STARTUP: StartupAnchors;
/** Boot = now - host uptime (os.uptime() inside a container is the host's); Vigía start = now. */
export function startupAnchorsNow(nowMs: number, uptimeS: number): StartupAnchors;
/** True from 5 min before to 5 min after either anchor, both ends included. */
export function inStartupWindow(anchors: StartupAnchors, at: Date): boolean;

// event-context.ts
export interface EventContext {
  /** A container whose card says `test`. Journal events (app null) are never test. */
  isTestApp: (app: string | null) => boolean;
  inStartup: (at: Date) => boolean;
  /** The active noise rule that mutes this event, or null. Always null until step 4. */
  muteRuleFor: (event: RawEvent) => string | null;
}
/** v1 behaviour: every event is loud. Default of recordEvents, so old callers keep working. */
export const LOUD_CONTEXT: EventContext;
export interface EventContextDeps { db: Db; serverId: string; latest: LatestStore; anchors: StartupAnchors }
/** Test apps from the latest snapshot plus app_cards (for containers already gone). On a DB error it logs and counts every app as real. */
export function loadEventContext(deps: EventContextDeps, log: AlertLog): Promise<EventContext>;

// quiet-flags.ts
export interface EventQuiet { test: boolean; startup: boolean; muteRuleId: string | null }
export function classifyEvent(event: RawEvent, at: Date, ctx: EventContext): EventQuiet;
export interface GroupFlags { loud: boolean; isTest: boolean; startupOnly: boolean; mutedBy: string | null }
export function groupFlags(events: readonly EventQuiet[]): GroupFlags;
export interface ProblemFlags { isTest: boolean; startupOnly: boolean; mutedBy: string | null }
/** A quiet group never makes a problem louder; a loud one makes it real. */
export function nextFlags(current: ProblemFlags, group: GroupFlags): ProblemFlags;
export function isCounted(flags: ProblemFlags): boolean;

// record-events.ts (firma nueva, compatible)
export async function recordEvents(db, serverId, events, now, windowMin = DEFAULT_SSH_WINDOW_MIN, context: EventContext = LOUD_CONTEXT): Promise<RecordResult>;
```

Reglas exactas (no hay otra lectura posible):
- `classifyEvent`: `mutable = canBeMuted(event)`; `test = ctx.isTestApp(event.app)`; `startup = mutable && ctx.inStartup(at)`; `muteRuleId = mutable ? ctx.muteRuleFor(event) : null`. `at` es la hora ya recortada por `clampAt`.
- `groupFlags`: un evento es callado si `test || startup || muteRuleId !== null`. `loud` = alguno no lo es. Si todos lo son: `isTest` = todos `test`; `mutedBy` = el `muteRuleId` del primero si todos tienen uno, si no `null`; `startupOnly = !isTest && mutedBy === null`. Si `loud`: todo `false`/`null`.
- `nextFlags`: si `group.loud`, todo `false`/`null`. Si no: `isTest` y `startupOnly` como estaban, `mutedBy = group.mutedBy ?? current.mutedBy`.
- `applyGroups` con problema nuevo: se inserta con las marcas del grupo; línea de tiempo `problem-new` y `newProblems` **solo si `loud`**.
- `applyGroups` con problema existente: marcas = `nextFlags`. Reabrir (como en `v1`) **solo si `loud`**. Si `loud`, el problema estaba `open` y antes no contaba (`!isCounted(antes)`), se vuelve real: línea de tiempo `problem-new` con `at = g.firstAt` y entra en `newProblems` (así avisa). `ignored` sigue igual que en `v1`.
- `server.ts`: `ServerOptions` gana `startupAnchors?: StartupAnchors` (para pruebas); por defecto `startupAnchorsNow(clock(), os.uptime())`, calculado una vez. Va a `registerIngestRoutes` (`IngestDeps.anchors`) y de ahí a `registerEventsRoute` (`EventsRouteDeps` gana `latest: LatestStore` y `anchors: StartupAnchors`), que antes de `recordEvents` llama a `loadEventContext({ db, serverId, latest, anchors }, request.log)` y pasa el contexto como sexto argumento.
- `apps/api/test/app.ts`: `buildTestApp` pasa `{ startupAnchors: NO_STARTUP, ...options }`, para que las pruebas de hoy no caigan en una ventana.

- [ ] **Pruebas** (`startup-windows.test.ts`): bordes incluidos (`-5 min`, `+5 min` → dentro; `+5 min 1 ms` → fuera); `startupAnchorsNow(1_000_000, 100)` → arranque en `900_000`; `NO_STARTUP` no contiene ninguna fecha de 2026.
- [ ] **Pruebas** (`quiet-flags.test.ts`): `groupFlags` y `nextFlags` en tabla, incluido «real se queda real» y «una regla nueva calla un problema real».
- [ ] **Pruebas** (`event-context.test.ts`): app con ficha `test` en la última foto → `true`; app que ya no está en la foto pero sí en `app_cards` como `test` → `true`; app sin ficha → `false`; `null` → `false`; si la consulta falla → todo `false` y queda un error en el registro.
- [ ] **Pruebas** (`record-events-quiet.test.ts`, con `createTestDb` y un contexto hecho a mano; arranque de Vigía en `T0`):
  - `an error 4 minutes after the start does not open`: problema con `startup_only = true`, sin `problem-new` en la línea de tiempo y `newProblems` vacío.
  - `the same error 6 minutes after the start makes it real`: segundo lote a `T0 + 6 min` → `startup_only = false`, una línea `problem-new` y `newProblems` con ese problema.
  - `a held error 4 minutes before the start stays held` (Review Focus 1).
  - `an oom-kill inside the window counts` (Review Focus 1).
  - `an event from inside the window that arrives later is held`: `at = T0 + 1 min`, `now = T0 + 20 min` (Review Focus 4).
  - `an app without a card that fails always counts`: tres lotes de `shop` sin ficha → real desde el primero.
  - `a test app error never counts`: `vigia-sample-app-1` con ficha `test` → `is_test = true`, sin aviso; otro lote igual tampoco.
  - `a test and a real app with the same error count as real` (Review Focus 3).
  - `a resolved problem is not reopened by a quiet error`: problema resuelto + error de arranque con la misma huella → sigue `resolved`.
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2 src/problems src/ingest` → rojo; código → verde. Las pruebas de hoy de `record-events` siguen verdes sin cambiarlas.

### Task 3.4: Lista, luz y avisos de apps

**Files:** Modify `apps/api/src/problems/problems-query.ts`, `problems-routes.test.ts`, `apps/api/src/status/traffic-light-service.ts`, `apps/api/src/status/checks-state.ts`, `traffic-light-route.test.ts`, `packages/shared/src/traffic-light/rules.ts`, `compute.test.ts`, `apps/api/src/alerts/producers/app-alerts.ts`, `app-alerts.test.ts`.

- [ ] `problems-query.ts`: `listFilters` añade `problemScopeWhere(q.scope)`; `toSummary` añade `scope: scopeOf(row)`.
- [ ] `traffic-light-service.ts`: `queryOpenProblems` filtra `status = 'open'` y `problemScopeWhere('real')`, **sin** la ventana de 24 horas (decisión 8), `PROBLEM_LIMIT = 500`.
- [ ] `checks-state.ts`: `CheckState` gana `appName: string | null`. En `traffic-light-service.ts`, antes de `computeTrafficLight`, se quitan las comprobaciones cuya `appName` sea una app con `card.kind === 'test'` en `latest.getApps()`.
- [ ] `rules.ts`: `appStopped`, `appUnhealthy` y `appRestarting` ignoran las apps con `card.kind === 'test'`.
- [ ] `app-alerts.ts`: `evaluateApps` no avisa de una app `test` (ni parada ni en bucle).
- [ ] **Pruebas:**
  - `problems-routes.test.ts`: `the list shows real problems by default` (uno de cada grupo → la lista da 1, `?scope=test` da el de prueba); `a problem says its scope`.
  - `traffic-light-route.test.ts`: `an open real problem from 3 days ago counts`; `test, startup and muted problems do not change the light` (tres problemas abiertos, uno de cada → verde).
  - `compute.test.ts`: `a stopped test app does not turn the light red`; la misma app con ficha `real` sí.
  - `app-alerts.test.ts`: `a test app that stops does not alert`.
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2 src/problems src/status src/alerts` y `pnpm exec vitest run packages/shared --maxWorkers=2` → verdes.

### Task 3.5: El worker tampoco avisa de las apps de prueba

**Files:** Create `apps/worker/src/test-apps/test-app-names.ts`, `test-app-names.test.ts`. Modify `apps/worker/src/trends/trends-job.ts`, `trends-job.test.ts`, `apps/worker/src/checks/raise-check-down.ts`, `run-check-alert.test.ts`.

```ts
/** Names of the containers whose card says `test`. On a DB error: an empty set (everything counts). */
export async function testAppNames(db: Db, serverId: string): Promise<Set<string>>;
```

- [ ] `trends-job.ts` salta las apps de ese conjunto. `raiseCheckDown` no avisa si `check.appName` está en él.
- [ ] **Pruebas:** `a test app trend does not alert`; `a down check of a test app does not alert`; la de una app real sigue avisando.
- [ ] `pnpm --filter @vigia/worker test --maxWorkers=2` → verde. `pnpm typecheck` y lint limpios.
- [ ] Cierre del paso y `git commit -m "feat: startup window and test apps stay out of the count (block 3 step 3)"`.

---

## Paso 4 de 10 — Reglas de ruido: motor y candados

Skill: `superpowers:test-driven-development` · Depende de: Paso 3.

### Task 4.1: La regla en shared

**Files:** Create `packages/shared/src/noise/noise-rule.ts`, `noise-rule.test.ts`, `packages/shared/src/noise/glob-match.ts`, `glob-match.test.ts`. Modify `packages/shared/src/index.ts`, `packages/shared/src/audit.ts`, `audit.test.ts`.

**Interfaces (Produces):**

```ts
export const NOISE_LIMITS = { subject: 200, pattern: 200, reason: 300, batch: 50 } as const;
export const NoiseRuleStatus = z.enum(['proposed', 'active', 'removed', 'rejected']);
const noiseText = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\p{Cc}]*$/u);
export const NoiseRuleInput = z.strictObject({
  source: EventSource,
  subject: noiseText(NOISE_LIMITS.subject),
  pattern: noiseText(NOISE_LIMITS.pattern),
  reason: noiseText(NOISE_LIMITS.reason),
});
export type NoiseRuleInput = z.infer<typeof NoiseRuleInput>;
export const NoiseRuleView = NoiseRuleInput.extend({
  id: z.uuid(), status: NoiseRuleStatus, proposedBy: z.string(),
  createdAt: z.iso.datetime(), approvedAt: z.iso.datetime().nullable(),
  mutedCount: z.number().int().nonnegative(), lastMutedAt: z.iso.datetime().nullable(),
  /** Open problems muted by this rule now. */
  problems: z.number().int().nonnegative(),
});
export type NoiseRuleView = z.infer<typeof NoiseRuleView>;
export const NoiseApproveInput = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(NOISE_LIMITS.batch),
  code: z.string().regex(/^\d{6}$/),
});
/** `*` stands for any run of characters (also none); everything else is literal. Whole text, case-sensitive. Linear-time. */
export function globMatch(pattern: string, text: string): boolean;
/** Same source, exact subject (app for containers, unit for the journal) and the pattern on headline(message). Ignores the never-mute list: callers check canBeMuted first. */
export function ruleMatches(rule: Pick<NoiseRuleInput, 'source' | 'subject' | 'pattern'>, event: MatchableEvent): boolean;
```

`globMatch`: el algoritmo de dos índices que recuerda la última `*` (sin expresiones regulares, sin recursión).

`audit.ts`: eventos nuevos `noise.proposed`, `noise.approved`, `noise.rejected`, `noise.removed`, todos de tipo `settings`.

- [ ] **Pruebas** (`glob-match.test.ts`): `Interface "*" not found.` casa con `Interface "veth6976d77" not found.` y con `Interface "vethbceddda" not found.`, no con `Interface "x" not found. extra`; `*` casa con todo, también con texto vacío; sin `*` solo el texto exacto; distingue mayúsculas; `a**b` igual que `a*b`. **Malicioso:** patrón `'*a'.repeat(99) + '*b'` contra `'a'.repeat(4096)` → `false` y en menos de 100 ms (`performance.now()`).
- [ ] **Pruebas** (`noise-rule.test.ts`): comillas y `*` solo se aceptan; patrón de 201 caracteres, motivo vacío, saltos de línea y campo de más → fallan; `ruleMatches` compara `app` en `container` y `unit` en `journal`, y nunca casa con otro origen; usa la línea de título (traceback de Python → última línea).
- [ ] `pnpm exec vitest run packages/shared --maxWorkers=2` → rojo; código → verde.

### Task 4.2: La tabla y la migración

**Files:** Create `packages/db/src/schema/noise-rules.ts`, `noise-rules.test.ts`, `packages/db/drizzle/0011_noise_rules.sql` (generado) y su `meta/`. Modify `packages/db/src/schema/index.ts`, `schema/problems.ts` (`mutedBy` pasa a `.references(() => noiseRules.id, { onDelete: 'set null' })`), `packages/db/src/upgrade-from-v1.test.ts` (12 migraciones; `noise_rules` vacía).

```ts
/** Rules that mute known noise. Proposed by Claude, approved by the owner with a fresh code. */
export const noiseRules = pgTable('noise_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
  source: text('source').notNull(),
  subject: text('subject').notNull(),
  pattern: text('pattern').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('proposed'),
  proposedBy: text('proposed_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  removedAt: timestamp('removed_at', { withTimezone: true }),
  mutedCount: integer('muted_count').notNull().default(0),
  lastMutedAt: timestamp('last_muted_at', { withTimezone: true }),
}, (t) => [index('noise_rules_server_status_idx').on(t.serverId, t.status)]);
```

Sin `CHECK` en `status` ni en `source` (como `app_cards`).

- [ ] `pnpm --filter @vigia/db db:generate --name noise_rules` → `CREATE TABLE "noise_rules"`, su clave al servidor, el índice y **un** `ALTER TABLE "problems" ADD CONSTRAINT … FOREIGN KEY ("muted_by") … ON DELETE set null`. Nada más.
- [ ] **Pruebas** (`noise-rules.test.ts`): valores de serie (`proposed`, `0`); borrar la regla deja `muted_by` en `null`; se borra con su servidor.
- [ ] `pnpm exec vitest run packages/db --maxWorkers=2` → verde.

### Task 4.3: El motor: callar al llegar, contar y aplicar al aprobar

**Files:** Create `apps/api/src/noise/noise-store.ts`, `noise-store.test.ts`, `apps/api/src/noise/apply-rule.ts`, `apply-rule.test.ts`, `apps/api/src/noise/noise-errors.ts`. Modify `apps/api/src/problems/grouping/event-context.ts` (carga las reglas activas), `record-events.ts` (suma lo callado), `apps/api/src/problems/problems-query.ts` (`mutedReason`).

```ts
export type NoiseErrorCode = 'NOISE_INVALID' | 'NOISE_NOT_FOUND' | 'NOISE_WRONG_STATUS' | 'NOISE_CODE_INVALID' | 'NOISE_CODE_USED' | 'NOISE_CODE_LOCKED' | 'NOISE_STORE_FAILED';
export class NoiseError extends Error { override name = 'NoiseError'; readonly code: NoiseErrorCode; readonly status: number; }

// noise-store.ts
export function proposeRules(db: Db, serverId: string, inputs: readonly NoiseRuleInput[], by: string, now: Date): Promise<string[]>;
export function listRules(db: Db, serverId: string): Promise<NoiseRuleView[]>;   // proposed y active, nuevas primero
export function activeRules(db: Db, serverId: string): Promise<(NoiseRuleInput & { id: string })[]>;
export function approveRules(db: Db, serverId: string, ids: readonly string[], now: Date): Promise<string[]>;  // solo las `proposed`; devuelve las aprobadas
export function rejectRule(db: Db, serverId: string, id: string, now: Date): Promise<void>;   // proposed → rejected
export function removeRule(db: Db, serverId: string, id: string, now: Date): Promise<void>;   // active → removed y sus problemas `muted_by = null`
export function countMuted(db: Db, hits: ReadonlyMap<string, { n: number; last: Date }>): Promise<void>;

// apply-rule.ts
/** Mutes the open, not-test problems whose latest event the rule matches (and canBeMuted allows). Returns how many. */
export function applyRuleToOpenProblems(db: Db, serverId: string, rule: NoiseRuleInput & { id: string }): Promise<number>;
```

- `loadEventContext` lee `activeRules` y `muteRuleFor(event)` devuelve el `id` de la primera (por `createdAt`) con `ruleMatches`. `classifyEvent` ya mira `canBeMuted` antes.
- `recordEvents` (dentro de la misma transacción): por cada evento con `muteRuleId`, suma uno a esa regla y guarda la hora más nueva → `countMuted`.
- `approveRules` aprueba y llama a `applyRuleToOpenProblems` por cada una, en una transacción. El «último evento» de un problema es su fila más nueva de `error_events`.
- `getProblem` rellena `mutedReason` con el motivo de la regla si `muted_by` no es nulo.

- [ ] **Pruebas** (`noise-store.test.ts`): proponer guarda `proposed` con `proposedBy`; aprobar dos a la vez; aprobar una `active` o `removed` no hace nada; rechazar solo `proposed`; quitar devuelve sus problemas a la lista real; `listRules` no enseña quitadas ni rechazadas y cuenta `problems`.
- [ ] **Pruebas** (`apply-rule.test.ts`): calla solo los abiertos que casan; no toca uno de prueba ni uno de la lista de la decisión 2; no toca los resueltos.
- [ ] **Pruebas** en `record-events-quiet.test.ts`: `a muted error is stored and counted on its rule` (problema `muted`, regla con `muted_count = 3` tras tres eventos y `last_muted_at` del último); `an error from another app is not muted by the rule`.

### Task 4.4: Candados (pruebas que fallan a propósito)

**Files:** Create `apps/api/src/noise/never-mute.integration.test.ts`.

Con una regla activa `*` para **cada** sujeto de la prueba (`container`/`shop`, `journal`/`kernel`, `journal`/`sshd`, `journal`/`systemd`, `container`/`vigia-backup-run-1`):

- [ ] `a match-all rule does not mute`, `it.each` por `recordEvents` con el contexto que da `loadEventContext` (reglas leídas de la base): `oom-kill` (kernel), `disk-error` (kernel), `service-failed` (`vigia-backup.service`), `ssh-failed` (sshd), error de `vigia-backup-run-1`, `JavaScript heap out of memory` de `shop`, `CPU0: Core temperature above threshold` del kernel → cada problema queda en `real` y la regla sigue con `muted_count = 0`.
- [ ] `a match-all rule leaves app down, web down, disk, memory and temperature alone`: con `buildTestApp` y las mismas reglas activas en la base: foto de apps con `shop` parada → `alert_outbox` con `app-down` y la luz con `app-stopped`; comprobación `shop` caída → `check-down`; informe del servidor con disco 96 %, memoria 95 % y 90 °C → razones `disk-critical`, `memory-high` y `temp-high`.
- [ ] Ninguna de estas pruebas se cambia para que pase: si una falla, el fallo está en el motor.

### Task 4.5: Rutas, código y orden de consola

**Files:** Create `apps/api/src/noise/noise-routes.ts`, `noise-routes.test.ts`, `apps/api/src/noise/confirm-noise-code.ts`, `apps/api/src/cli/problems-cli.ts`, `apps/api/src/cli/propose-rules.ts`, `propose-rules.test.ts`, `apps/api/src/cli/close-problems.ts`, `close-problems.test.ts`, `docs/adr/0017-noise-rules.md`. Modify `apps/api/src/server.ts`, `README.md` y `README.es.md` (fila de la 0017).

Rutas (todas con `requireSession`; las que cambian, con CSRF como las demás):

| Ruta | Qué hace | Respuestas |
|---|---|---|
| `GET /api/noise-rules` | `{ items: NoiseRuleView[] }` | 200 |
| `POST /api/noise-rules/approve` | `NoiseApproveInput`; comprueba el código **una vez** y aprueba todas | 200 `{ approved: string[] }`; 400 `NOISE_INVALID`; 401 `NOISE_CODE_INVALID` o `NOISE_CODE_USED`; 423 `NOISE_CODE_LOCKED` (mismos números que las acciones) |
| `POST /api/noise-rules/:id/reject` | proposed → rejected | 204; 404; 409 `NOISE_WRONG_STATUS` |
| `DELETE /api/noise-rules/:id` | active → removed | 204; 404; 409 `NOISE_WRONG_STATUS` |

`confirm-noise-code.ts` copia el comportamiento de `apps/api/src/connections/confirm-code.ts` con el **mismo** `lock` de `server.ts` (los fallos de código se suman entre pantallas) y errores `NoiseError`. Auditoría: `noise.approved` por regla (detalle `{ app: subject, rule: id }`), `noise.rejected`, `noise.removed`. Tras aprobar o quitar: `onChanged('problems')`.

Orden de consola (en el contenedor de la API, como `setup-code.ts`): `node apps/api/src/cli/problems-cli.ts <propose-rules|close-problems> < archivo.json`.

```ts
// propose-rules.ts — entrada: { "rules": NoiseRuleInput[] } (1 a 50)
export function runProposeRules(deps: CliDeps, input: unknown): Promise<string[]>;   // proposedBy 'claude-cli', audita noise.proposed
// close-problems.ts — entrada: { "close": { id: uuid, as: 'resolved' | 'test', reason: string(1..300) }[] } (1 a 100)
export function runCloseProblems(deps: CliDeps, input: unknown): Promise<{ resolved: number; test: number }>;
export interface CliDeps { db: Db; serverId: string; now: () => number; print: (text: string) => void }
```

`resolved` usa `setProblemStatus`; `test` pone `is_test = true` sin cambiar el estado. Cada uno audita `problem.status` con actor `claude-cli` y detalle `{ title, to, reason }`. Un `id` que no existe para todo el lote (nada se escribe) y sale `NOISE_NOT_FOUND`. Las salidas de error solo enseñan los mensajes de errores con nombre (como `setup-code.ts`).

- [ ] **Pruebas** (`noise-routes.test.ts`): **sin código no se aprueba** (400 y la regla sigue `proposed`); código malo → 401 `NOISE_CODE_INVALID`, una fila `action.code-rejected` y la regla sigue `proposed`; código repetido → 401 `NOISE_CODE_USED`; cinco malos → 423; dos reglas con un código → las dos `active`, dos filas `noise.approved` y el problema que casaba pasa a `muted`; quitar → 204 y el problema vuelve a `real`; rechazar una `active` → 409; sin sesión → 401.
- [ ] **Pruebas** (`propose-rules.test.ts`, `close-problems.test.ts`): entrada válida; regla inválida → nada guardado; `close` con un `id` falso → nada cambiado; `test` no cambia el estado.
- [ ] ADR 0017 (inglés, una página): reglas frente a borrar o ignorar; glob frente a regex; la lista de lo que nunca se calla; aprobar con código.
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2` y `pnpm exec vitest run packages/shared packages/db --maxWorkers=2` → verdes; tipos y lint limpios.
- [ ] Cierre del paso y `git commit -m "feat: noise rules with never-mute guards, approved with one code (block 3 step 4)"`.

---

## Paso 5 de 10 — Pantallas del ruido

Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:ux-audit` · Depende de: Pasos 3 y 4. No hay dibujo nuevo: se siguen `design/DESIGN.md` y los patrones de las pantallas de hoy.

### Task 5.1: Problemas

**Files:** Create `apps/web/src/problems/problems-scope.tsx`, `problems-scope.test.tsx`. Modify `apps/web/src/problems/use-problems.ts` (`ProblemFilters.scope`, `problemsUrl` lo pone antes de `page` y solo si no es `real`), `problems-page.tsx`, `problems-page.test.tsx`, `problem-row.tsx`, `apps/web/src/problem-detail/` (la línea de grupo), `apps/web/src/i18n/locales/es.json` y `en.json`.

- [ ] Selector «Mostrar» encima de los filtros, con cuatro opciones (sin números): Reales (de serie), De prueba, Del arranque, Callados. Cambiarlo vuelve a la página 1. `problems-filters.tsx` ya tiene 155 líneas: el selector va en su propio archivo.
- [ ] En las vistas que no son «Reales», cada fila lleva su etiqueta (`prueba`, `arranque`, `callado`).
- [ ] Detalle: una línea según el grupo. Callado: «Callado por una regla de ruido: {motivo}» con enlace a Ajustes. De prueba: «Viene de una app de prueba: no cuenta ni avisa». Del arranque: «Solo se ha visto al arrancar: si se repite después, contará».

| Clave | es | en |
|---|---|---|
| `problems.scope.label` | Mostrar | Show |
| `problems.scope.real` / `test` / `startup` / `muted` | Reales / De prueba / Del arranque / Callados | Real / Test / At startup / Muted |
| `problems.tag.test` / `startup` / `muted` | prueba / arranque / callado | test / startup / muted |
| `problemDetail.scope.muted` | Callado por una regla de ruido: {{reason}} | Muted by a noise rule: {{reason}} |
| `problemDetail.scope.test` | Viene de una app de prueba: no cuenta ni avisa. | Comes from a test app: it does not count or alert. |
| `problemDetail.scope.startup` | Solo se ha visto al arrancar: si se repite después, contará. | Only seen at startup: if it happens again later, it will count. |
| `problems.empty.scope.<grupo>` | No hay problemas en este grupo. | There are no problems in this group. |

### Task 5.2: Ajustes, «Reglas de ruido»

**Files:** Create `apps/web/src/settings/noise-rules/noise-rules-section.tsx`, `noise-rule-row.tsx`, `use-noise-rules.ts`, `noise-rules.test.tsx`. Modify `apps/web/src/settings/settings-page.tsx` (sección después de Mantenimiento), `apps/web/src/audit/` (textos de los cuatro eventos nuevos), locales.

- [ ] Dos listas. «Por aprobar»: casilla por regla, sujeto, patrón en letra mono, motivo, botón «Rechazar» y, abajo, «Aprobar seleccionadas» que abre `CodeDialog` (una sola vez para todas). «Activas»: sujeto, patrón, motivo, «Ha callado {{count}} veces · última {{ago}}», «{{problems}} problemas callados» y «Quitar» con confirmación que nombra la regla (patrón de `apps/web/src/web-checks/delete-web-dialog.tsx`).
- [ ] Vacío: «No hay reglas de ruido. Claude las propone cuando ve ruido y tú las apruebas aquí con tu código.» Error de carga con «Reintentar», como las demás secciones.
- [ ] Errores del código: los mismos textos que el diálogo de acciones (`NOISE_CODE_INVALID`, `…_USED`, `…_LOCKED` → las claves que ya usa `CodeDialog`).

| Clave | es | en |
|---|---|---|
| `settings.noise.heading` | Reglas de ruido | Noise rules |
| `settings.noise.pending` / `active` | Por aprobar / Activas | Waiting for approval / Active |
| `settings.noise.approve` | Aprobar seleccionadas | Approve selected |
| `settings.noise.reject` / `remove` | Rechazar / Quitar | Reject / Remove |
| `settings.noise.muted` | Ha callado {{count}} veces · última {{ago}} | Muted {{count}} times · last {{ago}} |
| `settings.noise.problems` | {{count}} problemas callados | {{count}} muted problems |
| `settings.noise.empty` | No hay reglas de ruido. Claude las propone cuando ve ruido y tú las apruebas aquí con tu código. | There are no noise rules. Claude proposes them when it sees noise and you approve them here with your code. |
| `settings.noise.removeConfirm` | ¿Quitar la regla «{{pattern}}»? Lo que callaba volverá a contar. | Remove the rule “{{pattern}}”? What it muted will count again. |
| `audit.event.noise.proposed` / `approved` / `rejected` / `removed` | Regla de ruido propuesta / aprobada / rechazada / quitada | Noise rule proposed / approved / rejected / removed |

(Las claves de auditoría siguen la forma que ya usa `apps/web/src/audit/`; si es otra, se usa la de allí.)

### Task 5.3: Inicio, demo y navegador

**Files:** Modify `apps/web/src/demo/data/problems.ts`, `problems.test.ts`, `apps/web/src/demo/data/settings.ts` (o la ruta de la demo que corresponda) con reglas inventadas, `apps/web/src/demo/routes/` (las cuatro rutas de reglas; aprobar responde con error de demo como las acciones), `e2e/problems.spec.ts`, `e2e/settings.spec.ts` (o el archivo de navegador de Ajustes que exista).

- [ ] Demo: 3 problemas reales abiertos, 1 de prueba, 1 del arranque, 1 callado; una regla activa con «Ha callado 333 veces» y una por aprobar. Sin datos reales (pasa `clean-strings.test.ts`).
- [ ] **Prueba de navegador** `the home number, the light and the list agree`: en la demo, la razón «problemas abiertos» de la luz dice 3 y la lista con «Reales» y estado «Abierto» tiene 3 filas. Si la razón enlaza a la lista, el enlace abre ese mismo filtro.
- [ ] `pnpm --filter @vigia/web test --maxWorkers=2`, `pnpm --filter @vigia/web build` y `pnpm e2e` → verdes. `ux-audit` sobre las dos pantallas: lo que diga se arregla si es de este paso; lo demás, a `docs/IDEAS.md`.
- [ ] Capturas a 375 y 1280, claro y oscuro, de Problemas y Ajustes, revisadas sin desbordes.
- [ ] Cierre del paso y `git commit -m "feat(web): problem scopes and noise rules in settings (block 3 step 5)"`.

---

## Paso 6 de 10 — Avisos de entrada

Skill: `superpowers:test-driven-development` · Depende de: Paso 3 (usa su `recordEvents` y `problemScopeWhere`); se hace en orden, después del 5.

### Task 6.1: Reglas y textos

**Files:** Modify `packages/shared/src/alerts/rules.ts`, `rules.test.ts`, `phrases.ts`, `phrases.test.ts`, `apps/web/src/i18n/locales/es.json` y `en.json` (`alerts.rules.new-device.title` y `.text`).

- [ ] `ALERT_RULE_IDS` gana `new-device` (tras `ssh-failed`); `RULES['new-device'] = rule('security', 'critical', true, { silenceMin: 0 })`.
- [ ] `login-failed` y `ssh-failed`: `silenceMin` de serie `1440`.
- [ ] Texto: es `Entrada desde un aparato nuevo: {device}.`; en `Login from a new device: {device}.` En el panel, `device` es `deviceLabel(userAgent)`; en SSH, `SSH ({user})`. Nunca la dirección.
- [ ] Pantalla de avisos: título «Aparato nuevo» / «New device» y texto «Suena la primera vez que entra un aparato que Vigía no conoce, por el panel o por SSH.» / «Rings the first time a device Vigía does not know logs in, through the panel or SSH.»
- [ ] **Pruebas:** `rules.test.ts` (la regla existe, encendida, silencio 0; los dos silencios nuevos); `phrases.test.ts` (el texto no lleva dirección).

### Task 6.2: Aparato nuevo en el panel

**Files:** Create `packages/db/src/schema/panel-devices.ts`, `panel-devices.test.ts`, `packages/db/drizzle/0012_panel_devices.sql` (generado) y `meta/`, `apps/api/src/auth/panel-devices.ts`, `panel-devices.test.ts`, `apps/api/src/auth/new-device.test.ts`. Modify `packages/db/src/schema/index.ts`, `packages/db/src/upgrade-from-v1.test.ts` (13 migraciones), `apps/api/src/auth/routes.ts`, `login-alerts.ts`.

```ts
export const panelDevices = pgTable('panel_devices', {
  serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
  /** sha256 of the device cookie; the cookie itself is never stored. */
  keyHash: text('key_hash').notNull(),
  label: text('label').notNull(),
  firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.serverId, t.keyHash] })]);

// apps/api/src/auth/panel-devices.ts
export const DEVICE_COOKIE = 'vigia_device';
export const DEVICE_COOKIE_MAX_AGE_S = 400 * 24 * 3600;
/** Known cookie: updates lastSeenAt. Missing or unknown: a new random token and a new row. */
export function rememberPanelDevice(db: Db, serverId: string, token: string | undefined, label: string, now: Date): Promise<{ token: string; isNew: boolean }>;
```

- En `routes.ts`, tras una entrada buena: `rememberPanelDevice` con la galleta de la petición, se vuelve a poner la galleta (`httpOnly`, `secure`, `sameSite: 'strict'`, `path: '/'`, `maxAge`) y `alerts.onSuccess(userAgent, now, log, isNew)`. `onSuccess` sigue mandando `panel-login` como hoy y además `new-device` si `isNew` (sujeto `panel:` + 8 letras de la huella). Si falla guardar el aparato, la entrada sigue (se registra el error).
- El token: 32 bytes de `randomBytes` en base64url. Una galleta que no tiene esa forma cuenta como ausente.
- [ ] **Pruebas** (`new-device.test.ts`, con `buildTestApp`): `a first login rings new-device`; `a second login from the same device does not ring` (misma galleta); `another browser rings again`; `the cookie is httpOnly and strict`; `panel-login stays off when the owner switched it off` (fila `enabled = false` → no hay `panel-login` en `alert_outbox`, sí `new-device`).

### Task 6.3: Aparato nuevo por SSH y fallos

**Files:** Modify `apps/api/src/problems/grouping/record-events.ts` (`recordLogins`), `apps/api/src/alerts/producers/event-alerts.ts`, `event-alerts.test.ts`, `apps/api/src/auth/login-alerts.ts`. Create `apps/api/src/problems/grouping/ssh-new-device.test.ts`.

- [ ] `RecordResult.sshLogins` pasa a `{ user: string; newDevice: boolean }[]`. Antes de guardar cada entrada nueva: `newDevice` = no hay en `timeline_events` del servidor una `ssh-login` con `subject = user`, `data->>'ip' = ip` y `at < e.at`. Sin dirección → `newDevice = true`.
- [ ] `eventAlerts`: `new-device` por cada `newDevice` (sujeto `ssh:` + usuario, `vars: { device: 'SSH (usuario)' }`); `ssh-login` igual que hoy (Arin lo tiene apagado); los problemas de tipo `ssh-failed` **no** generan `problem-new` (los avisa `ssh-failed`).
- [ ] **Pruebas:** `the second SSH login from the same address does not ring`; `the same user from a new address rings`; `two bursts of failures the same day ring once` (con `raiseAlert` real: dos tandas de 5 fallos separadas 2 horas → una fila `ssh-failed` en `alert_outbox`; igual para `login-failed` del panel); `a new ssh-failed problem does not send problem-new`; `what the owner switched off stays off` (`ssh-failed` apagado → ninguna fila).

### Task 6.4: Lo demás, contado en el resumen diario

**Files:** Create `apps/worker/src/ai/jobs/access-counts.ts`, `access-counts.test.ts`. Modify `apps/worker/src/ai/jobs/daily-summary-job.ts`, `daily-summary-job.test.ts`, `apps/web/src/home/summary-card.tsx` (y su prueba), locales.

```ts
export interface AccessCounts { panelOk: number; panelFailed: number; sshOk: number; sshFailed: number }
/** Last 24 h: panel from audit_log (login.ok / login.failed), SSH from timeline (ssh-login) and error_events (ssh-failed). */
export function countAccesses(db: Db, serverId: string, now: Date): Promise<AccessCounts>;
```

- [ ] El resumen lee solo problemas `real` (`problemScopeWhere('real')`) y añade al final una línea fija para la IA: `Logins in 24 h: panel N (M failed), SSH N (M failed)`. Guarda `access` junto al texto en `ai.summary-latest`. «Vacío» solo si no hay problemas **ni** entradas.
- [ ] Inicio, en la tarjeta del resumen: «Entradas en 24 h: panel {{panelOk}} ({{panelFailed}} fallidas) · SSH {{sshOk}} ({{sshFailed}} fallidas)» / «Logins in 24 h: panel … (… failed) · SSH … (… failed)», solo si `access` existe.
- [ ] **Pruebas:** recuentos con filas dentro y fuera de las 24 horas; el resumen no manda títulos de problemas de prueba, del arranque ni callados; la tarjeta enseña la línea.
- [ ] Suites de shared, db, api, worker y web por paquete → verdes; tipos y lint limpios.
- [ ] Cierre del paso y `git commit -m "feat: new-device alert, failed logins once a day, logins in the daily summary (block 3 step 6)"`.

---

## Paso 7 de 10 — Webs lentas y móviles viejos

Skill: `superpowers:test-driven-development` · Depende de: Paso 6 (toca las mismas reglas de avisos).

### Task 7.1: El aviso de web lenta

**Files:** Create `apps/worker/src/checks/slow-streak.ts`, `slow-streak.test.ts`. Modify `packages/shared/src/alerts/rules.ts`, `rules.test.ts`, `phrases.ts`, `apps/worker/src/checks/run-check.ts`, `apps/web/src/alerts/field-limits.ts`, `field-limits.test.ts`, locales.

- [ ] Regla: `web-slow` en `ALERT_RULE_IDS` (tras `app-down`), `rule('apps', 'warning', true, { limitS: 3, limit: 5, silenceMin: 60 })`; `shape.limitS = () => int(1, 120)`; `LIMITS.limitS = [1, 120]` en la web.
- [ ] Texto: es `La web {name} tarda más de {seconds} s en responder.`; en `The website {name} takes more than {seconds} s to answer.`
- [ ] Pantalla de avisos: título «Web lenta» / «Slow website»; texto «Avisa si una web tarda más de lo indicado en varias comprobaciones seguidas.» / «Alerts when a website takes longer than this in several checks in a row.»; `alerts.field.limitS` «Más de» / «More than»; `alerts.unit.limitS` «s».

```ts
/** True when the last `limit` results are all `up` and slower than `limitS` seconds. */
export function isSlowStreak(results: readonly { status: CheckStatus; durationMs: number | null }[], limitS: number, limit: number): boolean;
```

- [ ] `runCheck`, tras guardar: lee la regla (`getRuleConfig`), las últimas `limit` filas de esa comprobación y, si `isSlowStreak` y la app no es de prueba (`testAppNames`), `raiseAlert` con `web-slow`, sujeto `check.name`, `vars: { name: check.name, seconds: limitS }`. Un fallo al avisar se registra y no rompe la comprobación (como `raiseCheckDown`).
- [ ] **Pruebas:** `4 slow and 1 fast do not alert`; `5 slow in a row alert once`; `a down website alerts as down, not as slow` (la racha con una `down` → `isSlowStreak` falso y sí `app-down`); `exactly 3 s is not slow`; `a slow check of a test app does not alert`.

### Task 7.2: Quitar un móvil en Ajustes

**Files:** Create `apps/web/src/settings/remove-device-dialog.tsx`, `devices-list.test.tsx`. Modify `apps/web/src/settings/devices-list.tsx`, `notifications-section.tsx`, locales.

- [ ] Cada móvil de la lista lleva «Quitar». La confirmación lo nombra: «¿Quitar el {{label}} añadido el {{date}}? Dejará de recibir avisos.» Al aceptar: `DELETE /api/push/subscriptions/:id` y se recarga la lista. Error: «No se pudo quitar. Inténtalo otra vez.»
- [ ] **Pruebas:** quitar uno deja los demás; cancelar no llama a la API; el error se ve y la lista no cambia.
- [ ] Suites de shared, worker y web por paquete y `pnpm e2e` → verdes.
- [ ] Cierre del paso y `git commit -m "feat: slow website alert and removing old phones (block 3 step 7)"`.

---

## Paso 8 de 10 — Los 78: decidir

Skill: `superpowers:systematic-debugging` · Depende de: Pasos 2, 3 y 4. Solo lectura en el servidor.

### Task 8.1: Repasar uno por grupo

- [ ] Leer otra vez los abiertos (pueden haber cambiado): `vsql "select id, kind, array_to_string(apps, ','), count, last_seen, left(title, 110) from problems where status = 'open' order by apps, kind, last_seen"` y guardarlo en `~/privado/home_lab/vigia-v2/`.
- [ ] Partir de los 12 grupos de `~/privado/home_lab/vigia-v2/problemas-bloque3-2026-12-17.md`. Para cada grupo, mirar al menos un caso entero (`listOccurrences` por SQL) y confirmar o cambiar su destino: **arreglado** (dice qué arreglo y cuándo), **regla de ruido** (qué sujeto, qué patrón y por qué) o **de prueba**. Ninguno queda sin motivo.
- [ ] Puntos que hay que mirar sí o sí: el OOM del 12-13 16:24 (¿el contenedor era la app de prueba? comparar el identificador del contenedor del registro con las pruebas de ese día); el grupo `networkctl` (¿quién llama a `networkctl` cada vez que Docker crea una red? si es un arreglo pequeño del servidor se apunta para el Paso 9; si no, regla de ruido con sujeto `networkctl` y patrones `Interface "*" not found.` y `Failed to issue io.systemd.Network.GetLLDPNeighbors() varlink call: Invalid argument`); la charla de `vigia-restore-db-1` (un patrón exacto por línea, nunca `*`, para no tapar un fallo de verdad de la prueba de restaurar).
- [ ] Ningún grupo de la decisión 2 (accesos, copias, memoria, disco) se resuelve con regla: o arreglado o de prueba.

### Task 8.2: Los dos archivos y la lista corta

- [ ] `~/privado/home_lab/vigia-v2/reglas.json` con `{ "rules": [...] }` (forma de `NoiseRuleInput`) y `~/privado/home_lab/vigia-v2/cierres.json` con `{ "close": [{ "id", "as", "reason" }] }`. Comprobar que pasan los esquemas con un `node -e` que importe `NoiseRuleInput` desde la rama.
- [ ] Comprobación: la suma de los grupos da el total leído y cada `id` abierto está en `cierres.json` o lo cubre una regla de `reglas.json` (script de comprobación en la carpeta temporal, no en el repositorio).
- [ ] **Arin:** leer una lista corta (una línea por grupo, en palabras simples) y decir si está de acuerdo. Sin su sí no se pasa al Paso 9.
- [ ] Si apareció un fallo real pequeño de código: arreglo con prueba en este paso y su commit. Si no, el paso no cambia el repositorio salvo la bitácora y el aprendizaje.

---

## Paso 9 de 10 — Ensayo y limpieza

Skill: `code-review` (nivel medio) y `superpowers:verification-before-completion` · Depende de: Pasos 5, 6, 7 y 8.

### Task 9.1: Revisión y suite completa

- [ ] `code-review` (nivel medio) sobre la rama (`git diff main...v2/bloque-3-errores`). Se arregla lo que sea verdad, con prueba primero.
- [ ] `free -h` (4 GB o más) y, sola y sin agentes: `pnpm exec vitest run --coverage --maxWorkers=2` → 0 fallos, zonas de seguridad por encima del 80 %. Después `bats infra/install/tests infra/compose/tests`, `bash infra/compose/test-compose.sh` (en el servidor si hace falta Docker), `shellcheck` como en CI, `pnpm --filter @vigia/web build` y `pnpm e2e`.
- [ ] Commit local con los arreglos.

### Task 9.2: La versión de ensayo

- [ ] Antes de nada: `srv 'systemctl start vigia-backup.service; systemctl show vigia-backup.service -p Result --value'` → `success`. Apuntar `vsql "select count(*) from problems"`, `vsql "select count(*) from error_events"` y `vsql "select count(*) from host_metric_minutes"`.
- [ ] `sudo bash infra/install/rehearse.sh <carpeta temporal>/ensayo` → imágenes `:<sha7>` y el paquete `v0.0.0-dev.<sha7>` con su `SHA256SUMS`. `scp` a una carpeta nueva del servidor, `docker load` y `vigia update --bundle …` → `Vigia is now on v0.0.0-dev.<sha7>`. Si falla, vuelve sola: leer el error, arreglar en la rama y repetir.
- [ ] Los arreglos del servidor que el Paso 8 dejó apuntados, con su copia en `/root/vigia-b3/`.

### Task 9.3: Ida y vuelta de las migraciones

- [ ] `vsql "select count(*) from drizzle.__drizzle_migrations"` → `13`.
- [ ] Atrás: `srv 'vigia update v2.0.0-beta.2 && vigia check'` → `Release: v2.0.0-beta.2`, contenedores sanos, panel y `/api/health` 200; las tablas y columnas nuevas siguen. Adelante otra vez con el paquete de ensayo. Los recuentos apuntados son iguales o mayores.

### Task 9.4: Limpieza de los 78

- [ ] Llevar los dos archivos: `srv 'install -d -m 700 -o arin /home/arin/vigia-b3-limpieza'` y `scp` de `reglas.json` y `cierres.json` a esa carpeta (`srv` ya usa la entrada estándar para la clave sudo y el usuario no está en el grupo `docker`, así que la orden lee el archivo dentro del servidor).
- [ ] Cargar: `srv 'docker exec -i vigia-api-1 node apps/api/src/cli/problems-cli.ts propose-rules < /home/arin/vigia-b3-limpieza/reglas.json'` → tantos identificadores como reglas.
- [ ] **Arin:** en Ajustes → Reglas de ruido, marcar todas y aprobarlas con su código (una vez).
- [ ] Cerrar el resto: `srv 'docker exec -i vigia-api-1 node apps/api/src/cli/problems-cli.ts close-problems < /home/arin/vigia-b3-limpieza/cierres.json'` → los números que dé coinciden con el archivo. Después, `srv 'rm -r /home/arin/vigia-b3-limpieza'` (son copias; los originales siguen en `~/privado/`).
- [ ] `vsql "select count(*) from problems where status = 'open' and not is_test and muted_by is null and not startup_only"` → solo los que el Paso 8 dejó como fallos reales sin arreglar (lo normal: 0). La luz, el número de Inicio y la lista dicen lo mismo.

### Task 9.5: Lo propio del bloque

- [ ] **Arranque:** pedir a Arin en una frase el sí para reiniciar el servidor. Con su sí: `srv 'systemctl reboot'`, esperar a que vuelva (3 minutos como mucho; si no, parar y avisar), y a los 10 minutos: ningún problema real nuevo (`… and first_seen > <hora del reinicio>` → 0) y sí filas con `startup_only` si hubo errores de arranque.
- [ ] **Certificado (arreglo del Paso 2):** si la tarea diaria (09:00 UTC) ya corrió con la versión de ensayo, `vsql "select value from app_settings where key = 'expiry'"` trae `certDaysLeft` con número y no hay `EXPIRY_CHECK_FAILED` nuevo. Si aún no corrió, repetir desde el worker la conexión elegida en el Paso 2 y dejar esta lectura para el Paso 10.
- [ ] **Aparato nuevo:** Arin entra al panel desde su iPhone → un aviso «aparato nuevo»; entra otra vez → ninguno. Una entrada SSH de Claude desde este ordenador → ninguno.
- [ ] **Móviles viejos:** Arin quita en Ajustes los tres que ya no usa y se queda con uno; `vsql "select count(*) from push_subscriptions"` → 1; el aviso de prueba le llega.
- [ ] **Memoria:** Vigía por debajo de 500 MB (`docker stats --no-stream`). Auditoría de contenedores en verde.
- [ ] Borrar del servidor la carpeta del ensayo. El servidor se queda en la versión de ensayo hasta el Paso 10. Cierre del paso.

---

## Paso 10 de 10 — Cierre

Skill: `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion` · Depende de: Paso 9.

### Task 10.1: Un solo commit

- [ ] Escribir antes la sección de `APRENDIZAJE.md` de este paso y guardarla en la rama.
- [ ] `git status --short` enseña solo los dos ajenos. `git fetch origin` y `git merge origin/main` en la rama (si trae cambios, repetir la suite del Paso 9).
- [ ] `git merge-base --is-ancestor main v2/bloque-3-errores && echo DENTRO` → `DENTRO`.
- [ ] Juntar:

```bash
git switch main
git reset --hard origin/main
git merge --squash v2/bloque-3-errores
git commit -m "feat: v2 block 3, startup window, test apps, noise rules and access alerts"
[ "$(git rev-parse main^{tree})" = "$(git rev-parse v2/bloque-3-errores^{tree})" ] && echo IDENTICO
```

  Esperado: `IDENTICO` y un solo commit en `git log origin/main..main --oneline`.
- [ ] `gitleaks git --redact .` sin fugas; búsqueda de IP, correos y dominio privado en `git diff origin/main..main`, vacía; el mensaje no menciona a Claude; `shellcheck` como en CI.

### Task 10.2: Subir y publicar

- [ ] Preguntar: «¿Subo el Bloque 3 a GitHub y lo publico?». Sin un sí, parar aquí.
- [ ] `git push origin main` y CI en verde (`check`, `gitleaks`, `e2e`, `images`). Si falla, arreglo en un commit nuevo y avisar a Arin de que serán dos.
- [ ] `git tag -a v2.0.0-beta.3 -m v2.0.0-beta.3 && git push origin v2.0.0-beta.3`. `Release` en verde, sale como «prerelease» y la estable sigue siendo `v1.0.0`.

### Task 10.3: El servidor y la limpieza

- [ ] `srv 'vigia update v2.0.0-beta.3 && vigia check'` → `Release: v2.0.0-beta.3`, contenedores sanos; panel y `/api/health` 200; reglas activas siguen (`vsql "select count(*) from noise_rules where status = 'active'"`).
- [ ] Vuelta atrás, por si hiciera falta: `sudo vigia update v2.0.0-beta.2` (lo callado se vería abierto otra vez).
- [ ] Con `IDENTICO` comprobado y la subida hecha: `git branch -D v2/bloque-3-errores`. Borrar por su etiqueta exacta las imágenes de ensayo de este bloque, aquí y en el servidor.
- [ ] Bitácora (bloque cerrado, versión y vuelta atrás), nota final de «CONTINUAR AQUÍ» al día (con `vsql` y `PGOPTIONS`) y el prompt de «V2 · Bloque 4 · Paso 1 de 8» con su apartado «SERVIDOR Y SEGURIDAD».

---

## Qué cubre del diseño

| Diseño | Dónde |
|---|---|
| §5 arranque: se guarda y solo abre si se repite después | 3.3, 9.5 |
| §5 apps de prueba: filtro, no cuentan, no cambian la luz, no avisan | 3.3, 3.4, 3.5, 5.1 |
| §5 reglas de ruido: app o pieza, texto y motivo; Claude propone, Arin aprueba; lo callado se cuenta y se ve en Ajustes; se pueden quitar | 4.1 a 4.5, 5.2, 9.4 |
| §5 lo que nunca se calla | Decisión 2, 3.1, 4.4 |
| §5 limpieza: uno por grupo, con motivo | Paso 8, 9.4 |
| §5 los cinco que parecen reales | Paso 2 |
| §5 webs lentas | 7.1 |
| §8 avisos de entrada: aparato nuevo y 5 fallos una vez al día; lo demás en el resumen | Paso 6 |
| §8 móviles viejos | 7.2, 9.5 |
| §10 reglas de ruido con motivo y cuenta | 4.2, 4.3 |
| §14 una regla no puede callar una app caída; pruebas negativas | 4.4, 4.5 |
| §1 objetivo 1 (empieza aquí: 0 abiertos que sean ruido) y objetivo 5 | 9.4, Paso 6 |
| Mapa: prueba desde la base de `v1.0.0` e ida y vuelta | 3.2, 4.2, 6.2, 9.3 |
