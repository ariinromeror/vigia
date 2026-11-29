# Bloque 1 — Blindaje del servidor · Plan detallado

> **Para quien ejecuta:** un paso = una ventana. Lee siempre «Cómo se ejecutan los comandos con sudo», «Reglas de todos los pasos» y **solo** tu paso. Skill para ejecutar: `superpowers:executing-plans`; para cerrar: `superpowers:verification-before-completion`. Los pasos usan casillas (`- [ ]`).

**Objetivo:** dejar el portátil-servidor cerrado como una caja fuerte, funcionando con la tapa cerrada, con `ssh homelab` por Tailscale, Docker listo, cuentas protegidas, repo en GitHub con gitleaks y hoja de emergencia.

**Arquitectura:** el código y los scripts viven en el Mint (repo). Al servidor solo se copian los scripts de `infra/blindaje/`. Cada cambio del sistema es un script que se puede repetir sin romper nada; cada punto tiene su comprobación en `checklist.sh`, que se escribe **antes** del script (primero falla, después pasa).

**Tecnología:** Bash (`set -euo pipefail`), shellcheck, bats (pruebas), gitleaks, OpenSSH, Tailscale, UFW + iptables (`DOCKER-USER`), unattended-upgrades, fail2ban, AppArmor, Docker Engine oficial, Lynis, GitHub (`gh`).

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (§5, F0, §9.5 A–F, §14) y el mapa `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md` (Bloque 1).

**Pasos:** 12. Este documento es el Paso 1.

---

## Cómo se ejecutan los comandos con sudo (decidido por Arin, 2026-11-29)

Claude **nunca** ve ni pide la contraseña de `sudo` ni la frase de paso de la llave. Vale para este bloque y los siguientes.

1. **Claude escribe el script** en el repo: `infra/blindaje/NN-nombre.sh` (NN = número del paso). Usa `lib.sh`, se puede repetir, guarda copia de cada archivo que cambia (`archivo.vigia-bak`), valida antes de aplicar y escribe todo lo que hace en `~/blindaje/logs/NN-nombre.log` (dueño: el usuario de Arin, para que Claude lo lea sin sudo).
2. **Claude lo copia al servidor** (sin sudo): `scp infra/blindaje/lib.sh infra/blindaje/NN-nombre.sh homelab:blindaje/`
3. **Arin lo lanza** en una terminal del Mint (la de VS Code o cualquiera, **no** en el chat de Claude) y escribe su contraseña:
   `ssh -t homelab "sudo bash ~/blindaje/NN-nombre.sh"`
4. **Claude comprueba** sin sudo: lee el log (`ssh homelab "cat ~/blindaje/logs/NN-nombre.log"`) y lanza las comprobaciones.

**Excepciones:**
- Antes de que exista `ssh homelab` (Paso 2), Arin teclea en el propio portátil.
- `sudo` en el Mint (instalar programas): Claude da la línea y Arin la pega en su terminal.
- Comandos cuya salida trae secretos (`tailscale lock init`, códigos de recuperación): los lanza Arin en su terminal, **sin log**, y la salida va a papel, nunca al chat.
- Si un comando de Claude pide contraseña, se cancela y se convierte en script.

**Quién teclea** (se usa en cada paso):
- **[Portátil]** Arin, en el teclado del servidor.
- **[Mint-Arin]** Arin, en una terminal del Mint.
- **[Claude]** Claude, con su herramienta de comandos (`ssh homelab "…"`, `scp`, archivos del repo). Arin aprueba cada comando.
- **[Manos]** Arin, en webs, el iPhone, la BIOS o el router.

## Reglas de todos los pasos (Global Constraints)

- Orden fijo: llaves SSH → Tailscale → SSH endurecido → firewall. Cada cambio de acceso se prueba con una **sesión nueva** antes de cerrar la vieja, y Arin tiene el portátil delante.
- Cambios que pueden dejar fuera (Pasos 7 y 10) llevan **vuelta atrás automática**: antes de aplicar, el script programa `systemd-run --on-active=10min --unit=vigia-rollback-NN …` que deshace el cambio; solo si la prueba pasa, Arin lanza `NN-confirm.sh`, que cancela la vuelta atrás.
- Nada de IPs reales, nombres de usuario, correos ni el nombre de la tailnet en el repo. Los valores de casa van en `~/blindaje/local.env` del servidor (fuera del repo; hay `local.env.example` con huecos).
- Scripts: código, nombres y mensajes en inglés; `shellcheck` sin avisos antes de copiarlos.
- Cada punto del servidor tiene comprobación en `infra/blindaje/checklist.sh` (salida `PASS <id> …` / `FAIL <id> …`, código 1 si falla alguno) y su línea en `infra/blindaje/CHECKLIST.md` (id · qué · comando · salida esperada). Los puntos que hace Arin con las manos van en `CHECKLIST.md` como `MANUAL`, con la fecha en que se hizo.
- `checklist.sh` lo lanza Arin con sudo (como cualquier script) y escribe en `~/blindaje/logs/checklist.log`; acepta un prefijo para comprobar solo un grupo: `sudo bash ~/blindaje/checklist.sh S`.
- No poner `net.ipv4.ip_forward=0`: Docker lo necesita.
- Cada paso añade su apartado a `docs/seguridad/blindaje.md` (qué se hizo y por qué, sin secretos).
- **Al cerrar cada paso:** commit (gitleaks tiene que pasar), entrada en `BITACORA.md`, entrada en `docs/aprendizaje/APRENDIZAJE.md` (qué y por qué + 3 preguntas de entrevista con respuesta), «CONTINUAR AQUÍ» con el prompt del paso siguiente, el mismo prompt en el chat y la frase «abre un chat nuevo en esta carpeta y escribe /estado». Ideas nuevas → `docs/IDEAS.md`.

## Lo que más puede fallar (Review Focus)

1. **SSH atado a la IP de Tailscale no arranca tras reiniciar** (tailscale0 aún sin IP). → Paso 7: `FreeBind=yes` en el socket de SSH y prueba de reinicio dentro del mismo paso.
2. **Docker salta el firewall**: publica en `0.0.0.0` o sus contenedores llegan a la red de casa (su tráfico no pasa por la salida de UFW). → Paso 9: `"ip": "127.0.0.1"` en `daemon.json` + prueba; Paso 10: reglas en `DOCKER-USER` + prueba desde un contenedor.
3. **Tailscale deja de ir directo** al bloquear la red de casa (va por relé, más lento) o se rompe por `rp_filter` estricto. → Paso 8: `rp_filter=2`; Paso 10: `tailscale ping` debe responder (directo o relé), y se apunta cuál.
4. **La llave no está cargada** tras reiniciar el Mint y Claude no entra. → Paso 3: `check-connection.sh` lo dice claro y da el comando; prueba bats que lo fija.
5. **El reinicio automático de las 04:30 (o un corte de luz) deja el servidor sin SSH.** → Paso 12: reinicio completo con la tapa cerrada sin tocar el portátil + prueba de quitar el cargador.

---

## Archivos del bloque

```
.gitignore                         # local.env, *.log, .claude/settings.local.json, .env*
.githooks/pre-commit               # gitleaks sobre lo que se va a commitear
infra/blindaje/
  lib.sh                           # require_root, log_to_user, backup_file, load_local_env, pass/fail
  local.env.example                # ADMIN_USER=, LAN_CIDR=, ROUTER_IP=, TS_IP=  (vacíos)
  ssh-config.example               # bloque Host homelab con huecos
  check-connection.sh              # se lanza en el Mint, sin sudo
  tests/check-connection.bats
  checklist.sh                     # se lanza en el servidor, con sudo
  CHECKLIST.md
  03-baseline.sh                   # Lynis antes, actualizar, nombre, tapa, pantalla
  05-tailscale.sh
  07-ssh.sh  07-confirm.sh
  08-system.sh
  09-docker.sh
  10-firewall.sh  10-confirm.sh
  12-lynis-after.sh
infra/tailscale/policy.hujson      # reglas de Tailscale (sin correos)
docs/seguridad/blindaje.md
docs/seguridad/emergencia.md
README.md                          # corto, en inglés
```

**`lib.sh` (lo que usan todos los scripts):**
- `require_root` — sale con error si no es root o si falta `SUDO_USER`.
- `log_to_user NAME` — redirige la salida a pantalla **y** a `/home/$SUDO_USER/blindaje/logs/NAME.log`, con dueño `$SUDO_USER`.
- `backup_file PATH` — copia a `PATH.vigia-bak` solo si aún no existe esa copia.
- `load_local_env` — carga `/home/$SUDO_USER/blindaje/local.env`; falla si falta una variable que el script pide.
- `pass ID TEXT` / `fail ID TEXT` — imprimen `PASS ID TEXT` / `FAIL ID TEXT`; `fail` marca el código de salida final a 1.

---

## Bloque 1 · Paso 1 de 12 · Plan detallado (este documento) ✅

Hecho en la ventana del 2026-11-29. Sin tocar el servidor.

---

## Bloque 1 · Paso 2 de 12 · Repo con gitleaks y llave SSH (`ssh homelab` por la red de casa)

**Qué se consigue:** nace el repo con gitleaks vigilando cada commit, y Claude entra al servidor con una llave con frase de paso escribiendo `ssh homelab`.

**Arin con sus manos:** servidor encendido con pantalla, teclado y cable. Sabe su usuario y contraseña del servidor.

- [ ] **[Mint-Arin]** Instalar herramientas: `sudo apt install gitleaks shellcheck bats`. Si apt no trae gitleaks 8.18 o más nuevo, Claude da los comandos del binario oficial de GitHub con su comprobación de suma (sha256).
- [ ] **[Claude]** `git init -b main`; `.gitignore`; `.githooks/pre-commit` (gitleaks sobre lo preparado, con `--redact`: `gitleaks git --pre-commit --staged --redact` o, si la versión es anterior, `gitleaks protect --staged --redact`); `git config core.hooksPath .githooks`. Identidad del repo: nombre de Arin y correo **provisional** `noreply`; el real de GitHub se pone en el Paso 4.
- [ ] **[Claude]** Prueba del candado: crea un archivo temporal con un token falso con forma `ghp_` + 36 letras/números aleatorios, lo prepara e intenta commitear. **Esperado:** commit rechazado. Borra el archivo y lo saca de lo preparado.
- [ ] **[Portátil]** `whoami`, `hostname`, `lsb_release -ds`, `ip -4 -br addr`, `ip route show default`. Arin le dice a Claude el usuario, la versión de Ubuntu, la IP de casa del servidor y la del router (no son secretos; no van al repo).
- [ ] **[Portátil]** `systemctl status ssh`. Si no existe: `sudo apt update && sudo apt install openssh-server`.
- [ ] **[Portátil]** Huella del servidor: `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Arin la deja en pantalla.
- [ ] **[Mint-Arin]** Llave: `ssh-keygen -t ed25519 -a 100 -C "mint-homelab" -f ~/.ssh/homelab_ed25519` y escribe una **frase de paso** (a papel o gestor de contraseñas, nunca al chat).
- [ ] **[Mint-Arin]** `ssh-copy-id -i ~/.ssh/homelab_ed25519.pub USUARIO@IP_CASA`. Al conectar por primera vez, compara la huella con la del portátil antes de decir `yes`. Escribe la contraseña del servidor (la última vez que se usa para SSH).
- [ ] **[Claude]** Añade a `~/.ssh/config` del Mint (fuera del repo) y deja `infra/blindaje/ssh-config.example` con huecos:
  ```
  Host homelab
    HostName IP_CASA          # en el Paso 5 pasa a la IP de Tailscale
    User USUARIO
    IdentityFile ~/.ssh/homelab_ed25519
    IdentitiesOnly yes
    AddKeysToAgent yes
  ```
- [ ] **[Mint-Arin]** `ssh-add ~/.ssh/homelab_ed25519` (escribe la frase de paso).
- [ ] **[Claude]** Comprueba: `ssh -o BatchMode=yes homelab "whoami && hostname"`. **Esperado:** el usuario de Arin y el nombre actual, sin pedir nada.
- [ ] **[Claude]** Crea en el servidor `~/blindaje/logs/` (sin sudo).
- [ ] **[Claude]** `README.md` corto (inglés: qué es Vigía, estado «Block 1 in progress»). Commit inicial con todo lo que hay; gitleaks debe pasar.

**Cómo se comprueba:** commit con token falso rechazado; `ssh -o BatchMode=yes homelab whoami` responde sin pedir contraseña; `git log` muestra el primer commit.

---

## Bloque 1 · Paso 3 de 12 · Comprobador de conexión, Lynis «antes», nombre y tapa cerrada

**Qué se consigue:** un comando que dice si todo va bien (llave, conexión, usuario, Tailscale, calor, batería); la nota de seguridad de partida; el servidor se llama `homelab` y sigue encendido con la tapa cerrada.

**Arin con sus manos:** delante del portátil; cierra la tapa 10 minutos al final.

**`check-connection.sh` (se lanza en el Mint, sin sudo; sale con 1 si hay algún FAIL):**

| Id | Qué mira | FAIL / AVISO |
|---|---|---|
| C1 | `ssh-add -l` contiene la huella de `~/.ssh/homelab_ed25519` | FAIL: «key not loaded: run `ssh-add ~/.ssh/homelab_ed25519`» |
| C2 | `ssh -o BatchMode=yes -o ConnectTimeout=5 homelab true` | FAIL si no conecta |
| C3 | usuario remoto = `User` de `ssh -G homelab` | FAIL si no coincide |
| C4 | IP del servidor en `$SSH_CONNECTION` dentro de `100.64.0.0/10` | AVISO mientras no hay Tailscale; FAIL con `--require-tailscale` (desde el Paso 7) |
| C5 | temperatura máxima (`/sys/class/hwmon/*/temp*_input` de coretemp; si no hay, `/sys/class/thermal/thermal_zone*/temp`) | AVISO ≥ 80 °C, FAIL ≥ 90 °C |
| C6 | batería: carga %, estado, salud = `energy_full/energy_full_design` (o `charge_*`) | AVISO si `Discharging` (sin luz o cargador suelto) o salud < 60 %; FAIL si `Discharging` y carga < 20 % |

Funciones puras para probar: `classify_temp MILLIDEGREES -> OK|WARN|FAIL`, `battery_health FULL DESIGN -> PERCENT`, `classify_battery STATUS CAPACITY HEALTH -> OK|WARN|FAIL`, `in_tailscale_range IP -> 0|1`. El script solo las ejecuta si no se carga con `source` (para que bats las pruebe).

- [ ] **[Claude]** Escribe `tests/check-connection.bats` primero: `classify_temp 79999`→OK, `80000`→WARN, `90000`→FAIL; `battery_health 30000 50000`→60; `classify_battery Discharging 15 90`→FAIL, `Discharging 80 90`→WARN, `Charging 80 55`→WARN, `Full 100 90`→OK; `in_tailscale_range 100.101.2.3`→0, `192.168.1.10`→1, `100.128.0.1`→1; y una prueba con un `ssh-add` falso en el PATH que no lista la llave → la salida contiene `key not loaded`. **Esperado:** `bats infra/blindaje/tests` falla.
- [ ] **[Claude]** Escribe `check-connection.sh` hasta que `bats infra/blindaje/tests` pase y `shellcheck` no avise. Lánzalo de verdad: C1–C3 PASS, C4 AVISO, C5–C6 con valores reales.
- [ ] **[Claude]** Crea `~/blindaje/local.env` en el servidor con `ADMIN_USER`, `LAN_CIDR` (p. ej. la red /24 del router) y `ROUTER_IP` (valores del Paso 2). `TS_IP` queda vacío.
- [ ] **[Claude]** Escribe `lib.sh`, `checklist.sh` (grupo `L`), `CHECKLIST.md`. Puntos: `L1` logind tiene `HandleLidSwitch`, `HandleLidSwitchExternalPower`, `HandleLidSwitchDocked` = `ignore` (`systemd-analyze cat-config systemd/logind.conf`); `L2` `/sys/module/kernel/parameters/consoleblank` = `60`; `L3` `hostname` = `homelab`. Copia y [Mint-Arin] `ssh -t homelab "sudo bash ~/blindaje/checklist.sh L"`. **Esperado:** FAIL en L1–L3.
- [ ] **[Claude]** Escribe `03-baseline.sh`, en este orden: (1) `apt update`, instala `lynis`, `lynis audit system --quick --no-colors`, copia `hardening_index` y los avisos de `/var/log/lynis-report.dat` al log; (2) `apt full-upgrade -y`; (3) `hostnamectl set-hostname homelab` y la línea `127.0.1.1 homelab` en `/etc/hosts`; (4) `/etc/systemd/logind.conf.d/10-vigia-lid.conf` con las tres claves en `ignore` y `systemctl restart systemd-logind`; (5) añade `consoleblank=60` a `GRUB_CMDLINE_LINUX_DEFAULT` en `/etc/default/grub` y `update-grub`.
- [ ] **[Claude]** Copia. **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/03-baseline.sh"`. **[Claude]** lee el log y apunta la nota de Lynis «antes» y sus avisos principales en `docs/seguridad/blindaje.md`.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo reboot"`. **[Claude]** espera y lanza `check-connection.sh`: vuelve a entrar.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/checklist.sh L"`. **Esperado:** PASS en L1–L3.
- [ ] **[Manos]** Arin cierra la tapa. **[Claude]** lanza `check-connection.sh` a los 2, 5 y 10 minutos. **Esperado:** conecta siempre; temperatura por debajo de 80 °C.
- [ ] **[Claude]** Actualiza `~/.ssh/config` si cambia algo, commit.

**Cómo se comprueba:** bats en verde; checklist `L` en PASS tras reiniciar; conexión viva con la tapa cerrada; nota de Lynis «antes» escrita.

---

## Bloque 1 · Paso 4 de 12 · Cuentas blindadas y repo en GitHub

**Qué se consigue:** las cuentas que controlan el proyecto están protegidas sin SMS, y el repo está en GitHub con la rama principal protegida. No hace falta el servidor.

**Arin con sus manos:** todo el paso es suyo, con la guía de Claude, de una en una. Papel y bolígrafo para los códigos de recuperación.

- [ ] **[Manos] Google primero** (es la raíz: recupera las demás): añadir passkey o app de códigos; **quitar el SMS** como segundo paso; revisar correo y teléfono de recuperación; cerrar sesiones que no reconozca; códigos de recuperación a papel.
- [ ] **[Manos] GitHub, Cloudflare, Groq y Tailscale** (Tailscale: crear la cuenta entrando con Google ya protegido): passkey o app de códigos, sin SMS, códigos a papel. Si alguna no permite quitar el SMS, se apunta.
- [ ] **[Manos]** En GitHub, activar «Keep my email address private» y apuntar el correo `…@users.noreply.github.com` (no es secreto).
- [ ] **[Claude]** Pone ese correo en `git config user.email` del repo. Si los commits anteriores llevan otro correo, los reescribe antes del primer push: `git rebase -r --root --exec "git commit --amend --no-edit --reset-author"`.
- [ ] **[Claude] Repaso de datos personales** antes de subir: `gitleaks git` (o `gitleaks detect`) sobre todo el historial + `grep` de IPs de casa, el usuario del servidor, el correo personal y teléfonos. **Esperado:** nada.
- [ ] **Decisión de Arin: repo público ya o privado.** Recomendación de Claude: **público**, porque la protección de rama es gratis solo en repos públicos y es un proyecto de portafolio; el repaso anterior lo deja limpio. Si elige privado, la protección de rama se activa cuando pase a público (Bloque 10) y se apunta en la bitácora.
- [ ] **[Mint-Arin]** `gh auth login` (si no está instalado: `sudo apt install gh`). El acceso queda en el llavero del Mint, nunca en el chat.
- [ ] **[Claude]** `gh repo create vigia --public|--private --source . --push`.
- [ ] **[Claude]** Protección de `main` (con `gh api` o guiando a Arin en la web): sin push forzado, sin borrar la rama. Activa avisos de Dependabot, escaneo de secretos y bloqueo de push con secretos.
- [ ] **[Claude]** Apartado «Cuentas» en `docs/seguridad/blindaje.md` (qué cuenta tiene qué método, **sin** códigos ni correos) y puntos `MANUAL` A1–A6 en `CHECKLIST.md`.

**Cómo se comprueba:** `gh repo view vigia --json visibility,url`; `gh api repos/{owner}/vigia/branches/main/protection` responde (si es público); un push forzado de prueba a `main` es rechazado; Arin confirma cada cuenta sin SMS.

---

## Bloque 1 · Paso 5 de 12 · Tailscale en servidor, Mint e iPhone, con reglas

**Qué se consigue:** los tres aparatos están en la red privada; `ssh homelab` va ya por Tailscale; solo los aparatos de Arin llegan al servidor, y solo a 22 y 443.

**Arin con sus manos:** instala la app en el iPhone y aprueba los aparatos en la web de Tailscale.

**`infra/tailscale/policy.hujson`** (sin correos; se pega en la consola de Tailscale y el repo es la copia oficial):
- `tagOwners`: `tag:homelab` → `autogroup:admin`.
- Reglas (en el formato que pida hoy la consola, `grants` o `acls`): origen `autogroup:member` → destino `tag:homelab`, puertos `tcp:22` y `tcp:443`. Nada más: el servidor no puede abrir conexiones hacia el Mint ni el iPhone.
- Sin `nodeAttrs` de `funnel` (así Funnel queda prohibido).
- Bloque `tests` que la consola comprueba al guardar: aceptado `tag:homelab:22` y `tag:homelab:443`; denegado `tag:homelab:80`; y, desde `tag:homelab`, denegado cualquier puerto de los aparatos de Arin.

- [ ] **[Claude]** Escribe `policy.hujson`. **[Manos]** Arin lo pega en la consola de Tailscale (Access controls) y guarda. **Esperado:** la consola acepta y sus `tests` pasan.
- [ ] **[Claude]** `checklist.sh` grupo `T`: `T1` `tailscale status` conectado; `T2` IP propia en `100.64.0.0/10`; `T3` `tailscale serve status` y `tailscale funnel status` sin nada publicado; `T4` Tailscale SSH apagado (no se usa). Copia y lanza Arin. **Esperado:** FAIL (no está instalado).
- [ ] **[Claude]** `05-tailscale.sh`: añade el repositorio oficial de Tailscale para la versión de Ubuntu con su llave (como en la doc oficial, sin `curl | sh`) e instala `tailscale`. No lo conecta.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/05-tailscale.sh"` y después `ssh -t homelab "sudo tailscale up --advertise-tags=tag:homelab --ssh=false"`; abre en el navegador el enlace que sale y aprueba.
- [ ] **[Mint-Arin]** Tailscale en el Mint con el repositorio oficial (Claude da las líneas) y `sudo tailscale up`.
- [ ] **[Manos]** Tailscale en el iPhone desde la App Store, entrar con la misma cuenta.
- [ ] **[Manos]** En la consola: caducidad de llave **activa** en Mint e iPhone (el servidor, al tener etiqueta, no caduca: es lo que se quiere). Nombre del servidor `homelab`.
- [ ] **[Claude]** Apunta la IP de Tailscale del servidor en `local.env` (`TS_IP`) y cambia `HostName` de `Host homelab` en `~/.ssh/config` a esa IP (la IP 100.x no cambia mientras el aparato siga en la red; no depende de DNS).
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/checklist.sh T"`. **Esperado:** PASS T1–T4.
- [ ] **[Claude]** `check-connection.sh`: C4 en PASS. Prueba de reglas desde el Mint: `nc -zv -w3 homelab 22` conecta; `nc -zv -w3 IP_TAILSCALE 80` no.
- [ ] **[Manos]** Desde el iPhone, la app de Tailscale muestra `homelab` conectado.

**Cómo se comprueba:** checklist `T` en PASS; `check-connection.sh` C1–C4 en PASS; `tests` de la consola en verde. El SSH por la red de casa **sigue** abierto (salida de emergencia hasta el Paso 7).

---

## Bloque 1 · Paso 6 de 12 · Tailnet Lock y avisos de aparatos nuevos

**Qué se consigue:** aunque roben la cuenta de Tailscale, ningún aparato nuevo entra sin la firma de un aparato de Arin.

**Arin con sus manos:** lanza los comandos del candado en su terminal; apunta en papel las claves de desbloqueo que salen. **Nunca al chat.**

- [ ] **[Claude]** Lee la documentación oficial de Tailnet Lock (con el agente `web-fetch`) y escribe para Arin los comandos exactos de hoy: ver la clave de firma de cada aparato (`tailscale lock status`) e iniciar el candado con el Mint y el servidor como aparatos de confianza (`tailscale lock init …`), confirmando que los aparatos ya dentro (incluido el iPhone) quedan firmados.
- [ ] **[Mint-Arin]** Lanza `tailscale lock status` en Mint y servidor (`ssh -t homelab "sudo tailscale lock status"`) y le dice a Claude solo las claves **públicas** de firma (`tlpub:…`).
- [ ] **[Mint-Arin]** Lanza `sudo tailscale lock init …` en el Mint. Copia a papel las claves de desactivación que salen y limpia la terminal (`clear`). No hay log.
- [ ] **[Claude]** `checklist.sh`: `T5` `tailscale lock status` dice que el candado está activo y este aparato es de confianza. Copia, lanza Arin. **Esperado:** PASS.
- [ ] **[Manos]** En la consola: activar aprobación manual de aparatos y los avisos por correo de aparato nuevo, **si el plan gratis lo permite**. Si no, se apunta en la bitácora (lo cubre Vigía en el Bloque 5).
- [ ] **[Claude]** `check-connection.sh` en PASS; el iPhone sigue viendo `homelab`. Apartado «Tailscale» en `blindaje.md` y entrada en `emergencia.md` (borrador): dónde está el papel con las claves de desactivación.

**Cómo se comprueba:** `T5` en PASS; los tres aparatos aparecen firmados en `tailscale lock status`; `ssh homelab` sigue funcionando.

---

## Bloque 1 · Paso 7 de 12 · SSH endurecido (solo llave, sin root, solo por Tailscale)

**Qué se consigue:** al servidor solo se entra con la llave, con el usuario de Arin y por Tailscale. Desde la red de casa, SSH ya no responde.

**Arin con sus manos:** delante del portátil; deja **abierta** una sesión `ssh homelab` en una terminal durante todo el paso.

- [ ] **[Claude]** `checklist.sh` grupo `S` (comprueba con `sshd -T`): `S1` `passwordauthentication no`; `S2` `kbdinteractiveauthentication no`; `S3` `permitrootlogin no`; `S4` `allowusers` = `ADMIN_USER`; `S5` `pubkeyauthentication yes`; `S6` `x11forwarding no`, `allowagentforwarding no`, `allowtcpforwarding no`, `maxauthtries 3`, `logingracetime 30`; `S7` `ss -tln` muestra el 22 **solo** en `TS_IP`; `S8` en `/etc/sudoers` y `/etc/sudoers.d/` no hay `NOPASSWD`. Copia, lanza Arin. **Esperado:** FAIL en S1–S7.
- [ ] **[Claude]** `07-ssh.sh`:
  1. Escribe `/etc/ssh/sshd_config.d/10-vigia.conf` con los valores de S1–S6 y `ListenAddress TS_IP` (el nombre `10-` va antes que `50-cloud-init.conf`, y en SSH gana el primer valor leído).
  2. Si SSH va por socket (`systemctl is-enabled ssh.socket` = enabled, típico de Ubuntu 24.04): `/etc/systemd/system/ssh.socket.d/10-vigia.conf` con `[Socket]` `FreeBind=yes` (deja escuchar en la IP de Tailscale aunque aún no exista al arrancar). Si va por servicio: `/etc/sysctl.d/60-vigia-nonlocal-bind.conf` con `net.ipv4.ip_nonlocal_bind=1`.
  3. `sshd -t`; si falla, borra lo nuevo y sale sin tocar nada.
  4. Programa la vuelta atrás: `systemd-run --on-active=10min --unit=vigia-rollback-07 /bin/sh -c '…'` que borra los dos archivos nuevos, `systemctl daemon-reload` y reinicia `ssh.socket`/`ssh`.
  5. `systemctl daemon-reload` y reinicia `ssh.socket` (o `ssh`).
- [ ] **[Claude]** `07-confirm.sh`: `systemctl stop vigia-rollback-07.timer` y dice `rollback cancelled`.
- [ ] **[Mint-Arin]** En una **segunda** terminal: `ssh -t homelab "sudo bash ~/blindaje/07-ssh.sh"`.
- [ ] **[Claude]** Antes de 10 minutos, con sesiones nuevas desde el Mint: `ssh -o BatchMode=yes homelab whoami` funciona; `ssh -o PubkeyAuthentication=no -o PreferredAuthentications=password homelab` → `Permission denied (publickey)`; `ssh -o BatchMode=yes root@IP_TAILSCALE` → rechazado; `nc -zv -w3 IP_CASA 22` → rechazado o sin respuesta.
- [ ] **[Mint-Arin]** Solo si todo lo anterior pasa: `ssh -t homelab "sudo bash ~/blindaje/07-confirm.sh"`. Si algo falla: no confirmar, esperar 10 minutos (vuelve solo) o, en el peor caso, arreglarlo desde el teclado del portátil.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/checklist.sh S"`. **Esperado:** PASS S1–S8.
- [ ] **[Mint-Arin]** Prueba de reinicio: `ssh -t homelab "sudo reboot"`. **[Claude]** `check-connection.sh --require-tailscale` en PASS sin tocar el portátil.
- [ ] **[Claude]** Desde ahora `check-connection.sh` se lanza siempre con `--require-tailscale`. Apartado «SSH» en `blindaje.md`.

**Cómo se comprueba:** checklist `S` en PASS; entrada sin contraseña y con root rechazada; SSH cerrado por la red de casa; vuelve tras reiniciar.

---

## Bloque 1 · Paso 8 de 12 · Sistema: actualizaciones, fail2ban, servicios, AppArmor, red, wifi y Bluetooth

**Qué se consigue:** el servidor se pone al día solo, castiga intentos repetidos, no tiene servicios de sobra y su wifi y Bluetooth están apagados.

**Arin con sus manos:** lanza los scripts; mira la lista de servicios que Claude propone apagar y dice sí o no.

- [ ] **[Claude]** `checklist.sh` grupo `Y`:
  - `Y1` `apt-config dump` contiene `Unattended-Upgrade::Automatic-Reboot "true"` y `Automatic-Reboot-Time "04:30"`; `APT::Periodic::Unattended-Upgrade "1"`.
  - `Y2` `fail2ban-client status sshd` responde con la cárcel activa.
  - `Y3` ninguno de los servicios aprobados por Arin está activo (`systemctl is-active`).
  - `Y4` `aa-status --enabled` y hay perfiles en modo `enforce`.
  - `Y5` `sysctl` da: `net.ipv4.conf.all.rp_filter=2`; `accept_redirects=0` y `secure_redirects=0` (all y default, IPv4) y `accept_redirects=0` IPv6; `send_redirects=0`; `accept_source_route=0` (IPv4 e IPv6); `log_martians=1`; `icmp_echo_ignore_broadcasts=1`; `icmp_ignore_bogus_error_responses=1`; `tcp_syncookies=1`. Y `net.ipv4.ip_forward` **no** está a 0 por un archivo de Vigía.
  - `Y6` `rfkill list` da wifi y Bluetooth bloqueados; `Y7` la ruta por defecto sale por la tarjeta de cable (`en*`/`eth*`).
  Copia, lanza Arin. **Esperado:** FAIL en Y1–Y6.
- [ ] **[Claude]** Lista los servicios activos (`systemctl list-unit-files --state=enabled`, sin sudo) y propone a Arin cuáles apagar. Candidatos: `cups`, `cups-browsed`, `avahi-daemon`, `ModemManager`, `multipathd`, `bluetooth`. No se tocan `snapd`, `systemd-*`, `ssh`, `tailscaled`, `unattended-upgrades`.
- [ ] **[Claude]** `08-system.sh`: (1) instala `unattended-upgrades` y `fail2ban`; `/etc/apt/apt.conf.d/52vigia-unattended` (reinicio sí, 04:30, quitar núcleos viejos) y activa `20auto-upgrades`; (2) `/etc/fail2ban/jail.d/10-vigia.conf`: `[sshd]` `enabled = true`, `backend = systemd`, `maxretry = 5`, `bantime = 1h`; (3) `systemctl disable --now` de los servicios aprobados; (4) `/etc/sysctl.d/90-vigia-net.conf` con los valores de Y5 y `sysctl --system`; (5) **solo si Y7 pasa**: `rfkill block wifi`, `rfkill block bluetooth`. AppArmor ya viene activo en Ubuntu: solo se comprueba.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/08-system.sh"`.
- [ ] **[Claude]** Comprueba sin sudo: `check-connection.sh --require-tailscale` en PASS; `tailscale status` conectado; prueba seca: [Mint-Arin] `ssh -t homelab "sudo unattended-upgrade --dry-run"` sin errores.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo reboot"`; tras volver, `ssh -t homelab "sudo bash ~/blindaje/checklist.sh Y"`. **Esperado:** PASS Y1–Y7 (rfkill sigue tras reiniciar).
- [ ] **[Claude]** Apartado «Sistema» en `blindaje.md`.

**Cómo se comprueba:** checklist `Y` en PASS tras reiniciar; Tailscale y SSH siguen bien.

---

## Bloque 1 · Paso 9 de 12 · Docker oficial, sin grupo docker y sin publicar en 0.0.0.0

**Qué se consigue:** Docker instalado como manda su web, el usuario de Arin fuera del grupo `docker`, y un puerto publicado sin decir IP queda solo en `127.0.0.1`.

**Arin con sus manos:** lanza los scripts.

- [ ] **[Claude]** `checklist.sh` grupo `D`: `D1` `docker version` responde (servidor y cliente); `D2` `ADMIN_USER` **no** está en el grupo `docker` (`id -nG`); `D3` `/etc/docker/daemon.json` tiene `"ip": "127.0.0.1"` y límites de logs; `D4` ningún puerto TCP escucha en `0.0.0.0` ni `[::]` (`ss -tlnH`; solo `127.0.0.0/8`, `::1`, `TS_IP` o IPv6 de Tailscale `fd7a:115c:a1e0::/48`); `D5` prueba de publicación: `docker run -d --rm --name vigia-bindtest -p 18080:80 nginx:alpine` → `ss -tlnH` muestra `127.0.0.1:18080` y nada en `0.0.0.0:18080`; después `docker stop vigia-bindtest`. Copia, lanza Arin. **Esperado:** FAIL en D1, D3, D5.
- [ ] **[Claude]** `09-docker.sh`: repositorio oficial de Docker para Ubuntu con su llave en `/etc/apt/keyrings/` (como en docs.docker.com), instala `docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin`; `daemon.json`:
  ```json
  { "ip": "127.0.0.1", "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
  ```
  `systemctl restart docker`. **No** añade a nadie al grupo `docker`.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/09-docker.sh"` y después `ssh -t homelab "sudo docker run --rm hello-world"`.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/checklist.sh D"`. **Esperado:** PASS D1–D5.
- [ ] **[Claude]** Apartado «Docker» en `blindaje.md`: por qué el grupo docker equivale a root y por qué Docker salta el firewall.

**Cómo se comprueba:** checklist `D` en PASS.

---

## Bloque 1 · Paso 10 de 12 · Firewall: entrada solo por Tailscale y el servidor aislado de la casa

**Qué se consigue:** desde la red de casa no se llega a nada del servidor, y el servidor (ni sus contenedores) no puede hablar con los demás aparatos de casa, salvo el router para DNS y DHCP.

**Arin con sus manos:** delante del portátil, con una sesión `ssh homelab` abierta. En el Mint: `sudo apt install nmap`.

- [ ] **[Claude]** `checklist.sh` grupo `F`: `F1` `ufw status verbose` activo, entrada `deny`, salida `allow`, enrutado `deny`; `F2` hay `allow in on tailscale0`; `F3` existen, en este orden, `allow out` a `ROUTER_IP` puerto 53 (tcp y udp) y 67/udp, y después `deny out` a `LAN_CIDR` y a `fd00::/8`; `F4` la cadena `DOCKER-USER` (`iptables -S DOCKER-USER`) tiene: dejar pasar RELATED,ESTABLISHED; dejar pasar `ROUTER_IP` puerto 53; `DROP` destino `LAN_CIDR`; `DROP` origen `LAN_CIDR`; `F5` desde el servidor `ping -c2 -W2` a un aparato de casa (IP que da Arin) falla y `ping -c2 1.1.1.1` y `getent hosts github.com` funcionan; `F6` lo mismo desde un contenedor: `docker run --rm busybox ping -c2 -W2 IP_APARATO` falla y `docker run --rm busybox nslookup github.com` funciona. Copia, lanza Arin. **Esperado:** FAIL en F1–F6 (F5 y F6 fallan porque hoy sí se llega al aparato).
- [ ] **[Claude]** `10-firewall.sh`:
  1. Instala `ufw` si falta. Programa la vuelta atrás **antes** de activar: `systemd-run --on-active=10min --unit=vigia-rollback-10 ufw disable`.
  2. `ufw default deny incoming`, `ufw default allow outgoing`, `ufw default deny routed`, `ufw allow in on tailscale0`.
  3. Salida: `allow out` a `ROUTER_IP` 53/tcp, 53/udp, 67/udp; después `deny out to LAN_CIDR` y `deny out to fd00::/8`.
  4. Añade a `/etc/ufw/after.rules` (con copia) un bloque `*filter` `:DOCKER-USER - [0:0]` con las reglas de F4 y `COMMIT`, para que sobreviva a reinicios y a `ufw reload`.
  5. `ufw --force enable`.
- [ ] **[Claude]** `10-confirm.sh`: `systemctl stop vigia-rollback-10.timer`.
- [ ] **[Mint-Arin]** En una segunda terminal: `ssh -t homelab "sudo bash ~/blindaje/10-firewall.sh"`.
- [ ] **[Claude]** Antes de 10 minutos: `check-connection.sh --require-tailscale` en PASS con una sesión nueva; `tailscale ping homelab` responde (apuntar si va directo o por relé: al bloquear la casa es normal que vaya por relé).
- [ ] **[Mint-Arin]** Si pasa: `ssh -t homelab "sudo bash ~/blindaje/10-confirm.sh"`. Si no: no confirmar; vuelve solo en 10 minutos.
- [ ] **[Claude]** Desde el Mint por la red de casa: `nmap -Pn -T4 -p- IP_CASA`. **Esperado:** todos los puertos `filtered`, ninguno `open`.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/checklist.sh F"`. **Esperado:** PASS F1–F6.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo reboot"`; **[Claude]** `check-connection.sh --require-tailscale` en PASS; [Mint-Arin] checklist `F` otra vez en PASS (las reglas de `DOCKER-USER` siguen tras reiniciar).
- [ ] **[Claude]** Apartado «Firewall» en `blindaje.md`, con el riesgo que queda: direcciones IPv6 `fe80::` de la casa no se bloquean (las necesita la red del router); no hay servicios escuchando en ellas.

**Cómo se comprueba:** checklist `F` en PASS tras reiniciar; `nmap` desde casa sin nada abierto; servidor y contenedores no llegan a otro aparato de casa pero sí a internet.

---

## Bloque 1 · Paso 11 de 12 · BIOS, router y hoja de emergencia

**Qué se consigue:** nadie arranca el portátil desde un USB ni cambia su BIOS, el router no abre puertos solo, y hay una hoja que dice qué hacer si algo va mal.

**Arin con sus manos:** casi todo. Claude guía pantalla a pantalla según lo que Arin le cuente (sin fotos de contraseñas).

- [ ] **[Manos] BIOS:** reiniciar y entrar (tecla que diga la marca del portátil). Contraseña de administrador de BIOS (a papel); arranque desde USB/red desactivado; disco interno primero; Secure Boot activado si existe. Guardar y salir.
- [ ] **[Claude]** Tras arrancar: `check-connection.sh --require-tailscale` en PASS. Si Ubuntu no arranca con Secure Boot, Arin lo vuelve a apagar en la BIOS y se apunta.
- [ ] **[Manos] Router Digi** (desde el navegador del Mint): contraseña de administración cambiada (a papel/gestor); **UPnP fuera**; **WPS fuera**; ningún reenvío de puertos ni DMZ (Arin lo confirma mirando la página); wifi WPA2/WPA3 con contraseña larga; gestión remota fuera si el menú lo deja; firmware al día si hay botón; red de invitados para tele, enchufes y visitas si existe.
- [ ] **[Claude]** Puntos `MANUAL` B1–B3 (BIOS) y R1–R7 (router) en `CHECKLIST.md`, con la fecha y lo que no se pudo hacer.
- [ ] **[Claude]** `docs/seguridad/emergencia.md`: para cada caso — roban o pierden el iPhone; roban el portátil-servidor; se filtra una clave (Groq, token DNS, firma del portero); alguien entra en una cuenta; Vigía o Tailscale avisan de un acceso que Arin no reconoce; Claude se queda sin poder entrar — tres apartados: **quitar acceso** (con el enlace exacto de la consola: quitar aparato de Tailscale, revocar sesiones de GitHub/Google…), **cambiar claves**, **revisar** (`journalctl -u ssh`, `fail2ban-client status`, auditoría de Vigía cuando exista). Incluye dónde están los papeles (sin decir qué pone).
- [ ] **[Claude]** Apartado «Físico y router» en `blindaje.md` (incluye el riesgo aceptado: disco sin cifrar y por qué).

**Cómo se comprueba:** SSH sigue tras el reinicio de la BIOS; Arin confirma cada punto del router; `emergencia.md` cubre los seis casos.

---

## Bloque 1 · Paso 12 de 12 · Comprobación final, Lynis «después» y reinicio completo

**Qué se consigue:** se demuestra que todo el bloque funciona junto, tras un reinicio y con la tapa cerrada, y se deja listo el Bloque 2.

**Arin con sus manos:** cierra la tapa unas 2 horas; quita el cargador 5 minutos; reinicia sin tocar el portátil.

- [ ] **[Claude]** `12-lynis-after.sh`: `lynis audit system --quick --no-colors` y copia `hardening_index` y avisos al log. **[Mint-Arin]** lo lanza. **[Claude]** apunta la nota «después» junto a la de «antes» en `blindaje.md` y explica los avisos que quedan.
- [ ] **[Mint-Arin]** `ssh -t homelab "sudo bash ~/blindaje/checklist.sh"` (todo). **Esperado:** ningún FAIL.
- [ ] **[Manos]** Tapa cerrada. **[Claude]** deja en el servidor (sin sudo) un bucle que apunta cada 5 minutos, durante 2 horas, la temperatura máxima y la batería en `~/blindaje/logs/tapa.log` (`nohup … &`). Al terminar lo lee: **Esperado:** nunca ≥ 90 °C; anota la máxima en `blindaje.md`.
- [ ] **[Manos]** Con la tapa cerrada, quitar el cargador 5 minutos. **[Claude]** `check-connection.sh --require-tailscale`: C6 en AVISO (`Discharging`). Volver a enchufar: C6 en PASS.
- [ ] **[Mint-Arin]** Reinicio completo con la tapa cerrada: `ssh -t homelab "sudo reboot"`. **[Claude]** a los 3 minutos: `check-connection.sh --require-tailscale` en PASS sin que Arin toque el portátil; [Mint-Arin] checklist completo otra vez sin FAIL.
- [ ] **[Claude]** Desde el Mint por la red de casa: `nmap -Pn -T4 -p- IP_CASA` sin nada abierto. Desde el servidor: `ping` a un aparato de casa falla.
- [ ] **[Claude]** Repasa «Terminado cuando» del mapa (Bloque 1) punto por punto y lo marca en la bitácora. `blindaje.md` completo; `README.md` con «Block 1 done» y la mejora de Lynis.
- [ ] **[Claude]** Commit y `git push`. Revisa `docs/IDEAS.md` solo para confirmar que nada se coló en el bloque.
- [ ] **[Claude]** «CONTINUAR AQUÍ» con el prompt del **Bloque 2 · Paso 1** (plan detallado del Bloque 2 con `superpowers:writing-plans`, leyendo el mapa, la bitácora y este bloque).

**Cómo se comprueba:** checklist completo sin FAIL tras un reinicio con la tapa cerrada; nmap desde casa sin nada abierto; temperatura dentro del límite durante 2 horas; nota de Lynis «después» mayor que «antes».
