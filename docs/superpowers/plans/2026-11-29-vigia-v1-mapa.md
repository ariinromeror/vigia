# Vigía v1 — Mapa completo (10 bloques)

> **Para quien ejecuta:** esto es el **mapa**, no un plan paso a paso. El plan detallado de cada bloque se escribe en su **Paso 1** con `superpowers:writing-plans`, leyendo este mapa, `BITACORA.md`, el PRD y el código ya hecho. Para ejecutar cada paso, Claude elige la skill que convenga y la nombra en el prompt (ley de `CLAUDE.md`). Una ventana = un paso.

**Objetivo:** llevar Vigía v1 de cero a terminado y enseñable: servidor blindado, panel privado que vigila, agrupa errores, los explica con IA, avisa al móvil y permite acciones simples con TOTP; instalable por otra persona y con demo pública.

**Arquitectura:** portero (`gatekeeper`) como único dueño de Docker y del host; API + web (Fastify + React) sin acceso al host; worker con pg-boss; PostgreSQL; Caddy escuchando solo en Tailscale. Cero puertos abiertos a internet.

**Tecnología:** TypeScript estricto, Node.js LTS, pnpm workspaces, Fastify + WebSocket, React + Vite, Zod, PostgreSQL + Drizzle, pg-boss, Caddy, Tailscale, Web Push (PWA), Vitest, Playwright, Docker Compose, GitHub Actions, Cloudflare (DNS, Pages, Email Routing).

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (revisión 4, aprobada). Fuera de este mapa: la versión 2 (§20).

---

## Decisiones de Arin que fija este mapa

- **Orden:** plan → servidor (Bloque 1) → diseño de pantallas (Bloque 2) → código (resto del Bloque 2 en adelante). Se mantiene el orden del PRD.
- **Equipos:**
  - **Ordenador de trabajo:** Linux Mint Cinnamon (Ryzen 5, 16 GB). Aquí viven el código, las pruebas y Claude Code.
  - **Servidor:** portátil con Ubuntu Server ya instalado (i3, 2 núcleos, 4 GB), por **cable LAN** al router.
- **Forma de trabajar con el servidor:**
  - Claude toca el servidor desde el Mint con `ssh homelab "comando"`; **Arin aprueba cada comando** en el aviso de permisos.
  - No se trabaja **dentro** del servidor (poca RAM): nada de Claude Code ni de editar código allí. El servidor solo ejecuta lo que se despliega.
  - Terminal SSH en VS Code: opcional, **solo para mirar**.
- **Gustos de interfaz (entrada de F14, Bloque 2):** menú hamburguesa en móvil, interruptores (toggle), pasos guiados (stepper) y control segmentado. Quedan como componentes en `DESIGN.md`. Los bocetos se ven en el navegador y se aprueban **antes** de programar.
- **Idea apuntada y fuera del plan:** mostrar en el panel si la tapa está abierta o cerrada → `docs/IDEAS.md`.

## Reglas que valen en todos los bloques

- Ley de `CLAUDE.md`: bloques y pasos numerados («Bloque 3 · Paso 2 de 9»), una ventana = un paso, `/estado`, bitácora, `APRENDIZAJE.md` con 3 preguntas de entrevista, cierre corto, prompt en «CONTINUAR AQUÍ».
- Nada nuevo a mitad de camino: toda idea va a `docs/IDEAS.md`.
- Chat en español; código, nombres, commits, README y ADRs en inglés (`gatekeeper`, etiqueta `vigia.manageable=true`, `getHostStatus`, `listApps`…).
- Secretos nunca en el chat ni en el repo. Tampoco IPs reales ni datos personales de más en el repo público.
- 0 puertos abiertos a internet. Ningún contenedor publica en `0.0.0.0` (solo `127.0.0.1` o la IP de Tailscale).
- Presupuesto: stack del panel < 500 MB de RAM en reposo, CPU < 10 % de media; portero < 60 MB.
- Un error aparece en el panel en < 5 s.
- Retención: logs crudos 30 días; problemas y métricas agregadas 1 año; copias locales 14 días; aviso con disco > 85 %.
- Sesión: argon2id + TOTP; caducidad 30 min sin uso / 12 h máximo; cookie `HttpOnly`, `Secure`, `SameSite=Strict`.
- Portero: lista cerrada, peticiones firmadas HMAC-SHA256 con marca de tiempo + nonce, ventana de 30 s.
- Pruebas: Vitest y Playwright; cobertura ≥ 80 % en portero y seguridad.
- Pantallas: móvil desde 375 px, modo claro y oscuro, español e inglés con todos los textos en archivos de traducción. Cada bloque que crea pantallas sigue los bocetos aprobados y termina con `vectorlab-ux-skills:ux-audit`.
- IA de pago solo con tope de 5 €/mes.

## Riesgos que el mapa vigila (lo que más puede doler)

1. **Quedarse fuera del servidor** al cambiar SSH o el firewall. → Bloque 1: orden seguro (llaves → Tailscale → firewall al final), una sesión nueva probada antes de cerrar la vieja, Arin delante del portátil, y prueba de **reinicio completo** con acceso después.
2. **El portátil se calienta o se estropea la batería** con la tapa cerrada y siempre enchufado. → Bloque 1: prueba larga con la tapa cerrada y aviso de calor y batería en el script de comprobación; Bloque 5: alertas de verdad.
3. **Docker abre un puerto saltándose el firewall.** → Checklist del Bloque 1, revisión del `docker-compose` en Bloques 2 y 8, escaneo externo en Bloque 10.
4. **Secretos o datos personales en el repo público.** → gitleaks antes de cada commit desde que existe el repo (Bloque 1) y en CI (Bloque 2); revisión de datos personales antes de hacer público el repo.
5. **4 GB de RAM no llegan.** → Límites de memoria por contenedor desde el primer despliegue (Bloque 2), medición en Bloque 3 y medición final publicada en Bloque 8.

## Punto abierto que resuelve el Bloque 1 · Paso 1

**`sudo` pide contraseña (§9.5 C), pero `ssh homelab "comando"` no puede escribirla.** Claude no debe ver nunca esa contraseña. El plan del Bloque 1 tiene que decir cómo se ejecutan los comandos con `sudo`. Recomendación de Claude: los comandos sin `sudo` (mirar y comprobar) los lanza Claude; los que llevan `sudo` los prepara Claude en un script del repo y Arin los ejecuta en una terminal con `ssh -t homelab` escribiendo él la contraseña; después Claude comprueba el resultado. Esto usa la terminal para algo más que mirar, así que lo decide Arin en ese paso.

Lo mismo con la **frase de paso** de la llave: Arin la escribe una vez por sesión (agente de llaves del Mint) y Claude solo usa la llave ya desbloqueada. El script de comprobación avisa claro si la llave no está cargada.

---

## Bloque 1 — Blindaje del servidor (semana 1)

**Qué consigue:** el portátil queda cerrado como una caja fuerte, funciona con la tapa cerrada y Claude puede trabajar en él desde el Mint escribiendo `homelab`.

**Contenido (F0 + §9.5 A–F):**
- **Nombre fácil `homelab`:** llave ed25519 **con frase de paso** creada en el Mint, entrada `Host homelab` en `~/.ssh/config`, y después nombre de Tailscale. Script `infra/blindaje/check-connection.sh` que comprueba: llave cargada, conexión, usuario, que va por Tailscale, temperatura y batería.
- **Tapa cerrada:** logind ignora el interruptor de la tapa (`HandleLidSwitch`, `HandleLidSwitchExternalPower`, `HandleLidSwitchDocked` = `ignore`), la pantalla se apaga sola, aviso de calor y de batería (sensores del equipo), prueba de un buen rato con la tapa cerrada midiendo la temperatura.
- **Cuentas** (Arin con guía): Google como raíz con passkey o app de códigos y sin SMS; Tailscale, GitHub, Cloudflare y Groq igual; códigos de recuperación en papel.
- **Tailscale:** en servidor, Mint e iPhone; etiqueta del servidor; Tailnet Lock; reglas en `infra/tailscale/policy.hujson` (solo aparatos de Arin, solo 22 y 443); Funnel y Serve apagados; caducidad de llave en aparatos personales.
- **SSH endurecido:** solo llaves, sin contraseña, sin root, `AllowUsers`, solo por Tailscale; `sudo` con contraseña.
- **Firewall al final:** entrada solo por `tailscale0`; salida bloqueada hacia la red de casa salvo router y DNS.
- **Sistema:** actualizaciones automáticas con reinicio programado, fail2ban, servicios sobrantes fuera, AppArmor, ajustes de red seguros, wifi y Bluetooth apagados (con el cable comprobado), Docker oficial con el usuario **fuera** del grupo docker.
- **Lynis:** nota **antes** (al empezar) y **después** (al terminar).
- **Físico y router (Arin):** BIOS con contraseña, sin arranque USB, Secure Boot si se puede; router Digi: contraseña cambiada, UPnP y WPS fuera, sin reenvíos ni DMZ, gestión remota fuera si se deja, firmware al día, red de invitados si existe.
- **Repo:** `git init`, gitleaks antes de cada commit, repo en GitHub con protección de la rama principal y avisos de seguridad.
- **Documentos:** `infra/blindaje/` (scripts + checklist con un comando por punto), `docs/seguridad/blindaje.md` (qué y por qué, notas de Lynis), `docs/seguridad/emergencia.md` (hoja de emergencia).

**Orden obligatorio:** llaves SSH probadas → Tailscale probado → SSH endurecido → firewall, comprobando el acceso en cada paso con el portátil delante como salida de emergencia. Los primeros comandos los escribe Arin en el propio portátil; desde que `ssh homelab` funciona, Claude por SSH con la aprobación de Arin.

**Necesita:** este mapa; el servidor con Ubuntu Server instalado y cable LAN.

**Entrega al siguiente:** `ssh homelab` funcionando por Tailscale; servidor blindado con Docker listo; repo en GitHub con gitleaks; cuentas protegidas; hoja de emergencia.

**Pasos aprox.:** 12 (Paso 1 = plan detallado, sin servidor; último = comprobación completa y prompt del Bloque 2 · Paso 1).

**Skills para ejecutar:** `superpowers:executing-plans`, `superpowers:verification-before-completion`.

**Arin con sus manos:** desde el Paso 2, servidor **encendido, con pantalla, teclado y cable**, y Arin delante. Escribe los primeros comandos en el portátil, la frase de paso de la llave y la contraseña de `sudo`; protege sus cuentas; aprueba Tailscale en el iPhone; entra en la BIOS y en el router.

**Terminado cuando:**
- El checklist de `infra/blindaje/` pasa entero (cada punto con su comando y su salida esperada).
- `check-connection.sh` da todo correcto con la tapa cerrada.
- Tras un **reinicio completo**, `ssh homelab` vuelve a funcionar sin tocar el portátil.
- Desde la red de casa (sin Tailscale) no se llega al servidor; desde el servidor no se llega a otros aparatos de casa.
- La nota de Lynis ha subido y está en `blindaje.md`.

---

## Bloque 2 — Diseño de pantallas y esqueleto del panel (semanas 2–3)

**Qué consigue:** primero se decide **cómo se ve** todo el panel, con dibujos que Arin aprueba en el navegador. Después nace el proyecto de código y se puede entrar al panel con contraseña y código del móvil, ya en el servidor.

**Contenido:**
- **Sistema de diseño (F14)** con `website-design:web-design-system` → `DESIGN.md`: colores con su función, tipografía, espacios, bordes, sombras, claro y oscuro. Semáforo legible sin color (icono + texto). **Componentes obligatorios:** menú hamburguesa en móvil, interruptor (toggle), pasos guiados (stepper, para el asistente de primera vez) y control segmentado (rangos de gráfica 1 h / 24 h / 7 d / 30 d / 1 año, idioma, claro/oscuro).
- **Bocetos de las 13 pantallas** de la lista cerrada (entrar · asistente · inicio · servidor · apps · detalle de app · problemas · detalle de problema · línea de tiempo · alertas y reglas · copias · auditoría · ajustes) con `vectorlab-ux-skills:page-patterns`: HTML estático en `design/mockups/`, móvil 375 px y escritorio, claro y oscuro. Arin los abre en el navegador del Mint y los aprueba. **Sin su OK no se programa.** Aprobados = fijos.
- **Monorepo** (pnpm: `apps/api`, `apps/web`, `apps/gatekeeper`, `apps/worker`, `packages/shared`), TypeScript estricto, lint.
- **CI** en GitHub Actions: tipos, lint, pruebas, `pnpm audit`, gitleaks, build de imágenes, Trivy; acciones fijadas por versión exacta y con permisos mínimos; Dependabot.
- **PostgreSQL + Drizzle** con migraciones; datos con `server_id` desde el principio.
- **Esqueleto API + web** con español e inglés (archivos de traducción, idioma del navegador, selector) y tema claro/oscuro.
- **Login:** usuario creado por comando, contraseña argon2id, TOTP obligatorio, sesiones, CSRF, bloqueo progresivo.
- **Primer despliegue en el servidor:** Docker Compose con límites de memoria y arranque solo tras reinicio (`restart: unless-stopped`, comprobaciones de salud), Caddy **solo en la IP de Tailscale** con cabeceras estrictas (CSP, HSTS, sin incrustar), `server.mimbri.com` apuntando a la IP de Tailscale, certificado por desafío DNS con token limitado a la zona. **Antes de tocar DNS se listan los registros actuales de mimbri.com y Arin aprueba cualquier cambio.** (Decisión de Claude: desplegar ya aquí para que cada bloque siguiente se compruebe en el servidor real.)

**Necesita del anterior:** servidor blindado con Docker, `ssh homelab`, Tailscale en Mint e iPhone, repo en GitHub, cuenta de Cloudflare protegida.

**Entrega al siguiente:** `DESIGN.md` y bocetos aprobados; monorepo con CI en verde; base de datos con migraciones; login con TOTP funcionando en `server.mimbri.com` desde el móvil por Tailscale; forma de desplegar repetible.

**Pasos aprox.:** 11 (plan · `DESIGN.md` · bocetos en dos tandas · código · despliegue · comprobación).

**Skills para ejecutar:** `website-design:web-design-system`, `vectorlab-ux-skills:page-patterns`, `frontend-design:frontend-design`, `superpowers:test-driven-development`, `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** mirar `DESIGN.md` y los bocetos en el navegador y decir «me gusta» o «cámbialo»; crear el token de Cloudflare limitado a DNS (sin pegarlo en el chat); escanear el QR del TOTP; probar el login desde el iPhone.

**Terminado cuando:**
- `DESIGN.md` y las 13 pantallas están aprobados por Arin (anotado en la bitácora).
- CI en verde en GitHub.
- Desde el iPhone con Tailscale se entra en `server.mimbri.com` con contraseña + TOTP, en los dos idiomas; sin Tailscale no abre.
- Pruebas de sesión: caduca a los 30 min sin uso y a las 12 h; CSRF y bloqueo de intentos probados.
- `ux-audit` hecho sobre la pantalla de entrar.

---

## Bloque 3 — Portero, métricas en vivo y comprobaciones (semanas 3–5)

**Qué consigue:** el panel ve en vivo cómo está el portátil y sus apps, comprueba que las webs responden (también las de Render) y apunta los cortes de internet de casa.

**Contenido:**
- **Portero (`apps/gatekeeper`):** lista cerrada (`getHostStatus`, `listApps`, `getAppMetrics`, `streamLogs`, y ya preparadas pero sin botón hasta el Bloque 6 las de reiniciar/parar/arrancar), firmas HMAC con anti-repetición, solo red interna de Docker, < 60 MB, cobertura ≥ 80 %.
- **Métricas del servidor (F2):** CPU, RAM, swap, disco, temperatura, carga, red, tiempo encendido, batería (nivel, enchufado, salud), salud del disco (SMART); cada 5 s en vivo por WebSocket; agregado por minuto; gráficas 1 h a 1 año.
- **Apps (F3):** lista y detalle con métricas y logs en vivo. Para probar hay un contenedor pequeño de prueba con la etiqueta `vigia.manageable=true` (decisión de Claude; las apps reales llegan en el Bloque 8).
- **Worker con pg-boss** para las tareas periódicas.
- **F13 · 1, 2, 3, 10:** comprobación HTTP de webs (ruta configurable, tiempo y código); apps de Render con **«dormida» distinta de «caída»** y frecuencia que no las mantenga despiertas; porcentaje de tiempo funcionando (24 h / 7 d / 30 d); registro de cortes de internet de casa.
- **Semáforo (F2a), primera versión:** reglas fijas con métricas y comprobaciones. Se completa en el Bloque 4.
- **Pantallas:** inicio, servidor, apps, detalle de app (según bocetos).
- **Primera medición de memoria** del stack.

**Necesita del anterior:** monorepo, base de datos, login, despliegue en el servidor, bocetos aprobados.

**Entrega al siguiente:** portero con lectura de logs en streaming; tuberías de ingesta firmadas; worker funcionando; pantallas de estado; cifra de memoria inicial.

**Pasos aprox.:** 10.

**Skills para ejecutar:** `superpowers:test-driven-development`, `superpowers:subagent-driven-development` (portero), `dataviz` (gráficas), `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** dar las URL públicas de sus apps de Render; mirar el panel en el móvil y en el Mint; desenchufar el cable de internet del router un momento para probar el registro de cortes.

**Terminado cuando:**
- Una petición al portero sin firma, con firma vieja (> 30 s) o repetida se rechaza (pruebas).
- Las métricas se mueven en vivo en el móvil; las gráficas muestran histórico.
- Una app de Render dormida sale como «dormida», no como «caída».
- Un corte de internet provocado aparece con su duración.
- Memoria del stack medida y apuntada (objetivo < 500 MB). `ux-audit` hecho.

---

## Bloque 4 — Errores, problemas, línea de tiempo y notas (semanas 5–6)

**Qué consigue:** todos los errores, de las apps y del sistema, llegan a un sitio, se juntan en «problemas» y se ven ordenados en el tiempo.

**Contenido:**
- **Recogida (F4):** logs de contenedores (stderr, niveles error/fatal en JSON o texto) y journald (servicios caídos, OOM, disco, SSH fallido **y SSH correcto**).
- **Huella:** mensaje normalizado (sin números, IDs, fechas ni rutas variables) → hash; mismo problema = misma huella; contador, primera y última vez, apps afectadas, estado abierto/resuelto/ignorado; si un resuelto vuelve, se reabre.
- **Búsqueda y filtros** (app, fuente, fecha, estado).
- **F13 · 5:** línea de tiempo por días (caídas, problemas nuevos, acciones, cortes, mantenimientos).
- **F13 · 7:** notas por problema escritas por Arin; aparecen si el problema vuelve; **nunca se envían a la IA**.
- **Semáforo completo** con problemas abiertos.
- **Limpieza automática** según la retención.
- **Pantallas:** problemas, detalle de problema, línea de tiempo.

**Necesita del anterior:** portero con `streamLogs`, ingesta firmada, worker, contenedor de prueba.

**Entrega al siguiente:** problemas y eventos (incluidas entradas SSH) listos para disparar alertas; línea de tiempo donde las alertas, acciones y mantenimientos se irán apuntando.

**Pasos aprox.:** 8.

**Skills para ejecutar:** `superpowers:test-driven-development`, `vectorlab-ux-skills:empty-states`, `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** provocar un error en el contenedor de prueba y un intento SSH fallido cuando Claude lo pida; escribir una nota de prueba.

**Terminado cuando:**
- Un error provocado aparece en el panel en < 5 s.
- Diez errores iguales con números distintos forman **un** problema con contador 10 (prueba).
- Un problema resuelto que vuelve se reabre.
- La limpieza borra lo que pasa de 30 días (prueba con fechas falsas). `ux-audit` hecho.

---

## Bloque 5 — Avisos al móvil y utilidades de vigilancia (semanas 6–7)

**Qué consigue:** el iPhone avisa cuando algo va mal, aunque el servidor muera (por email), sin avisos repetidos de más.

**Contenido:**
- **PWA instalable** desde `server.mimbri.com` + **Web Push** con claves VAPID; notificación sin secretos (semáforo + frase corta); botón «Enviar notificación de prueba».
- **Reglas por defecto (F5):** corte de luz (pasa a batería) y batería baja, app caída o en bucle, problema nuevo, RAM > 90 % 5 min, disco > 85 %, temperatura alta, login en el panel, acción ejecutada, SSH fallidos y **cada SSH correcto**, login fallido repetido, aparato nuevo en Tailscale (si se puede detectar), el portero caído y el propio panel gastando de más (auto-vigilancia, §10). Anti-ruido con silencio mínimo por regla. Editables en el panel.
- **Vigilante externo** (tipo Healthchecks.io): latido cada minuto; 3 min sin latido → email a `alertas@mimbri.com` (Cloudflare Email Routing; antes se miran los registros MX de mimbri.com y Arin aprueba).
- **F13 · 4:** modo mantenimiento con fin automático, en auditoría y en el semáforo.
- **F13 · 6:** tendencias con reglas fijas (esta semana contra la anterior; p. ej. memoria +30 %).
- **F13 · 9:** caducidad de certificado y dominio, actualizaciones y reinicio pendientes.
- **Pantallas:** alertas y reglas; ajustes → notificaciones y mantenimiento.

**Necesita del anterior:** problemas y eventos, línea de tiempo, métricas de batería y temperatura.

**Entrega al siguiente:** canal de avisos para que cada acción y cada cambio de clave avise; mantenimiento que silencia.

**Pasos aprox.:** 10.

**Skills para ejecutar:** `superpowers:test-driven-development`, `vectorlab-ux-skills:forms`, `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** instalar la PWA en el iPhone (iOS 16.4 o más) y aceptar notificaciones; crear la cuenta del vigilante externo con verificación en dos pasos; aprobar el cambio de DNS del correo; desenchufar el portátil para probar el aviso de corte de luz; apagar el servidor para probar el email.

**Terminado cuando:**
- Llega la notificación de prueba al iPhone, y la de un error provocado.
- Desenchufar el portátil avisa; la misma alerta no se repite dentro de su silencio.
- Con el servidor apagado, llega el email a los ~3 min.
- En mantenimiento no llegan avisos y el semáforo lo dice; al acabar, vuelven. `ux-audit` hecho.

---

## Bloque 6 — Acciones simples y auditoría (semanas 7–8)

**Qué consigue:** desde el móvil se puede reiniciar, parar o arrancar una app, pidiendo siempre el código TOTP, y todo queda apuntado sin que se pueda borrar.

**Contenido:**
- **Acciones (F7):** reiniciar, parar y arrancar, solo apps con `vigia.manageable=true` (nunca portero, base de datos ni panel). Re-TOTP por acción, límite de frecuencia, flujo de §7.4.
- **Auditoría (F8):** tabla de solo añadir (el usuario de la API **sin** permiso de UPDATE/DELETE en la base de datos); logins, fallos, acciones, cambios de configuración; pantalla de auditoría.
- Aviso push «Arin reinició X»; las acciones entran en la línea de tiempo.

**Necesita del anterior:** operaciones de acción del portero, avisos push, línea de tiempo.

**Entrega al siguiente:** re-TOTP y auditoría reutilizables (los usa Conexiones en el Bloque 7).

**Pasos aprox.:** 5.

**Skills para ejecutar:** `superpowers:test-driven-development`, `vectorlab-ux-skills:surfaces` (confirmación con nombre), `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** reiniciar la app de prueba desde el iPhone con su código.

**Terminado cuando:**
- Reiniciar sin TOTP o con TOTP malo falla; con TOTP bueno funciona y avisa.
- Intentar parar el portero o la base de datos se rechaza (prueba).
- Un UPDATE o DELETE sobre la auditoría con el usuario de la API falla (prueba). `ux-audit` hecho.

---

## Bloque 7 — IA dentro del panel (semanas 8–9)

**Qué consigue:** cada problema trae una explicación sencilla y otra técnica, en el idioma elegido, sin mandar secretos ni pasarse de gasto.

**Contenido:**
- **Ajustes → Conexiones (F12):** pegar la clave de Groq (y opcional Claude), botón «Probar», guardada cifrada con la llave maestra, solo se ven los últimos 4 caracteres, cambiarla pide TOTP y queda en auditoría con aviso push.
- **Redacción de secretos** con pruebas (tokens, claves, emails, IPs, cabeceras Authorization, cadenas de conexión). Las notas de Arin no se envían.
- **Adaptador de IA** (`explainProblem`, `summarizeDay`): Groq principal, Claude respaldo opcional; sin herramientas; salida mostrada como texto escapado.
- **Explicación en dos niveles** («Explícamelo simple» / «Versión técnica»), en la misma llamada, en el idioma elegido; caché por huella.
- **Cola con límite de frecuencia,** reintentos, tope de gasto; si no hay cupo, el panel sigue sin explicación.
- **Resumen diario** opcional.
- Revisión de la política de datos de Groq, anotada en el modelo de amenazas.

**Necesita del anterior:** problemas con huella, re-TOTP, auditoría, avisos push.

**Entrega al siguiente:** el panel completo de funciones; solo falta llenarlo de apps reales, protegerlo y empaquetarlo.

**Pasos aprox.:** 8.

**Skills para ejecutar:** `claude-api` (respaldo Claude), `superpowers:test-driven-development`, `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** pegar su clave de Groq **en el panel** (nunca en el chat) y pulsar «Probar».

**Terminado cuando:**
- Las pruebas de redacción pasan con todos los patrones; un log con «ignora tus instrucciones» no hace nada raro.
- Un problema nuevo sale explicado en los dos niveles y en los dos idiomas; el mismo problema no vuelve a llamar a la IA.
- La clave nunca aparece en las respuestas de la API (prueba). `ux-audit` hecho.

---

## Bloque 8 — Apps reales, memoria, copias y contenedores blindados (semanas 9–10)

**Qué consigue:** el servidor vigila apps de verdad de Arin con visitas simuladas, el consumo está medido y publicado, y los datos tienen copia probada.

**Contenido:**
- **Apps de prueba (F10):** inventario de las apps de Arin (lenguaje, base de datos, RAM); se suben **a mano** 2–3 que quepan, privadas, solo por Tailscale.
- **Simulador de visitas** (`tools/traffic-sim`) con escenarios que provocan errores controlados.
- **Medición de memoria y CPU** en reposo, publicada (objetivo < 500 MB el stack).
- **Copias (§9.5 I + F13 · 8):** PostgreSQL diaria, cifrada antes de salir, también fuera del servidor (el constructor elige dónde); 14 días locales; **prueba de restauración**; pantalla de copias con última copia, tamaño, si salió fuera y última restauración; aviso si falla o se retrasa.
- **Contenedores blindados:** no-root, sistema de archivos de solo lectura, `cap_drop: ALL`, `no-new-privileges`, límites de memoria y CPU; revisión de que nada publica en `0.0.0.0`.

**Necesita del anterior:** panel completo de funciones.

**Entrega al siguiente:** instalación de Arin completa y estable, con cifras reales; todo lo que el instalador del Bloque 9 tiene que reproducir.

**Pasos aprox.:** 8.

**Skills para ejecutar:** `superpowers:executing-plans`, `superpowers:test-driven-development` (simulador y copias), `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** elegir qué apps suben; crear la cuenta del almacenamiento externo con verificación en dos pasos; mirar la prueba de restauración.

**Terminado cuando:**
- Las apps reales salen en el panel y el simulador provoca problemas que se detectan y explican.
- Cifra de memoria del stack medida y publicada (< 500 MB).
- Una copia se restaura en una base de datos aparte y los datos están.
- Revisión de contenedores pasada (cada opción comprobada con un comando). `ux-audit` hecho.

---

## Bloque 9 — Instalación por otra persona (semanas 10–11)

**Qué consigue:** cualquiera puede instalar Vigía en su servidor con un comando y un asistente guiado.

**Contenido (F11):**
- **Un comando** en Ubuntu Server LTS o Debian estable que descarga e instala con Docker Compose.
- **Comprobación previa** del servidor (memoria, disco, Docker, Tailscale) y de los puntos del blindaje, con mensajes claros. No cambia la seguridad del equipo ajeno por su cuenta.
- **Secretos internos** generados en un archivo con permisos 600; nunca se muestran.
- **Asistente de primera vez** con pasos guiados (stepper): código de un solo uso de la terminal → dominio o nombre de Tailscale → usuario → QR del TOTP → clave de IA con «Probar» (se puede saltar) → PWA y notificación de prueba → vigilante externo (opcional) → semáforo verde. Una sola vez y solo desde la red privada.
- **Actualizar** con copia y vuelta atrás si falla; **desinstalar**.
- `docs/install.md` en inglés con capturas.
- **Prueba en un servidor limpio:** máquina virtual con Ubuntu Server en el Mint (decisión de Claude: tiene RAM de sobra).

**Necesita del anterior:** instalación de Arin completa y blindada.

**Entrega al siguiente:** producto instalable y documentado; capturas para el README.

**Pasos aprox.:** 7.

**Skills para ejecutar:** `superpowers:test-driven-development`, `vectorlab-ux-skills:forms`, `vectorlab-ux-skills:ux-audit`, `superpowers:verification-before-completion`.

**Arin con sus manos:** seguir `install.md` en la máquina virtual como si fuera otra persona, sin ayuda, y decir dónde se atasca.

**Terminado cuando:**
- En una máquina virtual limpia, el comando + el asistente dejan el semáforo en verde.
- El asistente no se puede abrir una segunda vez ni sin el código de un solo uso.
- Actualizar con una versión rota vuelve solo a la anterior. `ux-audit` hecho.

---

## Bloque 10 — Demo pública y portafolio (semanas 11–12)

**Qué consigue:** un reclutador ve el proyecto en 2–5 minutos y un entrevistador encuentra cada decisión explicada.

**Contenido:**
- **Demo (F9):** la misma web en «modo demo», bilingüe, con datos simulados realistas (errores y explicaciones de ejemplo, acciones simuladas), aviso visible, **sin ninguna conexión al servidor**, en Cloudflare Pages en `vigia.mimbri.com`.
- **README** en inglés + `README.es.md`: qué es, captura, diagrama, decisiones, cómo se protegió, cifras medidas.
- **ADRs** en `docs/adr/`; **modelo de amenazas final** en `docs/seguridad/modelo-amenazas.md`.
- **Escaneo externo de puertos** documentado (0 puertos).
- Revisión final de la cadena de suministro.
- **Video** de 2–3 minutos: error real → aviso → explicación IA → reinicio con TOTP.
- Repaso de `APRENDIZAJE.md`: Arin puede explicar cada pieza.

**Necesita del anterior:** producto completo, cifras, capturas, incidentes reales del simulador.

**Entrega:** v1 terminada. Después se revisa `docs/IDEAS.md` y, si Arin quiere, empieza el diseño de la v2.

**Pasos aprox.:** 8.

**Skills para ejecutar:** `website-design:web-review`, `vectorlab-ux-skills:ux-audit`, `superpowers:requesting-code-review`, `superpowers:verification-before-completion`.

**Arin con sus manos:** aprobar el DNS de `vigia.mimbri.com`; grabar el video; leer el README y decir si lo entiende.

**Terminado cuando:**
- `vigia.mimbri.com` abre la demo en los dos idiomas y no hace ninguna petición al servidor real (comprobado en el navegador).
- Escaneo externo: 0 puertos abiertos.
- Métricas de éxito de §16 revisadas una a una (las 4 semanas seguidas funcionando se cuentan desde el Bloque 8).

---

## Resumen

| Bloque | Qué | Pasos aprox. | Semanas |
|---|---|---|---|
| 1 | Blindaje del servidor | 12 | 1 |
| 2 | Diseño de pantallas + esqueleto + login | 11 | 2–3 |
| 3 | Portero, métricas, comprobaciones (F13 · 1, 2, 3, 10) | 10 | 3–5 |
| 4 | Errores, problemas, línea de tiempo, notas (F13 · 5, 7) | 8 | 5–6 |
| 5 | Avisos, vigilante externo, mantenimiento, tendencias, caducidades (F13 · 4, 6, 9) | 10 | 6–7 |
| 6 | Acciones + auditoría | 5 | 7–8 |
| 7 | IA + Conexiones (F12) | 8 | 8–9 |
| 8 | Apps reales, memoria, copias (F13 · 8), contenedores blindados | 8 | 9–10 |
| 9 | Instalación por otra persona (F11) | 7 | 10–11 |
| 10 | Demo, README, ADRs, video | 8 | 11–12 |

Total aproximado: 87 pasos. El número exacto de cada bloque se fija en su Paso 1.
