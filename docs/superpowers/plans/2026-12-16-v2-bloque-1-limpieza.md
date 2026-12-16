# V2 · Bloque 1 — Limpieza: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 7» es **una ventana**. Al terminar: comprobación, commit local por ruta, `BITACORA.md`, `docs/aprendizaje/APRENDIZAJE.md` (3 preguntas), «CONTINUAR AQUÍ» con el prompt siguiente y cierre corto. Nunca dos pasos en la misma ventana.

**Goal:** dejar el servidor sin job-ops ni restos, con las apps de prueba manejables desde el panel, y saber si funcionan el enlace a Claude y la cara o huella antes de construir sobre ellos.

**Architecture:** job-ops se copia, se compara y se abre en el ordenador de Arin antes de borrarlo del servidor y del código. La protección de las piezas de Vigía pasa de un prefijo de nombre a una lista única en `@vigia/shared`, comprobada en la API (por nombre) y en el portero (por nombre real y por etiquetas de Compose). Un script construye la versión en el ordenador de Arin y la lleva al servidor con `vigia update --bundle`, para ensayar antes de subir a GitHub.

**Tech Stack:** TypeScript, Vitest, Bash, bats, shellcheck, Docker Compose, Tailscale, Caddy.

**Spec:** [2026-12-16-vigia-v2-design.md](../specs/2026-12-16-vigia-v2-design.md), §4 (protección), §6 y §7 (pruebas previas), §9 (limpieza). Mapa: [2026-12-16-vigia-v2-mapa.md](2026-12-16-vigia-v2-mapa.md).

## Global Constraints

- Rama local `v2/bloque-1-limpieza`. Un commit local por paso, sin subir. Un solo commit en `main` al cerrar (Paso 7).
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con el sí de Arin.
- El repositorio es público: ni IP, ni correos, ni nombres de equipos, ni el dominio privado del panel. Secretos nunca en el chat ni en el repositorio.
- No se tocan `docs/BITACORA-servidor-antigua.md` ni `docs/GUIA-APPS.md`.
- No se pisan `~/Escritorio/proyectos/job-ops/data` ni `~/Escritorio/proyectos/otros/job-ops`, ni se para el job-ops vacío que ya corre en el ordenador de Arin.
- Piezas protegidas, exactamente: `api`, `worker`, `gatekeeper`, `db`, `caddy`.
- Sin contenedores nuevos y sin cambios en la base de datos en este bloque.
- Archivos de 200 líneas como mucho. `free -h` antes de las pruebas (parar por debajo de 4 GB disponibles); pruebas por paquete con `--maxWorkers=2`.
- Arin no toca la terminal. Se le pide una cosa cada vez, en una frase.

## Review Focus

1. **Se pide reiniciar la base de datos por su identificador y no por su nombre.** Docker acepta las dos cosas, así que mirar solo el texto recibido no basta. Debe negarse. → Paso 5, tarea 5.3.
2. **Una pieza de Vigía lleva por error la etiqueta `vigia.manageable`.** Debe seguir intocable. → Paso 5, tarea 5.3.
3. **Se restaura una copia que no trae `jobs.db`.** Hoy falla, también en una instalación de otra persona. Debe salir bien. → Paso 4, tarea 4.1.
4. **job-ops guarda una oferta nueva entre la copia y el borrado.** No se puede perder. → Paso 3, tarea 3.2.
5. **El ensayo se lanza con cambios sin guardar.** El servidor llevaría una versión que no está en ningún commit. Debe negarse. → Paso 6, tarea 6.2.

## Preparación de cada ventana

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"
VIGIA_SSH=…    # usuario@dirección: está en la nota final de «CONTINUAR AQUÍ»
VIGIA_SUDO=…   # archivo de la clave sudo: está en la misma nota

# Ejecuta una orden como administrador en el servidor. La clave entra por la entrada estándar.
srv() { ssh -o BatchMode=yes "$VIGIA_SSH" "sudo -S -p '' bash -c $(printf %q "$1")" < "$VIGIA_SUDO"; }
# Una consulta a la base de Vigía.
vsql() { srv "docker exec vigia-db-1 psql -U vigia -d vigia -tAc $(printf %q "$1")"; }
```

`srv` se probó el 2026-12-16. Las funciones no duran entre llamadas: se vuelven a definir en cada una. Antes de cada `vsql`, mirar el nombre de las columnas en `packages/db/src/schema/`: una consulta mal escrita crea un problema nuevo en el panel.

---

## Paso 1 de 7 — Pruebas rápidas

Opus, esfuerzo medio · `superpowers:executing-plans` · Depende de: nada.

### Task 1.1: Rama del bloque

- [ ] `git status --short` enseña solo los dos archivos ajenos sin seguimiento.
- [ ] `git switch -c v2/bloque-1-limpieza`

### Task 1.2: Hora, borrado de medidas y batería (solo mirar)

- [ ] **Hora.** `srv 'timedatectl show -p NTPSynchronized --value; chronyc -n authdata; journalctl -t chronyd --since "3 days ago" --no-pager | grep -c "Could not connect"'`
  Esperado: `yes`, fuentes con modo `NTS` y `0`. Si el último número no es 0: buscar la causa con `superpowers:systematic-debugging` antes de seguir.
- [ ] **Códigos de 6 cifras.** La hora del servidor y la de este ordenador difieren en menos de 2 segundos: `date +%s; srv 'date +%s'`.
- [ ] **Medidas antiguas.** `vsql "select state, completed_on from pgboss.job where name = 'cleanup' order by created_on desc limit 3"`
  Esperado: `completed` en las tres y la última de hoy o de ayer.
- [ ] **Batería.** `srv 'ls /sys/class/power_supply/BAT0/ | grep -i -E "threshold|limit|behaviour" || echo NO-ADMITE; dmesg | grep -i -E "battery.*(threshold|charge control)" | head -3'`
  Esperado: `NO-ADMITE`. Entonces no se hace nada y se apunta. Si aparece `charge_control_end_threshold`: escribir `80` con un servicio pequeño de systemd en `infra/host/battery/` que lo repita al arrancar, reiniciar y comprobar que sigue en `80`.
- [ ] Tachar en `docs/IDEAS.md` (local) las notas de la hora y de la batería, con el resultado.

### Task 1.3: El enlace a Claude

- [ ] Crear en la carpeta temporal `prueba-enlace.html` con un solo enlace: `claude-cli://open?repo=ariinromeror%2Fvigia&q=%2Freparar%20problema%20prueba`.
- [ ] **Prueba de Claude:** `xdg-open 'claude-cli://open?repo=ariinromeror%2Fvigia&q=%2Freparar%20problema%20prueba'`
  Esperado: se abre una terminal con Claude Code en la carpeta del proyecto y el texto `/reparar problema prueba` escrito y **sin enviar**.
- [ ] **Prueba de Arin:** `google-chrome prueba-enlace.html`. Pedir: «Pulsa el enlace y dime si se abre una terminal con un texto escrito». Comprobar los tres puntos: se abre, está en la carpeta correcta y no se envía solo.
- [ ] Apuntar el resultado. Si falla, la salida ya está decidida: «Copiar texto».

### Task 1.4: Cara o huella en el iPhone

Página suelta, servida un rato por el propio panel. Solo se llega por la red privada. Nada de esto va al repositorio.

- [ ] Escribir en la carpeta temporal `index.html`, con todo dentro (menos de 60 líneas, en español), dos botones y una línea de resultado:
  - «1. Dar de alta» → `navigator.credentials.create` con `rp.id = location.hostname`, usuario `prueba`, `challenge` y `user.id` al azar, algoritmos `-7` y `-257`, `residentKey: 'required'`, `userVerification: 'required'`.
  - «2. Entrar» → `navigator.credentials.get` con el mismo `rpId`, `userVerification: 'required'` y sin lista de llaves.
  - Resultado: «Bien. Cara o huella comprobada: sí/no». El sí/no sale del bit `0x04` del byte 32 de los datos del autenticador (`getAuthenticatorData()` en el alta, `response.authenticatorData` al entrar). Si falla, enseña `error.name`.
- [ ] Guardar la huella de partida: `srv 'sha256sum /opt/vigia/Caddyfile'`.
- [ ] Copiar la página a `/opt/vigia/certs/passkey-check/index.html` (carpeta 755, archivo 644; Caddy ya ve `certs` en solo lectura).
- [ ] `srv 'cp -p /opt/vigia/Caddyfile /root/Caddyfile.antes'` y añadir **escribiendo dentro del mismo archivo** (no sustituyéndolo, porque está montado por archivo), justo antes del último `handle {`:

```
	handle_path /passkey-check/* {
		root * /certs/passkey-check
		file_server
	}
```

- [ ] Validar antes de reiniciar: `srv 'docker exec vigia-caddy-1 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile'` → `Valid configuration`. Si no, devolver el archivo y parar.
- [ ] `srv 'docker restart vigia-caddy-1'` y `curl -s -o /dev/null -w '%{http_code}' https://<dominio del panel>/passkey-check/` → `200`.
- [ ] **Arin, en el iPhone, de una en una:** abrir la dirección en Safari; pulsar «1. Dar de alta»; pulsar «2. Entrar»; decir qué pone. Esperado: «Bien. Cara o huella comprobada: sí» las dos veces.
- [ ] **Arin:** borrar la llave de prueba en la app Contraseñas del iPhone.
- [ ] **Deshacer:** devolver el contenido de `/root/Caddyfile.antes` dentro del mismo archivo, borrar `/opt/vigia/certs/passkey-check` y `/root/Caddyfile.antes`, reiniciar Caddy.
- [ ] **Comprobar que quedó igual:** la huella del `Caddyfile` es la de partida y la dirección de prueba ya no enseña la página.

### Task 1.5: Apuntar y guardar

- [ ] Añadir al final del mapa una sección «Resultados de las pruebas rápidas» con cuatro filas (enlace, cara o huella, hora y medidas, batería) y qué decide cada una para los Bloques 4 y 6.
- [ ] Cierre del paso y `git commit -m "docs: v2 quick checks results (block 1 step 1)"` con los archivos por ruta.

---

## Paso 2 de 7 — Copiar job-ops

Opus, esfuerzo medio · `superpowers:executing-plans` · Depende de: Paso 1. En el servidor solo se lee; lo único que se escribe es una carpeta temporal de `/root`.

Destino, con permisos 700: `~/privado/job-ops-servidor/` (no existe el 2026-12-16).

| Dentro | Qué es |
|---|---|
| `original/` | La copia intacta, en solo lectura |
| `data/`, `.env` | La copia que abre Arin |
| `compose.yml` | Para abrirla en el puerto 3006 |

### Task 2.1: Copiar

- [ ] Comprobar que el destino no existe y que hay sitio (`df -h ~`). Guardar el estado de las dos carpetas que no se tocan: `sudo find <las dos> -type f -printf '%p %s %T@\n' | sort > antes.txt` (en la carpeta temporal).
- [ ] Comprobar que los dos volúmenes siguen vacíos: `srv 'find /var/lib/docker/volumes/job-ops_codex-home/_data /var/lib/docker/volumes/job-ops_tectonic-cache/_data -type f | wc -l'` → `0`. Si no, añadirlos al `tar`.
- [ ] Copia en caliente de la base, con la función de copia de SQLite y no copiando el archivo:

```bash
srv 'set -e; umask 077; rm -rf /root/job-ops-copia; mkdir /root/job-ops-copia; cd /root/job-ops-copia
python3 -c "
import sqlite3
src = sqlite3.connect(\"file:/home/arin/job-ops/data/jobs.db?mode=ro\", uri=True)
dst = sqlite3.connect(\"jobs.db\")
src.backup(dst)
print(dst.execute(\"pragma integrity_check\").fetchone()[0])"
tar -C /home/arin/job-ops -cf resto.tar --exclude="data/jobs.db*" data .env docker-compose.yml compose.override.yml
sha256sum jobs.db resto.tar'
```

  Esperado: `ok` y dos huellas.
- [ ] Traer los dos archivos con `srv 'cat /root/job-ops-copia/<archivo>' > <archivo>` y comparar las huellas: iguales.
- [ ] Montar `original/` (resto + `data/jobs.db`), copiarlo a `data/` y `.env`, y dejar `original/` sin permiso de escritura.

### Task 2.2: Comparar

- [ ] `contar.py` en la carpeta temporal: abre una base e imprime `tabla filas` de **todas** las tablas, en orden. La copia se abre con `?immutable=1`; la del servidor, con `?mode=ro`, porque `immutable` se salta lo último escrito (el archivo `-wal`).
- [ ] Ejecutarlo en el servidor (sobre la base viva) y en `original/data/jobs.db`. `diff` vacío. Referencia del 2026-12-16: `jobs 472`, `design_resume_documents 1`, `settings 25`.
- [ ] Comparar el resto por huella: `find data -type f ! -name 'jobs.db*' -exec sha256sum {} + | sort` en los dos lados, `diff` vacío.

### Task 2.3: Abrir la copia

- [ ] `compose.yml` con `name: job-ops-servidor` (así no comparte volúmenes con el otro), contenedor `job-ops-servidor`, la **misma imagen por digest** que `infra/apps/job-ops/compose.override.yml` (ya está descargada), puerto `127.0.0.1:3006:3001`, `restart: unless-stopped`, `./data:/app/data`, dos volúmenes propios para `/app/codex-home` y `/root/.cache/Tectonic`, `env_file: ./.env` y las cuatro variables del compose del servidor (`NODE_ENV`, `PORT`, `PYTHON_PATH`, `CODEX_HOME`).
- [ ] `sudo docker compose --project-directory ~/privado/job-ops-servidor up -d` y esperar a `healthy`. `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3006/` → `200`.
- [ ] El otro job-ops sigue en marcha en el 3005, y `sudo find …` de las dos carpetas da lo mismo que `antes.txt` (salvo archivos que escriba ese otro job-ops por su cuenta: mirar cuáles).
- [ ] **Arin:** «Abre http://localhost:3006, entra con tu usuario de siempre y dime si ves tus ofertas y tu currículum. El del puerto 3005 es otro, vacío.»

### Task 2.4: Guardar

- [ ] Borrar `/root/job-ops-copia` del servidor. No queda nada de la copia en la carpeta temporal.
- [ ] Cierre del paso y `git commit -m "docs: learning notes for v2 block 1 step 2"`.

---

## Paso 3 de 7 — Quitar job-ops del servidor

Opus, esfuerzo alto · `superpowers:executing-plans` · Depende de: Paso 2, con Arin diciendo que su copia está bien.

### Task 3.1: El sí

- [ ] Preguntar en una frase: «¿Borro job-ops del servidor? Tu copia está en este ordenador y ya la abriste». Sin un sí claro, el paso termina aquí.

### Task 3.2: Última comparación, con job-ops parado

- [ ] Avisar a Arin: «Te llegará un aviso de que job-ops se ha caído. Es normal».
- [ ] `srv 'docker stop job-ops'` y repetir la tarea 2.2 contra `original/`. `diff` vacío, salvo `data/visa-sponsors/`: son listas públicas que job-ops descarga cada noche, no datos de Arin, y que cambien no cuenta como diferencia.
- [ ] Si hay otras diferencias: repetir las tareas 2.1 a 2.3, que Arin la mire otra vez, y solo entonces seguir.

### Task 3.3: Fuera de las copias nocturnas

- [ ] `srv 'cp -p /opt/vigia/.env /opt/vigia/.env.before-jobops-removal; install -d -m 755 /var/lib/vigia/no-jobops; sed -i "s|^VIGIA_JOBOPS_DATA_DIR=.*|VIGIA_JOBOPS_DATA_DIR=/var/lib/vigia/no-jobops|" /opt/vigia/.env; grep -c "^VIGIA_JOBOPS_DATA_DIR=/var/lib/vigia/no-jobops$" /opt/vigia/.env'` → `1`. La línea **no se quita**: `v1.0.0` la exige, y hace falta para poder volver atrás.
- [ ] `srv 'systemctl start vigia-backup.service; systemctl show vigia-backup.service -p Result --value'` → `success`.
- [ ] `vsql "select status, offsite, items from backup_runs order by started_at desc limit 1"` → `ok|t|` con `"sqlite": false`.

### Task 3.4: Borrar

- [ ] Mirar antes de borrar: `srv 'docker ps -a --filter name=job-ops; docker volume ls -q | grep job-ops; ls /home/arin/job-ops'`. Solo debe salir lo conocido.
- [ ] `srv 'cd /home/arin/job-ops && docker compose down && docker volume rm job-ops_codex-home job-ops_tectonic-cache && cd / && rm -rf /home/arin/job-ops'`
- [ ] Imagen de job-ops (8,9 GB), por el digest del Paso 2: `srv 'docker image rm ghcr.io/dakheera47/job-ops@sha256:<digest>'`.
- [ ] Resto viejo: `srv 'docker inspect vigia-test-app-1 --format "{{json .Mounts}}"'` → `[]`; después `srv 'docker rm -f vigia-test-app-1 && docker image rm traefik/whoami:v1.12.0'`.

### Task 3.5: Cerrar la entrada de la red

- [ ] **Arin:** abrir la consola de Tailscale, «Access controls», y borrar `tcp:3005` de la línea de puertos. Debe quedar `"ip": ["tcp:22", "tcp:443"]`, como en `infra/tailscale/policy.hujson`. Guardar.
- [ ] Comprobar lo que aplica el servidor:

```bash
srv 'tailscale debug netmap' | python3 -c '
import json, sys
for rule in json.load(sys.stdin).get("PacketFilter") or []:
    print(sorted({d["Ports"]["First"] for d in rule.get("Dsts") or []}))'
```

  Esperado: `[22, 443]` (antes: `[22, 443, 3005]`).

### Task 3.6: Comprobar y guardar

- [ ] `srv 'docker ps --format "{{.Names}}"; ss -ltn | grep -c ":3005" || true; df -h / | tail -1; free -m | sed -n 2p; vigia check'`
  Esperado: solo las seis piezas `vigia-*` en marcha (las cinco y `sample-app`), `0`, más disco y más memoria libre que antes, y Vigía en `v1.0.0`.
- [ ] Apuntar en la bitácora la memoria y el disco de antes y de después, y qué noche caduca la última copia que aún lleva job-ops (14 días en el servidor; fuera, lo que marque el cubo).
- [ ] Cierre del paso y `git commit -m "docs: learning notes for v2 block 1 step 3"`.

---

## Paso 4 de 7 — Quitar job-ops del código

Sonnet, esfuerzo alto · `superpowers:test-driven-development` · Depende de: Paso 3.

### Task 4.1: El programa de copias

**Files:**
- Modify: `apps/backup/src/config.ts`, `apps/backup/src/commands/run.ts`, `apps/backup/src/commands/restore-test.ts`, `apps/backup/src/errors.ts`, `apps/backup/src/test-support/fakes.ts`
- Delete: `apps/backup/src/dump/sqlite-copy.ts`, `sqlite-copy.test.ts`, `sqlite-count.ts`
- Test: `apps/backup/src/config.test.ts`, `commands/run.test.ts`, `commands/restore-test.test.ts`

**Interfaces:** `BackupConfig` pierde `jobopsDataDir` y `codexHomeDir`; `BackupErrorCode` pierde `BACKUP_SQLITE_FAILED`; `backup_runs.items` pasa a ser `{ postgres: true }`; las comprobaciones de restauración pierden `jobsDbRows`.

- [ ] **Pruebas primero:**
  - `config.test.ts`: quitar `JOBOPS_DATA_DIR` del `env` base; prueba nueva `an old .env that still has JOBOPS_DATA_DIR loads the same`.
  - `run.test.ts`: quitar los datos de `jobops` del `beforeEach` y las pruebas de `codex-home` y de `jobs.db` ausente. En `run writes ok row…`: `expect(row?.items).toEqual({ postgres: true })` y los argumentos de `tar` contienen `vigia.dump` y no contienen `jobs.db`.
  - `restore-test.test.ts`: la herramienta falsa de `tar` ya no deja nada; `expect(row?.checks).not.toHaveProperty('jobsDbRows')`. Prueba nueva `an old copy that still brings jobs.db restores the same`: `tar` deja un `jobs.db` cualquiera y el resultado es `ok`.
- [ ] `pnpm --filter @vigia/backup test --maxWorkers=2` → falla en las pruebas cambiadas (la principal: `restored jobs.db unreadable`).
- [ ] Quitar el código de job-ops de los archivos de arriba. No queda ningún comentario sobre él.
- [ ] `pnpm --filter @vigia/backup test --maxWorkers=2` → todo en verde. `pnpm typecheck && pnpm lint` → sin avisos.

### Task 4.2: Compose e instalador

**Files:**
- Modify: `infra/compose/docker-compose.yml` (servicio `backup`: variable, volumen y comentarios), `infra/compose/.env.example`, `infra/compose/audit-exceptions.txt`, `infra/install/lib/secrets.sh` (líneas 6, 30 y 41), `infra/compose/tests/measure-usage.bats` (`job-ops-1` → `other-app-1`)
- Delete: `infra/apps/job-ops/compose.override.yml`
- Test: `infra/install/tests/secrets.bats`, `infra/install/tests/update.bats`

- [ ] **Pruebas primero:**
  - `secrets.bats`: en `env file holds the settings…`, cambiar las dos comprobaciones de job-ops por: `run grep -c JOBOPS "$ENV_FILE"` da `0` y `[ ! -e "$VIGIA_STATE_DIR/no-jobops" ]`.
  - `update.bats`: prueba nueva `update keeps VIGIA_JOBOPS_DATA_DIR from an old .env, so going back to v1.0.0 still works`: tras `run_update`, `[ "$(env_of VIGIA_JOBOPS_DATA_DIR)" = old-VIGIA_JOBOPS_DATA_DIR ]`. En `update-helper.bash` se queda en `OLD_KEYS`, con un comentario que diga por qué.
- [ ] `bats infra/install/tests infra/compose/tests` → falla `secrets.bats`.
- [ ] Quitar job-ops de los archivos de arriba.
- [ ] `bats infra/install/tests infra/compose/tests` → todo `ok`. `shellcheck -x infra/install/lib/*.sh` → limpio. `bash infra/compose/test-compose.sh` → `all rules pass`.
- [ ] El servicio de copias solo monta su carpeta: `docker compose -f infra/compose/docker-compose.yml --env-file infra/compose/.env.example --profile backup config --format json | jq '.services.backup.volumes | length'` → `1`.

### Task 4.3: Documentos

- [ ] `docs/adr/0011-backups.md`: apartado final «Update (v2)»: job-ops se retiró, la copia es solo la base de Vigía, y una copia vieja con `jobs.db` aún se restaura. El texto antiguo no se reescribe, salvo los pasos 3 y 5 de «How to restore».
- [ ] `docs/v1-success-metrics.md`, apartado 3: job-ops se retiró en el Bloque 1 de la v2, era la única app real, y la cuenta de cuatro semanas con apps reales vuelve a empezar cuando se suban los repositorios de Arin. No se cambian los datos ya escritos.
- [ ] `docs/seguridad/modelo-amenazas.md` (líneas 17, 44, 84, 85, 86 y 137) y `docs/seguridad/escaneo-externo.md` (29 y 31): quitar job-ops y el puerto 3005, con lo visto en vivo en el Paso 3.
- [ ] `docs/DESPLIEGUE.md` (línea 32): fuera. `docs/video/guion.md`, escena 5: `sample-app` en lugar de `job-ops` (posible desde el Paso 5). `docs/seguridad/emergencia.md` (local), línea 67: fuera.
- [ ] No se tocan `docs/medicion/consumo.md` ni `docs/seguridad/blindaje.md`: son medidas con fecha.
- [ ] `git grep -n -i "jobops\|job-ops" -- apps packages infra` → solo `infra/install/tests/` (el `.env` viejo de prueba).
- [ ] Cierre del paso y `git commit -m "feat: backups and installer without job-ops (block 1 step 4)"`.

---

## Paso 5 de 7 — Proteger por lista

Opus, esfuerzo alto · `superpowers:test-driven-development` · Depende de: Paso 1.

### Task 5.1: Una sola lista, en shared

**Files:** Create `packages/shared/src/panel-containers.ts` y `panel-containers.test.ts`. Modify `packages/shared/src/index.ts`.

**Interfaces (Produces):**

```ts
/** Services of the Vigía stack nobody can restart, stop or start from the panel. */
export const PANEL_SERVICES = ['api', 'worker', 'gatekeeper', 'db', 'caddy'] as const;
/** Name of the Compose project of the Vigía stack. */
export const PANEL_PROJECT = 'vigia';
/** True for a container of the panel itself, by its name (vigia-api, vigia-api-1, vigia_db_1, caddy). Ignores case. */
export function isPanelContainer(name: string): boolean;
```

- [ ] **Prueba:**
  - `true`: `vigia-api`, `vigia-api-1`, `vigia_db_1`, `vigia-worker-1`, `vigia-gatekeeper-1`, `vigia-caddy-1`, `caddy`, `VIGIA-DB-1`.
  - `false`: `vigia-sample-app-1`, `vigia-traffic-sim-run-ab12`, `vigia-api-docs`, `my-vigia-api`, `caddy2`, `db`, `''`.
- [ ] `pnpm exec vitest run packages/shared/src/panel-containers.test.ts --maxWorkers=2` → falla (no existe). Escribirla y repetir → verde.

### Task 5.2: La API

**Files:** Delete `apps/api/src/actions/action-guard.ts` y `action-guard.test.ts` (la lista vive ya en un solo sitio). Modify `apps/api/src/actions/run-action.ts` (líneas 7 y 95). Test `run-action.test.ts`.

**Interfaces (Consumes):** `isPanelContainer` de `@vigia/shared`.

- [ ] **Prueba:** en `vigia containers are not allowed`, la lista pasa a `['vigia-api-1', 'vigia-worker-1', 'vigia-gatekeeper-1', 'vigia-db-1', 'vigia-caddy-1', 'caddy']`. Prueba nueva `the sample app of the stack can be restarted`: `run('vigia-sample-app-1', good())` devuelve `{ app: 'vigia-sample-app-1', action: 'restart', ok: true }` y `kit.calls` tiene una llamada.
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2 src/actions` → falla la prueba nueva con `ACTION_NOT_ALLOWED`. Cambiar el código → verde.

### Task 5.3: El portero

La comprobación de la API mira el texto recibido. El portero mira el contenedor de verdad, porque Docker también acepta un identificador.

**Files:** Create `apps/gatekeeper/src/docker/panel-guard.ts`, `panel-guard.test.ts` y las muestras `apps/gatekeeper/src/test/fixtures/docker/inspect-sample-app.json` e `inspect-vigia-db.json`. Modify `app-actions.ts`, `app-info.ts`. Test `app-actions.test.ts`, `list-apps.test.ts`.

**Interfaces:**

```ts
/** True when the inspected container is a piece of the panel: by its real name, or by its Compose labels. */
export function isPanelPiece(inspect: InspectResult): boolean;
```

Por etiquetas: `com.docker.compose.project` es `PANEL_PROJECT` y `com.docker.compose.service` está en `PANEL_SERVICES`. `act()` lo comprueba **antes** que la etiqueta `vigia.manageable` y lanza `GK_NOT_MANAGEABLE` con el texto `app <name> is part of the panel` (mismo código, para que la API lo siga traduciendo). `appInfoFromInspect` devuelve `manageable: false` para una pieza del panel, y así la web no enseña botones.

Muestras: `inspect-sample-app.json` con `Name: "/vigia-sample-app-1"`, proyecto `vigia`, servicio `sample-app` y `vigia.manageable: "true"`. `inspect-vigia-db.json` con `Name: "/vigia-db-1"`, proyecto `vigia`, servicio `db` y `vigia.manageable: "true"` **puesta por error**.

- [ ] **Pruebas:**
  - `panel-guard.test.ts`: pieza por nombre sin etiquetas; pieza por etiquetas con otro nombre; `sample-app` no lo es; otro proyecto con un servicio `db` no lo es; sin nombre ni etiquetas no lo es.
  - `app-actions.test.ts`: las pruebas que reinician `vigia-api` pasan a usar `vigia-sample-app-1`. Nuevas: `a panel piece is refused even with the manageable label` (las tres acciones sobre `vigia-db-1` → `GK_NOT_MANAGEABLE`) y `a panel piece asked by its container id is refused` (se pide `0a1b2c3d4e5f`, Docker contesta con `inspect-vigia-db.json` → `GK_NOT_MANAGEABLE`). En las dos, `fake.calls` contiene solo el `GET`: nunca un `POST`.
  - `list-apps.test.ts`: `manageable` de `vigia-api`, `vigia-worker` y `postgres` pasa a `[false, false, false]`; prueba nueva con una lista que contiene `sample-app` → `true`.
- [ ] `pnpm --filter @vigia/gatekeeper test --maxWorkers=2` → fallan las nuevas. Escribir el código → verde, con las de `handlers` incluidas.

### Task 5.4: Que conste

- [ ] `docs/adr/0015-panel-protection-list.md` (inglés, una página): antes un prefijo, ahora una lista; por qué se mira dos veces; qué hay que cambiar si nace otra pieza.
- [ ] `docs/seguridad/modelo-amenazas.md`: fila con la amenaza «alguien pide parar una pieza del panel», lo que la frena y la prueba.
- [ ] Tachar en `docs/IDEAS.md` (local) la nota de `isProtectedApp`.
- [ ] `pnpm typecheck && pnpm lint` limpios. Cierre del paso y `git commit -m "feat: protect the panel pieces by list, in the API and the gatekeeper (block 1 step 5)"`.

---

## Paso 6 de 7 — Ensayo en el servidor

Opus, esfuerzo alto · `superpowers:test-driven-development` y `code-review` · Depende de: Pasos 4 y 5.

### Task 6.1: `vigia update` respeta las imágenes que ya están

**Files:** Modify `infra/install/lib/update.sh` (`pull_release_images`). Test `infra/install/tests/update.bats`.

- [ ] **Prueba:** `update does not download images the server already has`: la línea `pull` del registro contiene `pull --quiet --policy missing`.
- [ ] `bats infra/install/tests/update.bats` → falla. Añadir `--policy missing` → verde, también «failed pull stops before touching…».
- [ ] Confirmar en las notas de Docker Compose que `pull --policy` existe en la versión mínima que pide el instalador (2.24, `lib/preflight.sh:69`). Si no, subir el mínimo con su prueba.

### Task 6.2: La herramienta de ensayo

**Files:** Create `infra/install/rehearse.sh` y `infra/install/tests/rehearse.bats`.

**Interfaces:** `rehearse.sh <carpeta-de-salida>`, en el ordenador de Arin. Deja `images.tar`, `vigia-bundle.tar.gz`, `SHA256SUMS` e `install.sh`. Versión: `v0.0.0-dev.<sha7>`. Imágenes: `ghcr.io/ariinromeror/<imagen>:<sha7>`, construidas con los mismos seis Dockerfile que `.github/workflows/ci.yml`. No sube nada. Enganche de prueba: `VIGIA_REPO_DIR`.

Orden: comprobar que no hay cambios sin guardar (`git status --porcelain --untracked-files=no` vacío) → construir las seis, una a una → `docker save -o` de las seis → `make-bundle.sh <sha7> v0.0.0-dev.<sha7> <salida>` sin `--digests`.

Errores con nombre: `REHEARSE_USAGE`, `REHEARSE_DIRTY_TREE`, `REHEARSE_BUILD_FAILED` (dice qué imagen), `REHEARSE_SAVE_FAILED`.

- [ ] **Pruebas** (con el `docker` falso de `tests/stubs` y un repositorio git temporal):
  - `refuses a tree with changes that are not committed`: sale con error, `REHEARSE_DIRTY_TREE`, y el registro no contiene `docker build`.
  - `files that git does not follow do not stop it`.
  - `builds the six images with the short sha and saves them`: seis líneas `build` con `:<sha7>`, una `save` con las seis, y ninguna línea `push`.
  - `the bundle carries the rehearsal version`: `VERSION` es `v0.0.0-dev.<sha7>`, `IMAGE_TAG` es `<sha7>`.
  - `a failed build names the image and writes no bundle` (variable nueva `STUB_BUILD_FAIL` en el `docker` falso).
- [ ] `bats infra/install/tests/rehearse.bats` → falla; escribir el script → verde. `shellcheck -x infra/install/*.sh` limpio.
- [ ] `docs/DESPLIEGUE.md`: apartado corto «Rehearse a version before publishing it».
- [ ] `git commit -m "feat: rehearse a version on the server before publishing it (block 1 step 6)"`

### Task 6.3: Revisión y suite completa

- [ ] `code-review` (nivel medio) sobre la rama. Se arregla lo que sea verdad.
- [ ] `free -h` (4 GB o más) y, sola y sin agentes: `pnpm exec vitest run --coverage --maxWorkers=2`. Esperado: 0 fallos y las zonas de seguridad por encima del 80 %. Después `bats infra/install/tests infra/compose/tests`, `pnpm --filter @vigia/web build` y `pnpm e2e`.
- [ ] Guardar los arreglos en un commit local.

### Task 6.4: En el servidor real

- [ ] Copia de seguridad antes de nada: `srv 'systemctl start vigia-backup.service; systemctl show vigia-backup.service -p Result --value'` → `success`.
- [ ] Construir: `sudo bash infra/install/rehearse.sh <carpeta temporal>/ensayo` (Docker pide administrador en este ordenador).
- [ ] Llevar los archivos al servidor con `scp` a una carpeta nueva del usuario y cargar: `srv 'docker load -i <carpeta>/images.tar'` → seis líneas `Loaded image`.
- [ ] Actualizar con las piezas **nuevas**, porque las instaladas aún no respetan las imágenes que ya están:

```bash
srv 'cd <carpeta> && mkdir paquete && tar -xzf vigia-bundle.tar.gz -C paquete \
  && VIGIA_LIB_DIR="$PWD/paquete/lib" bash paquete/vigia update --bundle "$PWD/vigia-bundle.tar.gz"'
```

  Esperado: `Vigia is now on v0.0.0-dev.<sha7>`. Si falla, vuelve sola a `v1.0.0`: leer el error, arreglar y repetir.
- [ ] **Copias nuevas:** lanzar la copia y `vsql "select status, offsite, items from backup_runs order by started_at desc limit 1"` → `ok|t|{"postgres": true}`.
- [ ] **Restaurar:** `infra/compose/restore-test.sh` como dice su cabecera (la llave entra por la entrada estándar, sin mostrarse). `vsql "select status, checks from restore_tests order by at desc limit 1"` → `ok`, sin `jobsDbRows`.
- [ ] **Arin:** entrar en el panel, Apps, `vigia-sample-app-1`, «Reiniciar», y escribir su código. Esperado: reinicia, y sale en la línea de tiempo y en la auditoría.
- [ ] **Lo que no se puede:** la página de `vigia-db-1` no enseña botones.
- [ ] `srv 'bash <carpeta con audit-containers.sh>/audit-containers.sh'` → `all containers pass`.
- [ ] Borrar del servidor la carpeta del ensayo. El servidor se queda en la versión de ensayo hasta el Paso 7.
- [ ] Cierre del paso.

---

## Paso 7 de 7 — Cierre

Opus, esfuerzo alto · `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion` · Depende de: Paso 6.

### Task 7.1: Un solo commit

- [ ] Escribir antes la sección de `APRENDIZAJE.md` de este paso, para que vaya dentro del commit del bloque. Guardarla en la rama.
- [ ] `git status --short` enseña solo los dos ajenos. `git fetch origin` y `git merge origin/main` en la rama (lo normal: «Already up to date»; si trae cambios, repetir la suite del Paso 6).
- [ ] Nada se pierde al mover `main`: `git merge-base --is-ancestor main v2/bloque-1-limpieza && echo DENTRO` → `DENTRO`.
- [ ] Juntar:

```bash
git switch main
git reset --hard origin/main      # los documentos guardados en main ya están dentro de la rama
git merge --squash v2/bloque-1-limpieza
git commit -m "feat: v2 block 1, clean server, panel protected by list and release rehearsal"
[ "$(git rev-parse main^{tree})" = "$(git rev-parse v2/bloque-1-limpieza^{tree})" ] && echo IDENTICO
```

  Esperado: `IDENTICO`, y `git log origin/main..main --oneline` enseña **un** commit.
- [ ] Repaso de lo que se va a publicar: `gitleaks git --redact .` sin fugas; búsqueda de IP, correos y dominio privado en `git diff origin/main..main`, vacía; el mensaje no menciona a Claude.

### Task 7.2: Subir y publicar

- [ ] Preguntar: «¿Subo el Bloque 1 a GitHub y lo publico?». Sin un sí, parar aquí: todo queda guardado en este ordenador.
- [ ] `git push origin main` y esperar el CI en verde (`check`, `gitleaks`, `e2e`, `images`). Si falla algo, arreglarlo en un commit nuevo y decirle a Arin que habrá dos en vez de uno.
- [ ] `git tag -a v2.0.0-beta.1 -m v2.0.0-beta.1 && git push origin v2.0.0-beta.1`. Esperar `Release` en verde y comprobar que sale como «prerelease» y que la última versión estable sigue siendo `v1.0.0`.

### Task 7.3: El servidor

- [ ] `srv 'vigia update v2.0.0-beta.1 && vigia check'` → `Release: v2.0.0-beta.1`, contenedores sanos.
- [ ] El panel y `/api/health` responden `200`; siguen entrando medidas: `vsql "select max(minute) from host_metric_minutes"` es de hace menos de 3 minutos.
- [ ] **Vuelta atrás, por si hiciera falta:** `sudo vigia update v1.0.0`. En este bloque no cambia la base y el `.env` conserva la línea que `v1.0.0` necesita.

### Task 7.4: Cerrar

- [ ] Con `IDENTICO` comprobado y la subida hecha: `git branch -D v2/bloque-1-limpieza`.
- [ ] `srv 'rm /opt/vigia/.env.before-jobops-removal'`: es una copia con secretos y ya no hace falta.
- [ ] Borrar las imágenes del ensayo en el ordenador de Arin (`ghcr.io/ariinromeror/vigia-*:<sha7>`), por su etiqueta exacta.
- [ ] Bitácora (bloque cerrado, versión desplegada y cómo volver), nota final de «CONTINUAR AQUÍ» al día (versión, sin job-ops) y el prompt de «V2 · Bloque 2 · Paso 1 de 7» con su apartado «SERVIDOR Y SEGURIDAD».

---

## Qué cubre del diseño

| Diseño | Dónde |
|---|---|
| §9 job-ops, orden 1 a 5 | 2.1 y 2.2 · 2.3 · 3.1 a 3.4 y Paso 4 · 3.6 · 3.5 |
| §9 consecuencia en las metas de la v1 | 4.3 |
| §9 `vigia-test-app-1` | 3.4 |
| §9 hora, medidas antiguas, batería | 1.2 |
| §4 protección por lista en la API y en el portero | 5.1 a 5.3 |
| §13 el enlace se prueba antes del Bloque 6 | 1.3 |
| §7 la cara o huella se prueba primero en el iPhone | 1.4 |
