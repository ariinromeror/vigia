# BITÁCORA — HomeLab / Vigía

**Resumen del proyecto:** panel propio («Vigía») para vigilar el portátil-servidor de casa (i3 5.ª gen, 2 núcleos, 4 GB RAM, SSD 256 GB, Ubuntu Server). Traduce los errores a lenguaje humano con IA, avisa al móvil y permite acciones simples con segundo factor. Cero puertos abiertos a internet. Proyecto estrella del portafolio para trabajo backend/fullstack en España (teletrabajo).
PRD: `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (atajo en `PRD.md`).

---

## CONTINUAR AQUÍ

**Dónde estamos:** **Bloque 2 · Paso 3 de 11** hecho (tanda 1 de bocetos aprobada por Arin: entrar, asistente, inicio, servidor, apps, detalle de app). Siguiente: **Bloque 2 · Paso 4 de 11** — bocetos, tanda 2 (7 pantallas: problemas, detalle de problema, línea de tiempo, alertas y reglas, copias, auditoría, ajustes).

**Qué debe hacer Arin:** (1) En este paso: abrir `design/mockups/index.html` con doble clic cuando Claude lo diga y aprobar o pedir cambios. Sin ese OK no empieza el Paso 5. (2) Sigue pendiente, cuando estés delante del servidor: BIOS (B1–B3), router (R1–R7) y P1–P3 de `infra/blindaje/CHECKLIST.md`. Hasta P3, **no reinicies el servidor** (ni por SSH). Ojo: las actualizaciones automáticas pueden reiniciarlo solas a las 04:30 si alguna lo pide. (3) Decir dónde guardas los papeles (solo el sitio).

**Prompt para pegar en la ventana nueva:**

```
Modelo: Opus, esfuerzo alto.
Proyecto HomeLab / Vigía. Bloque 2 · Paso 4 de 11: bocetos, tanda 2 (7 pantallas).
Usa la skill vectorlab-ux-skills:page-patterns (nombra la plantilla de cada pantalla antes de dibujar) y frontend-design:frontend-design; revisa con vectorlab-ux-skills:viewports y vectorlab-ux-skills:empty-states (y dataviz si dibujas gráficas). Lee CLAUDE.md, «Global Constraints» y el «Bloque 2 · Paso 4 de 11» del plan docs/superpowers/plans/2026-11-29-bloque-2-diseno-esqueleto.md, y design/DESIGN.md (aprobado; su §12 recoge las piezas de la tanda 1). No leas otros pasos ni el plan del Bloque 1.
Cumple la «LEY: código fácil de leer y de depurar» de CLAUDE.md: una cosa por archivo, carpetas por tema, ideal 100–150 líneas, tope 200.
La tanda 1 está aprobada y no se cambia. Reúsala: design/mockups/styles/ (all.css carga todo; añade un archivo por tema nuevo si hace falta), shared/ (mockup.js: tema y ?state=; icons.js: iconos; app-shell.js: cabecera y menú con <body data-nav="…">) y un trozo por tarea en una carpeta con el nombre de la pantalla (como server/, apps/, app-detail/). Toma home.html y apps.html como modelo.
Crea las 7 pantallas: problems, problem-detail, timeline, alerts, backups, audit, settings. Añádelas a viewer/viewer.js (lista SCREENS, con sus estados y nota) y a la tabla de plantillas de index.html, y cambia «Bocetos, tanda 1 de 2» por las 13 pantallas. Mismo momento de ejemplo que la tanda 1 (hoy 10:45: nube con memoria alta, fotos se reinició sola a las 03:12, copias parada a propósito). Incluye un estado vacío donde tenga sentido (problemas, línea de tiempo, auditoría). Solo tokens.css y DESIGN.md; sin recursos externos. No escribas código de la app.
Antes de tocar nada, saca capturas de la tanda 1; al final compáralas píxel a píxel (no debe cambiar). Comprueba las 13 pantallas con Playwright a 375 y 1280 px, claro y oscuro: sin desbordamiento y sin errores de consola. Sirve design/ con python3 -m http.server en 127.0.0.1. Si el navegador del Playwright MCP está ocupado por otra ventana, no lo cierres: usa la librería playwright con un navegador propio (node + require de ~/.npm/_npx/<carpeta>/node_modules/playwright). Capturas al scratchpad. Comprueba con wc -l que ningún archivo pasa de 200.
Arin aprueba en el navegador (doble clic en design/mockups/index.html); itera aquí hasta su OK y anota en la bitácora «13 pantallas aprobadas por Arin (fecha)». Sin ese OK no empieza el Paso 5.
Al terminar: entrada en BITACORA.md y APRENDIZAJE.md, commit `docs: mockups batch 2 (block 2 step 4)`, reescribe «CONTINUAR AQUÍ» con el prompt del Bloque 2 · Paso 5 de 11 y cierre corto estilo WhatsApp.
```

---

## Historial

### 2026-11-30 — Bloque 2 · Paso 3 de 11: bocetos, tanda 1 (aprobada)
- **Hecho:** 6 bocetos en `design/mockups/` (`login`, `setup`, `home`, `server`, `apps`, `app-detail`) y visor `index.html` (cada pantalla a 375 × 812 y 1280 × 800, selector de estado, botón claro/oscuro, tabla pantalla → plantilla). Plantillas: entrar = formulario (entrada); asistente = formulario con pasos (se ve el paso 3, el QR); inicio = resumen; servidor = análisis; apps = lista; detalle de app = ficha (Resumen, Registros, ventana que pide el código). Estados: servidor y apps con vacío y error; entrar con sesión caducada y error. Todas cuentan el mismo momento de ejemplo.
- **Hecho (ley nueva):** `_shell.css` partido en 17 archivos por tema en `design/mockups/styles/` (cargados por `all.css`) y borrado; lo repetido en cada boceto pasa a `shared/` (`mockup.js` tema y estado, `icons.js`, `app-shell.js` cabecera y menú); trozos por tarea en `server/`, `apps/`, `app-detail/` y `viewer/`. Archivo más largo: 156 líneas.
- **Hecho:** `DESIGN.md` §12 con las piezas nuevas aprobadas (pestañas, cifra destacada, gráfica de líneas, ventana de confirmar, acciones de app, visor de registros, tablas estrechas, QR siempre oscuro sobre claro).
- **Verificado:** Playwright a 375 y 1280 px, claro y oscuro, las 14 vistas (56 combinaciones): sin desbordamiento horizontal, sin texto cortado en botones, sin errores de consola. Tras partir los archivos, las 56 capturas son idénticas píxel a píxel a las de antes. Abiertos con doble clic (file://): menú del móvil, enlaces con tema y visor funcionan. `wc -l`: ningún archivo pasa de 200. Revisado con las skills `viewports` (botones de página subidos a 44 px) y `empty-states` (vacío de servidor con botón principal).
- **Decidido (Claude):** el botón «Arrancar» sustituye a «Parar» cuando la app está parada (nunca un botón apagado); la imagen de cada app va bajo su nombre (la tabla cabe a 1280 px); en móvil la memoria pasa bajo el nombre; el QR queda oscuro sobre claro también en tema oscuro (único componente que mira el tema); los trozos comunes se cargan con un `<script>` pequeño para seguir abriendo los bocetos con doble clic (el plan solo preveía JavaScript para el tema). El navegador del Playwright MCP lo tenía ocupado otra ventana: no se cerró; se usó la librería playwright con un navegador propio.
- **Decidido (Arin):** centrar el QR en el móvil. **Tanda 1 aprobada por Arin (2026-11-30).**

### 2026-11-30 — Ley nueva: código fácil de depurar (antes del Paso 3)
- **Hecho:** «LEY NO NEGOCIABLE: código fácil de leer y de depurar» en `CLAUDE.md`; línea en «Global Constraints» del plan del Bloque 2; Paso 3 usa `design/mockups/styles/` en vez de `_shell.css`; Paso 5 añade `max-lines` 200 en ESLint. Prompt del Paso 3 actualizado.
- **Decidido (Arin):** lo importante es encontrar errores rápido; archivos de 100–150 líneas (tope 200), una cosa por archivo, carpetas por tema, sin dividir por dividir. Vale para front, back, pruebas, estilos y bocetos.
- **Visto:** hay un intento sin commit del Paso 3 en `design/mockups/` (`_shell.css` 604 líneas; `server` 324, `app-detail` 288, `apps` 266). Se aprovecha y se ordena en el Paso 3.

### 2026-11-29 — Bloque 2 · Paso 2 de 11: sistema de diseño
- **Hecho:** `design/DESIGN.md` (dirección, colores con su función y contraste, semáforo, letras, espacios, esquinas, sombras, iconos, movimiento, 10 componentes, estados vacío/cargando/error, reglas técnicas), `design/tokens.css` (todas las variables que fija el plan, más extras: `-soft` de cada estado, `border-strong`, `accent-hover`, alturas, capas, duraciones) y `design/preview.html` (muestrario con selector claro/oscuro y vista 375 px). `.playwright-mcp/` añadido a `.gitignore`.
- **Verificado:** contraste calculado con la fórmula WCAG para 38 pares por tema: texto ≥ 4,5 y bordes de controles y foco ≥ 3 en claro y oscuro (cifras en `DESIGN.md`). Playwright a 375 px y 1280 px, claro y oscuro: sin desbordamiento horizontal, letra mínima 12 px, solo 3 grosores (400/500/600), sombras en claro < 0,08, el menú del móvil abre y cierra, la barra lateral aparece desde 768 px. Capturas en el scratchpad. Se corrigieron en el camino: selector de periodo cortado, cabecera fija demasiado alta en el móvil y campos desalineados.
- **Decidido (Claude):** letra del sistema (nada que descargar, encaja con la CSP); un solo color de acción (azul petróleo) y verde/ámbar/rojo solo para estado; semáforo con forma propia (círculo, triángulo, octógono) + palabra; un único corte a 768 px; iconos estilo Lucide (`lucide-react` empaquetado). La dirección no se comparó con webs reales (UXKIN no está conectado).
- **DESIGN.md aprobado por Arin (2026-11-29).**

### 2026-11-29 — Bloque 2 · Paso 1 de 11: plan detallado del Bloque 2
- **Hecho:** `docs/superpowers/plans/2026-11-29-bloque-2-diseno-esqueleto.md` con 11 pasos: plan · `DESIGN.md` · bocetos en dos tandas (6 + 7) · monorepo y CI · base de datos y usuario por comando · login y sesiones · web con idiomas, tema y pantalla de entrar · imágenes y Compose · primer despliegue · comprobación final. Cada paso con su skill, sus archivos, sus nombres y sus pruebas.
- **Verificado:** el plan cubre cada punto del «Bloque 2» del mapa y F1/F14 del PRD; repaso de nombres entre pasos (config, tablas, rutas, contrato compartido). `ssh homelab`: no hay reinicio pendiente (`/var/run/reboot-required` no existe).
- **Decidido (Claude):** Caddy en la red del host atado a la IP de Tailscale y **ningún contenedor publica puertos** (la API se alcanza por la red interna de Docker): así, si Tailscale tarda en tener IP al arrancar, Caddy se reintenta solo. Pruebas de base de datos con PGlite (el Mint no tiene Docker; las imágenes se construyen en CI). Login en un solo formulario (usuario, contraseña y código). Bloqueo: desde el 5.º fallo, 1, 2, 4… hasta 60 min. Imágenes públicas en GHCR para no guardar tokens en el servidor. Secretos del servidor en `/opt/vigia/.env` (root, 600), cada contenedor ve solo los suyos.
- **Decidido (Claude):** nada del Bloque 2 reinicia el servidor ni toca red, firewall o systemd; la prueba «el panel vuelve solo tras reinicio» queda como fila P4 del checklist, junto con P3.
- **Riesgo anotado:** las actualizaciones automáticas pueden reiniciar el servidor a las 04:30 (Y1). Se comprueba antes del despliegue (Paso 10).

### 2026-11-29 — Bloque 1 · Paso 12: comprobación final (cerrado con pendientes)
- **Hecho:** `12-lynis-after.sh`; Lynis «después», checklist completo, nmap desde el Mint, ping desde el servidor, `check-connection.sh`. Apartado «Step 12» en `blindaje.md`, README con estado, filas P1–P3 en `CHECKLIST.md`.
- **Verificado:** Lynis **70** (antes 60), 0 avisos (antes 1). `checklist.sh` completo: 34 PASS, 0 FAIL. `check-connection.sh --require-tailscale` C1–C6 PASS. nmap a la IP de casa: 100 puertos más usados, todos filtrados; el escaneo de los 65535 no se repitió (tardó más de 24 min; el del Paso 10 ya había dado 0 abiertos). Escuchando en el servidor: solo loopback, Tailscale (SSH) y DNS local. `ping` del servidor al router falla (aislamiento). shellcheck sin avisos.
- **NO hecho (Arin no está delante, decidido 2026-11-29):** tapa cerrada 2 h (P1), cargador 5 min (P2), reinicio completo con tapa cerrada (P3), BIOS B1–B3, router R1–R7. Por tanto los puntos «tras reinicio completo» del «Terminado cuando» del Bloque 1 **no están demostrados**.
- **Decidido (Claude):** no reiniciar por SSH aunque se pudiera: el último reinicio fue antes de crear el archivo de red del cable (Paso 11); con wifi apagado, un fallo dejaría el servidor inalcanzable sin nadie delante. Primer Lynis 70 y no más: las 42 sugerencias restantes son menores y quedan aceptadas.
- **Pendiente:** P1–P3, B1–B3, R1–R7, sitio de los papeles.

### 2026-11-29 — Bloque 1 · Paso 11: cable, emergencia, BIOS y router pendientes
- **Hecho:** `eno1` por DHCP con vuelta atrás de 10 min (`11-cable.sh`, `11-confirm.sh`), wifi y Bluetooth apagados con `rfkill`; `11-ufw-sysctl.sh` (ufw volvía a poner `log_martians=0`); `docs/seguridad/emergencia.md` con 6 casos; apartado «Step 11» en `blindaje.md` (incluye riesgo aceptado: disco sin cifrar); B1–B3 y R1–R7 en `CHECKLIST.md`.
- **Verificado:** `check-connection.sh --require-tailscale` C1–C6 PASS con el cable; tras confirmar, `checklist.sh F` PASS F1–F6 y `Y` PASS Y1–Y7 (Y6 e Y7 por fin). shellcheck sin avisos.
- **Decidido (Arin):** BIOS y router quedan **PENDIENTES** porque no está delante del servidor ni del router (router Digi, opciones limitadas según modelo). Sin reinicio tras la BIOS, el chequeo «SSH sigue tras el reinicio de la BIOS» queda para cuando se haga.
- **Decidido (Claude):** el sitio de los papeles queda como hueco en `emergencia.md` hasta que Arin lo diga.
- **Pendiente:** B1–B3, R1–R7, sitio de los papeles.

### 2026-11-29 — Bloque 1 · Paso 10: Firewall
- **Hecho:** `ufw` (entra solo por `tailscale0`, sale todo menos la red de casa), servidor y contenedores sin acceso a otros aparatos de casa salvo DNS/DHCP del router (cadena `DOCKER-USER` en `after.rules`). Scripts `10-firewall.sh` y `10-confirm.sh`, grupo `F` (F1–F6) en `checklist.sh` y `CHECKLIST.md`, apartado «Step 10» en `blindaje.md`. Se instaló `iputils-ping` (faltaba).
- **Verificado:** «antes»: FAIL F1–F6. Tras aplicar: `check-connection.sh --require-tailscale` C1–C6 PASS con sesión nueva, vuelta atrás cancelada, PASS F1–F6. `nmap` desde el Mint a la IP de casa del servidor: 65535 puertos `filtered`, ninguno abierto. Tras `reboot`: C1–C6 y F1–F6 PASS otra vez. shellcheck sin avisos.
- **Decidido (Claude):** F5/F6 usan el router como «aparato de casa» (responde a ping y queda bloqueado por la regla). `tailscale ping` iba directo por la red de casa en ese momento; con el bloqueo puede pasar a relé, es normal.
- **Pendiente:** Y6 e Y7. El cable está enchufado pero `eno1` no tiene IP (solo `wlo1` está configurada); se resuelve al inicio del Paso 11.

### 2026-11-29 — Bloque 1 · Paso 9: Docker
- **Hecho:** Docker oficial (repositorio de Docker), usuario de Arin fuera del grupo `docker`, `daemon.json` con publicación por defecto en `127.0.0.1` y logs con tope. Script `09-docker.sh`, grupo `D` (D1–D5) en `checklist.sh` y `CHECKLIST.md`, apartado «Step 9» en `blindaje.md`.
- **Verificado:** «antes»: FAIL en D1, D3, D5 (D2 pasaba). Tras el script: `hello-world` corre y PASS D1–D5 (D5 con contenedor de prueba real). `check-connection.sh --require-tailscale` C1–C6 PASS. shellcheck sin avisos.
- **Decidido (Claude):** D4 aceptaba mal la IP de Tailscale (viene como `IP%tailscale0`); corregido. Docker se usa con `sudo`, sin grupo.
- **Pendiente:** Y6 e Y7 (cable y apagar wifi).

### 2026-11-29 — Bloque 1 · Paso 8: Sistema
- **Hecho:** actualizaciones automáticas (reinicio a las 04:30), fail2ban en SSH, apagados multipathd, open-iscsi/iscsid, apport y lxd-installer (elegidos por Arin), valores de red endurecidos (sin tocar `ip_forward`). Script `08-system.sh`, grupo `Y` (Y1–Y7) en `checklist.sh` y `CHECKLIST.md`, apartado «Step 8» en `blindaje.md`.
- **Verificado:** «antes»: FAIL en Y1, Y2, Y3, Y5, Y6, Y7 (Y4 ya pasaba). Prueba seca `unattended-upgrade --dry-run` OK. Tras `reboot`: `check-connection.sh --require-tailscale` C1–C6 PASS y PASS Y1–Y5. shellcheck sin avisos.
- **Decidido por Arin:** dejar el wifi encendido por ahora.
- **Pendiente (Y6, Y7 en FAIL a propósito):** el servidor sale por wifi (`wlo1`), no por cable. El script salta `rfkill` en ese caso (el plan lo manda: solo si sale por cable). Hay que conectar el cable, apagar wifi/Bluetooth y repetir `checklist.sh Y` antes del Paso 12.
- **Decidido (Claude):** se instaló también el paquete `rfkill` (no venía). `cups`, `avahi`, `ModemManager` y `bluetooth` no existían, no hubo nada que apagar.

### 2026-11-29 — Bloque 1 · Paso 7: SSH endurecido
- **Hecho:** SSH solo con llave, solo el usuario de Arin, sin root, sin reenvíos, 3 intentos y 30 s; escucha solo en la IP de Tailscale (también tras reiniciar). Scripts `07-ssh.sh` y `07-confirm.sh` con vuelta atrás de 10 minutos; grupo `S` (S1–S8) en `checklist.sh` y `CHECKLIST.md`; apartado «Step 7» en `blindaje.md`. T5 anotado como confirmado por Arin (2026-11-29); el iPhone sigue viendo `homelab`.
- **Verificado:** «antes»: FAIL en S1, S3, S4, S6, S7 (S2, S5, S8 ya pasaban). Con sesiones nuevas antes de confirmar: `ssh homelab whoami` entra; sin llave → `Permission denied (publickey)`; root → rechazado; por la red de casa → conexión rechazada. Tras confirmar: PASS S1–S8. Tras `reboot` sin tocar el portátil: `check-connection.sh --require-tailscale` C1–C6 PASS y el puerto 22 solo en la IP de Tailscale. shellcheck sin avisos.
- **Decidido (Claude):** el plan decía solo `FreeBind=yes` en el socket; con `ssh.socket` el `ListenAddress` se ignora, así que el socket lleva también `ListenStream=` vacío + la IP de Tailscale, y el script reinicia además `ssh` para soltar los puertos viejos. Riesgo si me equivoco: SSH escucharía en todo; S7 lo comprueba y salió bien.
- **Ojo:** la entrada por la red de casa (`homelab-lan`) ya no funciona. La salida de emergencia es el teclado del portátil.

### 2026-11-29 — Bloque 1 · Paso 6: Tailnet Lock
- **Hecho:** candado de Tailscale activo con Mint y servidor como únicos aparatos de confianza; el iPhone y demás quedaron firmados al activarlo. 3 claves de desactivación a papel (lanzado por Arin, sin log, nunca en chat ni repo). Punto `T7` en `checklist.sh`/`CHECKLIST.md`; T6 anotado con fecha (captura de la consola). Apartado «Step 6» en `blindaje.md` y borrador `docs/seguridad/emergencia.md` (dónde está el papel; sin secretos).
- **Verificado:** `tailscale lock status` = ENABLED con las 2 claves de confianza; `PASS T7` en el servidor; `check-connection.sh` todo PASS (C1–C6).
- **Decidido:** no se activa la aprobación manual de aparatos de la consola: Tailscale no deja usarla junto al candado y el candado ya cubre ese riesgo. Los avisos de aparato nuevo quedan para Vigía (Bloque 5). El número de claves de desactivación se fijó en 3.
- **Pendiente:** T5 (reglas guardadas) sin confirmar por Arin. El iPhone sigue viendo `homelab` en verde (confirmado por Arin).

### 2026-11-29 — Bloque 1 · Paso 5: Tailscale en servidor, Mint e iPhone
- **Hecho:** Tailscale instalado en el servidor con el repositorio oficial (`05-tailscale.sh`), conectado con etiqueta `tag:homelab` y sin Tailscale SSH; Mint e iPhone en la misma red. `ssh homelab` va ya por la IP de Tailscale (el SSH por la red de casa sigue como salida de emergencia, `homelab-lan`). Reglas en `infra/tailscale/policy.hujson` (solo 22 y 443, el servidor no inicia conexiones, sin Funnel). Grupo `T` en `checklist.sh`.
- **Cómo se verificó:** checklist T1–T4 en PASS en el servidor; `check-connection.sh` C1–C6 en PASS (C4 ya por Tailscale); desde el Mint el puerto 22 del servidor abre y el 80 da tiempo agotado; shellcheck sin avisos reales; el servidor resuelve nombres bien. El iPhone aparece en `tailscale status` con el servidor.
- **No verificado:** que la consola aceptó las reglas y que la caducidad de llave está activa en Mint e iPhone (T5 y T6 son MANUAL: Arin no lo confirmó en el chat). El puerto 80 cerrado indica que las reglas actúan, pero no sustituye el visto bueno de la consola.
- **Decidido:** el bloque `tests` de la consola lleva el login real, así que no va en el repo (queda comentado en el archivo). DNS del Mint fijado a 1.1.1.1 y 9.9.9.9 por el choque del DNS del router (100.x) con Tailscale; el del servidor funciona y se deja hasta apagar su wifi (Paso 8).
- **Ojo para el Paso 6:** el plan llama `T5` a la comprobación del candado, pero `T5` y `T6` ya son MANUAL; la del candado será `T7`.

### 2026-11-29 — Bloque 1 · Paso 4: cuentas blindadas y repo en GitHub
- **Hecho:** Google, GitHub, Cloudflare y Tailscale con segundo paso sin SMS (Google: SMS quitado como segundo paso), códigos de recuperación en papel, sesiones de Google revisadas. Repo público `vigia` en GitHub, correo `noreply` en todos los commits (los 2 antiguos reescritos antes del primer push), `main` sin push forzado ni borrado, escaneo de secretos, bloqueo de push con secretos y avisos de Dependabot. Apartado «Cuentas» en `docs/seguridad/blindaje.md` y puntos MANUAL A1–A6 en `CHECKLIST.md`.
- **Cómo se verificó:** `gitleaks git` sobre todo el historial: sin fugas; búsqueda de IPs, correo, usuario y teléfono: solo una IP de ejemplo en una prueba; `gh repo view`: público; API de protección de `main`: force pushes y borrado en `false`; escaneo de secretos y push protection `enabled`; alertas de Dependabot activas (204); Arin confirmó cada cuenta con capturas.
- **No verificado:** la prueba de «push forzado a `main` rechazado» no se ejecutó (el sistema bloqueó el intento de forzar un push). La protección está confirmada por la API, no por el rechazo real.
- **Decidido por Arin:** Google conserva el SMS al principio y luego lo quitó; repo público; Tailscale con GitHub en vez de Google (más fácil que rehacerlo). Groq no ofrece segundo paso: queda protegida por su login con GitHub.
- **Decidido por Claude:** la protección de rama no exige pull requests (un solo mantenedor). `gh` ya estaba iniciado en el Mint.

### 2026-11-29 — Bloque 1 · Paso 3: comprobador, Lynis «antes», nombre y tapa cerrada
- **Hecho:** `check-connection.sh` (C1–C6: llave, conexión, usuario, Tailscale, calor, batería), `lib.sh`, `checklist.sh` (grupo L), `CHECKLIST.md`, `03-baseline.sh`, `local.env` en el servidor (fuera del repo) y apartado del Paso 3 en `docs/seguridad/blindaje.md`.
- **Lynis «antes»: 60/100.** Un aviso (paquetes vulnerables, arreglado con la actualización de 41 paquetes). Sin firewall, SSH sin endurecer y sin fail2ban: se tratan en los Pasos 7, 8 y 10.
- **Cómo se verificó:** bats 12/12 (primero fallaron, luego pasaron); shellcheck -x sin avisos; checklist L: antes FAIL en L2, después de reiniciar PASS L1–L3; con la tapa cerrada conecta a los 2, 5 y 10 minutos (27 °C); batería 62 % cargando, salud 100 %.
- **Decidido:** el plan esperaba FAIL en L1–L3, pero L1 y L3 ya pasaban de antes; no cambia nada (el script los deja fijos igualmente). `check-connection.sh` usa `ssh -T` para no sacar el aviso de terminal. C4 sigue en AVISO hasta el Paso 7.
- **Pendiente visto:** el servidor sigue saliendo por wifi (`wlo1`); se revisa en el Paso 10.

### 2026-11-29 — Bloque 1 · Paso 1: plan detallado del blindaje
- **Hecho:** plan del Bloque 1 en `docs/superpowers/plans/2026-11-29-bloque-1-blindaje.md` (skill writing-plans), 12 pasos: plan · repo + llave · comprobador + Lynis antes + tapa · cuentas + GitHub · Tailscale · Tailnet Lock · SSH endurecido · sistema · Docker · firewall · BIOS + router + emergencia · comprobación final. Cada paso dice quién teclea cada orden y cómo se comprueba.
- **Decidido por Arin:** los comandos con `sudo` van en scripts del repo; Claude los copia al servidor y Arin los lanza en una terminal del Mint con `ssh -t homelab "sudo bash …"`, escribiendo él la contraseña; Claude comprueba después leyendo el log, sin sudo. Vale también para los bloques siguientes.
- **Decidido por Claude (dentro del plan):** cada punto tiene su comprobación en `checklist.sh` que se escribe antes del script (primero falla, luego pasa); vuelta atrás automática de 10 minutos al tocar SSH y firewall; SSH escucha solo en la IP de Tailscale con arranque seguro tras reinicio; Docker publica por defecto solo en 127.0.0.1 y sus contenedores tampoco llegan a la red de casa; valores de casa (IPs, usuario) en `local.env` del servidor, fuera del repo; correo `noreply` de GitHub en los commits.
- **Pendiente para Arin en el Paso 4:** repo público ya (recomendado: la protección de rama solo es gratis en públicos) o privado hasta el Bloque 10.
- **Idea apuntada fuera del plan:** limitar la carga de la batería al 80 % (`docs/IDEAS.md`).
- **Verificación:** repaso del plan contra F0, §9.5 A–F y el «Terminado cuando» del mapa: cada punto tiene paso y comprobación. No se tocó el servidor.

### 2026-11-29 — Mapa completo de la v1
- **Hecho:** mapa de los 10 bloques en `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md` (skill writing-plans): qué consigue cada bloque, qué necesita y entrega, pasos aproximados (unos 87), qué hace Arin y cuándo está terminado. Sin v2 y sin detalle paso a paso.
- **Decidido por Arin:** orden plan → servidor (Bloque 1) → diseño (Bloque 2) → código. Mint Cinnamon como ordenador de trabajo; portátil con Ubuntu Server como servidor, por cable. Claude toca el servidor con `ssh homelab "comando"` y Arin aprueba cada uno; no se trabaja dentro del servidor. Bloque 1 incluye el nombre `homelab`, llave con frase de paso, script de comprobación y funcionar con la tapa cerrada (aviso de calor y batería). Gustos de interfaz para `DESIGN.md`: menú hamburguesa, interruptores, pasos guiados y control segmentado; bocetos vistos en el navegador antes de programar.
- **Decidido por Claude (dentro del mapa):** primer despliegue en el servidor al final del Bloque 2; contenedor de prueba pequeño desde el Bloque 3; máquina virtual en el Mint para probar la instalación (Bloque 9); el repo y gitleaks nacen en el Bloque 1.
- **Pendiente para el Bloque 1 · Paso 1:** cómo se ejecutan los comandos con `sudo` sin que Claude vea la contraseña (recomendación en el mapa).
- **Idea apuntada fuera del plan:** ver en el panel si la tapa está abierta o cerrada (`docs/IDEAS.md`).
- **Verificación:** repaso del mapa contra cada requisito del PRD (F0–F14, §9.5, §10, §14); se añadieron tres puntos que faltaban (aviso de aparato nuevo en Tailscale, auto-vigilancia del panel, arranque solo tras reinicio). Comprobado que el archivo tiene los 10 bloques.

### 2026-11-29 — Revisión 4 del PRD: pantallas, idiomas y utilidades
- Decidido por Arin: diseñar todas las pantallas de una vez al empezar el Bloque 2; panel en español e inglés; diez utilidades de solo mirar y avisar (F13); regla de «ideas para después» (`docs/IDEAS.md`, regla 9 de `CLAUDE.md`).
- La v1 pasa a unas 12 semanas.

### 2026-11-29 — Revisión 3 del PRD: seguridad reforzada
- Añadida §9.5: cuentas con passkey sin SMS (Google como raíz), Tailnet Lock y reglas de Tailscale, SSH endurecido, Docker sin puertos en 0.0.0.0, Lynis, BIOS, router (UPnP off), hoja de emergencia, cabeceras del panel, cadena de suministro, copias con prueba de restauración.
- Riesgo aceptado: disco sin cifrar. Fuera de v1: passkey para el panel. En v2: firma de imágenes.
- Añadido también: router Digi (sin reenvíos ni DMZ, WPS off, gestión remota off, red de invitados), servidor que no confía en la red de casa y que no puede hablar con los demás aparatos de casa.
- Confirmado por Arin: el portátil va por cable LAN al router; se apagan wifi y Bluetooth del servidor.
- El Bloque 1 crece (unos 2 pasos más). El prompt de «CONTINUAR AQUÍ» sigue valiendo.

### 2026-11-29 — Revisión 2 del PRD aprobada
- Método de trabajo de Arin escrito como ley en `CLAUDE.md` (bloques y pasos numerados, /estado, cierre corto y no técnico).
- Decidido por Arin: Vigía debe poder instalarlo otra persona en su servidor (instalador + asistente de primera vez).
- Propuesto por Claude: la clave de Groq se pega desde Ajustes → Conexiones, con botón «Probar», en vez de un archivo escondido.
- Decidido por Arin: primero Vigía (v1) y después «tu propio Render» (v2); sus apps se suben a mano en el Bloque 8.
- Decidido por Arin: mapa completo ahora y plan detallado de cada bloque en su Paso 1.
- PRD actualizado: F11 (instalación), F12 (Conexiones), 10 bloques, dominio configurable, nuevas amenazas.

### 2026-11-29 — PRD aprobado
- **Hecho:** conversación de diseño (brainstorming) y PRD completo en `docs/superpowers/specs/2026-11-29-panel-homelab-design.md`. Un revisor independiente lo leyó como si fuera a construirlo; sus dudas se resolvieron con Arin.
- **Decisiones de Arin:** todo el esfuerzo en un panel propio; mirar + acciones simples; IA dentro del panel; apps de prueba privadas con simulador de visitas; mercado España/teletrabajo; v1 (blindaje + Vigía) y después v2 (despliegue tipo Render); semáforo y dos niveles de explicación; alertas por PWA (iPhone); IA Groq; dominio mimbri.com para todo (panel.mimbri.com privado, vigia.mimbri.com demo, alertas@mimbri.com).
- **Decisiones de Claude (aprobadas con el PRD):** TypeScript en todo; «portero» (gatekeeper) separado del panel; PostgreSQL + pg-boss (sin Redis); Tailscale + Caddy; PWA con notificaciones push + vigilante externo; IA con adaptador: Groq gratis como principal, Claude de respaldo; código en inglés; repo público; retención 30 días / 1 año.
- **Descartado:** instalar ECC (github.com/affaan-m/ecc). Se solapa con superpowers, gasta contexto y no aporta nada para este proyecto.
- **Verificación:** revisión independiente del PRD hecha; sin código todavía.
- **Pendiente:** aún no hay repositorio git; se crea en el plan.

### 2026-11-29 — Agentes `lector` (Haiku) y `programador` (Sonnet)
- Decidido por Arin: orquestador planifica, Haiku lee, Sonnet programa, para ahorrar tokens.
- Hecho: `.claude/agents/lector.md` y `.claude/agents/programador.md`; sección «Agentes de ahorro» en `CLAUDE.md`. El prompt de «CONTINUAR AQUÍ» (mapa de la v1) no cambia.
- Verificación: archivos creados; se cargan al abrir un chat nuevo en esta carpeta.
- Descartado: ub-mode (choca con el método, gasta tokens, manda borrar y hacer push).

### 2026-11-29 — Bloque 1 · Paso 2: repo con gitleaks y llave SSH
- **Hecho:** repo con `.gitignore`, candado `.githooks/pre-commit` (gitleaks) y `README.md`; llave `ed25519` con frase de paso; `ssh homelab` entra sin contraseña; carpeta `~/blindaje/logs/` en el servidor; `infra/blindaje/ssh-config.example`; `docs/seguridad/blindaje.md`.
- **Cómo se verificó:** commit con token falso `ghp_…` rechazado por gitleaks; `ssh -o BatchMode=yes homelab "whoami && hostname"` devuelve usuario y `homelab` sin pedir nada; `git log` con el primer commit.
- **Decidido:** gitleaks ya estaba (8.30.1), no se instaló por apt (traía 8.16). Se usó un programa de una orden para crear/copiar la llave porque a Arin le costaba teclear; no está en el repo (lleva IP y usuario). Pendiente en el Mint: `sudo apt install shellcheck bats` antes de escribir scripts del Paso 3. Se vio que el servidor sale por wifi (`wlo1`), no por el cable: se revisa en el Paso 10 (firewall) y en el Paso 3 si el cable no se usa.
