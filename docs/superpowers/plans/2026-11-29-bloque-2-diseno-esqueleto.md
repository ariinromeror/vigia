# Bloque 2 — Diseño de pantallas y esqueleto del panel: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 11» es **una ventana**. El orquestador (ventana principal) planifica, verifica y cierra; el agente `programador` solo recibe un paso ya detallado; el agente `lector` busca y resume. Nunca se avanza al paso siguiente en la misma ventana. Al terminar cada paso: entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` (qué y por qué + 3 preguntas de entrevista), «CONTINUAR AQUÍ» reescrito con el prompt del paso siguiente, cierre corto.

**Goal:** decidir con Arin cómo se ve todo el panel (`DESIGN.md` + 13 bocetos aprobados) y después crear el monorepo con CI, base de datos y login con contraseña + TOTP funcionando en `server.mimbri.com`, solo por Tailscale, en el servidor real.

**Architecture:** monorepo pnpm. `apps/api` (Fastify) sirve la web compilada (`apps/web`, React + Vite) y la API bajo `/api`. PostgreSQL con Drizzle y migraciones. En el servidor: Docker Compose con tres contenedores de larga vida (`caddy`, `api`, `db`) y uno de un solo uso (`migrate`). Caddy en modo red del host, escuchando **solo** en la IP de Tailscale; la API y la base de datos no publican ningún puerto (Caddy llega a la API por la red interna de Docker).

**Tech Stack:** TypeScript estricto, Node.js LTS, pnpm workspaces, Fastify, React + Vite + react-i18next, Zod, PostgreSQL + Drizzle (PGlite en pruebas), `@node-rs/argon2`, `otpauth`, Vitest, Playwright, Docker Compose, Caddy con módulo `caddy-dns/cloudflare`, GitHub Actions, GHCR, Trivy, gitleaks.

**Spec:** `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (F1, F14, §7, §9, §10, §11, §12b, §13) y la sección «Bloque 2» de `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md`.

## Global Constraints

- Chat en español; código, nombres, commits, README en inglés. Secretos nunca en el chat ni en el repo; tampoco IPs reales (la IP de Tailscale vive solo en `/opt/vigia/.env` del servidor).
- 0 puertos abiertos a internet. Ningún contenedor publica en `0.0.0.0`; en este bloque **ningún contenedor publica puertos** (Caddy usa la red del host y se ata a la IP de Tailscale).
- Stack del panel < 500 MB de RAM en reposo; cada contenedor con límite de memoria.
- Sesión: argon2id + TOTP; caducidad **30 min sin uso / 12 h máximo**; cookie `HttpOnly`, `Secure`, `SameSite=Strict`.
- Arranca solo tras reinicio: `restart: unless-stopped` + comprobaciones de salud.
- Cabeceras: CSP sin scripts externos, HSTS, sin incrustar en otras webs.
- Pantallas: móvil desde 375 px, claro y oscuro, español e inglés con todos los textos en archivos de traducción; idioma por defecto el del navegador. Semáforo legible sin color (icono + texto).
- Componentes obligatorios en `DESIGN.md`: menú hamburguesa en móvil, interruptor (toggle), pasos guiados (stepper), control segmentado (1 h / 24 h / 7 d / 30 d / 1 año, idioma, claro/oscuro).
- Lista cerrada de 13 pantallas: entrar · asistente de primera vez · inicio · servidor · apps · detalle de app · problemas · detalle de problema · línea de tiempo · alertas y reglas · copias · auditoría · ajustes (cuenta, conexiones, notificaciones, idioma, mantenimiento).
- Pruebas Vitest y Playwright; cobertura ≥ 80 % en `apps/api/src/auth/**` y `apps/api/src/security/**`.
- CI: tipos, lint, pruebas, `pnpm audit`, gitleaks, build de imágenes, Trivy; acciones fijadas por **SHA de commit completo** y `permissions` mínimos; Dependabot.
- Datos con `server_id` desde el principio (tabla `servers`).
- El dominio no va escrito en el código: `server.mimbri.com` es configuración (`VIGIA_DOMAIN`).
- **El servidor NO se reinicia en este bloque** (P3 pendiente, ver `infra/blindaje/CHECKLIST.md`). Nada de este bloque toca red, sysctl, netplan ni systemd del host. La prueba «arranca solo tras reinicio» se apunta como fila P4 del checklist y se hace junto con P3.
- Ojo: las actualizaciones automáticas pueden reiniciar el servidor solas a las 04:30 si una actualización lo pide (Y1). Si pasa y vuelve, cuenta como P3 hecho; si no vuelve, hace falta Arin delante. Antes del Paso 10, Claude mira `ssh homelab "test -f /var/run/reboot-required && echo PENDIENTE || echo NO"`.
- `sudo` en el servidor lo escribe Arin: Claude prepara el script en el repo, lo copia con `scp`, Arin lo lanza con `ssh -t homelab "sudo bash ..."`, y Claude comprueba después sin `sudo`.
- Cambios en DNS de `mimbri.com`: primero se listan los registros actuales; **Arin aprueba y hace** cualquier cambio.
- Nada nuevo a mitad de camino: ideas a `docs/IDEAS.md`.
- **Ley de código fácil de depurar (`CLAUDE.md`):** una cosa por archivo, carpetas por tema, ideal 100–150 líneas y tope 200 (también pruebas, estilos y bocetos). Añadida por Arin el 2026-11-30.

## Review Focus

1. **Reloj desfasado entre iPhone y servidor:** un código del paso de 30 s anterior se acepta; uno de hace 2 pasos no. → prueba en Paso 6.
2. **El mismo código TOTP usado dos veces** (alguien lo ve por encima del hombro): el segundo uso se rechaza aunque siga en la ventana. → prueba en Paso 7.
3. **La sesión caduca con la pestaña abierta:** la siguiente petición da 401 y la web vuelve a «Entrar» con el aviso «Tu sesión ha caducado», sin pantalla en blanco ni bucle. → prueba en Paso 8.
4. **Navegador en un idioma que no es es/en** (`fr`, `es-MX`, `en-GB`): `es-*` → español, cualquier otro → inglés. → prueba en Paso 8.
5. **Usuario escrito con mayúsculas o espacios** (`" Arin "`) o contraseña enorme: el usuario se normaliza (trim + minúsculas) al crear y al entrar; contraseña > 256 caracteres → 400 sin llegar a argon2. → pruebas en Pasos 6 y 7.

Fuera de pruebas automáticas y vigilado en el Paso 11: **Tailscale sin IP aún al arrancar el servidor** → Caddy no puede atarse, el contenedor sale y `unless-stopped` lo reintenta hasta que la IP existe (se comprueba en P4, junto con P3).

---

## Mapa de archivos (lo que crea el bloque)

```
design/
  DESIGN.md                 # sistema de diseño (Paso 2)
  tokens.css                # variables CSS claro/oscuro; la web las importa tal cual
  preview.html              # muestrario de colores, letras y componentes
  mockups/index.html        # visor: cada pantalla a 375 px y 1280 px, claro/oscuro
  mockups/<screen>.html     # 13 bocetos estáticos (Pasos 3 y 4)
package.json  pnpm-workspace.yaml  tsconfig.base.json  eslint.config.js  .nvmrc  .prettierrc
apps/api/                   # Fastify: config, db, auth, security, cli, server
apps/web/                   # React + Vite: i18n, theme, login, shell
apps/gatekeeper/  apps/worker/   # solo esqueleto (export {}); se llenan en Bloques 3 y 4
packages/shared/            # esquemas Zod del contrato API
infra/compose/              # docker-compose.yml, Caddyfile, caddy/Dockerfile, .env.example,
                            # init-secrets.sh, deploy.sh, status.sh
.github/workflows/ci.yml  .github/dependabot.yml
docs/adr/0001-monorepo-typescript.md  docs/adr/0002-caddy-host-network.md
```

---

### Bloque 2 · Paso 1 de 11 — Plan detallado (este documento)

Hecho al escribir este archivo. Skill: `superpowers:writing-plans`.

---

### Bloque 2 · Paso 2 de 11 — Sistema de diseño (`DESIGN.md`)

**Skill:** `website-design:web-design-system` (y para revisar: `vectorlab-ux-skills:colour-palette`, `vectorlab-ux-skills:typography`, `vectorlab-ux-skills:spacing`, `vectorlab-ux-skills:anti-slop`). **Modelo:** Opus, esfuerzo alto. Sin código de la app.

**Files:**
- Create: `design/DESIGN.md`, `design/tokens.css`, `design/preview.html`

**Interfaces:**
- Produces: `design/tokens.css` con variables CSS bajo `:root[data-theme="light"]` y `:root[data-theme="dark"]`. Nombres fijos que usarán los bocetos y la web: `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-border`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-accent-contrast`, `--color-ok`, `--color-warn`, `--color-bad`, `--color-info`, `--color-focus`, `--font-sans`, `--font-mono`, `--space-1`…`--space-8` (rejilla 4/8 px), `--radius-sm|md|lg`, `--shadow-1|2`, `--text-xs|sm|md|lg|xl|2xl`.

- [x] **Paso 2.1:** con la skill, elegir dirección: panel técnico sobrio y tranquilo (lo mira alguien que se despierta con una alerta), sin brillos ni degradados. Escribir `DESIGN.md` con: colores con su función (tabla rol → valor claro → valor oscuro), tipografía (escala, pesos, interlineado), espacios, radios, sombras, iconos, movimiento (y `prefers-reduced-motion`), estados (vacío, cargando, error).
- [x] **Paso 2.2:** semáforo: para cada estado (`ok`, `warn`, `bad`) icono propio (✓ círculo, ! triángulo, ✕ octágono), palabra («Todo bien» / «Atención» / «Problema») y color; contraste ≥ 4.5:1 del texto sobre su fondo en los dos temas. Comprobar el contraste con un cálculo (anotar las cifras en `DESIGN.md`).
- [x] **Paso 2.3:** componentes obligatorios con anatomía, estados y tamaños táctiles (≥ 44 px): menú hamburguesa (móvil < 768 px; en escritorio barra lateral), interruptor, stepper, control segmentado; más botón, campo con etiqueta visible, aviso (toast), tarjeta, tabla/lista, insignia de estado.
- [x] **Paso 2.4:** restricción técnica escrita en `DESIGN.md`: **sin fuentes ni recursos externos** (la CSP solo permite `'self'`): tipografías autoalojadas (paquetes `@fontsource/*` o fuente del sistema). Iconos en SVG propio o de una librería empaquetada.
- [x] **Paso 2.5:** `tokens.css` + `preview.html` (usa solo `tokens.css`, con selector claro/oscuro y vista 375 px). Comprobar: `preview.html` abierto con Playwright a 375 px y 1280 px en los dos temas, sin desbordamiento horizontal (`document.documentElement.scrollWidth <= innerWidth`); capturas en el scratchpad.
- [x] **Paso 2.6:** Arin abre `design/preview.html` en el navegador del Mint y dice «me gusta» o «cámbialo». Se itera dentro del paso. Con su OK, anotar en la bitácora «DESIGN.md aprobado por Arin (fecha)».
- [x] **Paso 2.7:** commit `docs: design system and tokens (block 2 step 2)`.

---

### Bloque 2 · Paso 3 de 11 — Bocetos, tanda 1 (6 pantallas)

**Skill:** `vectorlab-ux-skills:page-patterns` (una plantilla fija por pantalla, nombrada antes de dibujar) + `frontend-design:frontend-design`; revisar con `vectorlab-ux-skills:viewports` y `vectorlab-ux-skills:empty-states`. **Modelo:** Opus, esfuerzo alto.

**Files:**
- Create: `design/mockups/index.html`, `design/mockups/styles/` (carcasa común partida por tema: base, cabecera, menú hamburguesa, barra lateral, tarjetas, formularios, tablas, estados…; cada archivo ≤ 200 líneas) — sustituye al antiguo `_shell.css`; cada boceto `.html` ≤ 200 líneas (si se pasa, su CSS propio va a `styles/` o se parte la pantalla en secciones con sentido), `login.html`, `setup.html`, `home.html`, `server.html`, `apps.html`, `app-detail.html`

**Interfaces:**
- Consumes: `design/tokens.css` y los componentes de `DESIGN.md` (Paso 2).
- Produces: bocetos HTML estáticos, sin JavaScript salvo el cambio de tema e idioma del visor. Textos de ejemplo en español; `index.html` muestra cada pantalla en dos `iframe` (375 × 812 y 1280 × 800) con botón claro/oscuro.

- [ ] **Paso 3.1:** escribir en `design/mockups/index.html` la tabla pantalla → plantilla de `page-patterns`: entrar = form; asistente = form con stepper (7 pasos de F11: dominio → usuario → QR TOTP → clave IA → PWA y notificación de prueba → vigilante externo → listo); inicio = dashboard (semáforo con frase arriba, números debajo); servidor = analytics (control segmentado 1 h/24 h/7 d/30 d/1 año, CPU, RAM, swap, disco, temperatura, carga, red, encendido, batería, salud del disco); apps = list (estado, salud, CPU/RAM, reinicios, encendido, imagen); detalle de app = detail (logs en vivo con filtro, métricas, problemas, botones reiniciar/parar/arrancar que piden TOTP, comprobación web y % funcionando).
- [ ] **Paso 3.2:** dibujar las 6 pantallas con datos realistas, incluidos un estado vacío y un estado de error en apps y servidor. Entrar: un solo formulario con usuario, contraseña y código de 6 cifras, y el control segmentado de idioma y tema.
- [ ] **Paso 3.3:** comprobar con Playwright cada boceto a 375 px y 1280 px en los dos temas: sin desbordamiento horizontal; capturas en el scratchpad y revisarlas.
- [ ] **Paso 3.4:** Arin abre `design/mockups/index.html` y aprueba o pide cambios (se itera aquí). Con su OK: bitácora «tanda 1 aprobada (fecha)». Aprobados = fijos.
- [ ] **Paso 3.5:** commit `docs: mockups batch 1 (block 2 step 3)`.

---

### Bloque 2 · Paso 4 de 11 — Bocetos, tanda 2 (7 pantallas)

**Skill:** igual que el Paso 3. **Modelo:** Opus, esfuerzo alto.

**Files:**
- Create: `design/mockups/problems.html`, `problem-detail.html`, `timeline.html`, `alerts.html`, `backups.html`, `audit.html`, `settings.html`; Modify: `design/mockups/index.html`

- [x] **Paso 4.1:** plantillas: problemas = list con filtros (app, fuente, fecha, estado abierto/resuelto/ignorado) y búsqueda; detalle de problema = detail (contador, primera/última vez, apps, «Explícamelo simple» / «Versión técnica», nota de Arin al lado, aviso «la nota no se envía a la IA»); línea de tiempo = list agrupada por días (caídas, problemas nuevos, acciones, cortes de internet, mantenimientos); alertas y reglas = settings con interruptores y umbrales (reglas por defecto de F5) y silencio mínimo; copias = detail (última copia, tamaño, fuera del servidor sí/no, última prueba de restauración); auditoría = list de solo lectura; ajustes = settings con secciones cuenta, conexiones (clave con solo sus últimos 4 caracteres y botón «Probar»), notificaciones (botón «Enviar notificación de prueba»), idioma, mantenimiento (con duración y fin automático).
- [x] **Paso 4.2:** dibujar, comprobar con Playwright igual que 3.3.
- [x] **Paso 4.3:** Arin aprueba (se itera aquí). Bitácora: «13 pantallas aprobadas por Arin (fecha)». **Sin este OK no empieza el Paso 5.**
- [x] **Paso 4.4:** commit `docs: mockups batch 2 (block 2 step 4)`.

---

### Bloque 2 · Paso 5 de 11 — Monorepo, lint y CI en verde

**Skill:** `superpowers:test-driven-development`, `superpowers:verification-before-completion`. **Modelo:** Opus orquesta, `programador` escribe.

**Files:**
- Create: `package.json` (raíz, `"private": true`, `"packageManager": "pnpm@<10.x exacta>"`, `engines.node`), `pnpm-workspace.yaml` (`apps/*`, `packages/*`), `.nvmrc`, `tsconfig.base.json` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`), `eslint.config.js` (typescript-eslint `strictTypeChecked` + `max-lines` 200 sin contar líneas en blanco ni comentarios, error, en código y pruebas), `.prettierrc`, `vitest.workspace.ts`
- Create: `apps/{api,web,gatekeeper,worker}/package.json` + `tsconfig.json` + `src/index.ts` (`export {};` en gatekeeper y worker), `packages/shared/{package.json,tsconfig.json,src/index.ts}`
- Create: `.github/workflows/ci.yml`, `.github/dependabot.yml`, `docs/adr/0001-monorepo-typescript.md`
- Modify: `.gitignore` (`node_modules/`, `dist/`, `coverage/`, `.data/`, `playwright-report/`, `test-results/`)

**Interfaces:**
- Produces: scripts raíz `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:coverage`, `pnpm build`; paquete `@vigia/shared` importable desde api y web.

- [ ] **Paso 5.1:** entorno del Mint sin `sudo`: instalar `fnm` en el usuario, y con él la **LTS activa más nueva** (mirar `https://nodejs.org/dist/index.json`, primera entrada con `lts` no falso; se espera 24 o 26). Esa versión exacta va a `.nvmrc`, `engines.node` (`>=<mayor>`) y a la imagen Docker del Paso 9. pnpm 10 con `npm i -g pnpm@<exacta>`.
- [ ] **Paso 5.2:** prueba que falla primero: `packages/shared/src/index.test.ts` → `it('exports the API version', () => expect(API_VERSION).toBe('v1'))`. Ejecutar `pnpm test` → FAIL. Implementar `export const API_VERSION = 'v1' as const;` → PASS.
- [ ] **Paso 5.3:** `pnpm typecheck && pnpm lint && pnpm test` en verde en local.
- [ ] **Paso 5.4:** `ci.yml`, disparado en `push` a `main` y `pull_request`; `permissions: contents: read` arriba. Trabajos: `check` (setup de Node con `.nvmrc`, `pnpm install --frozen-lockfile`, typecheck, lint, `test:coverage`, `pnpm audit --audit-level high`), `gitleaks` (binario de la versión fijada, `gitleaks git --redact` sobre todo el historial con `fetch-depth: 0`). Cada `uses:` con SHA completo y la versión en comentario (`actions/checkout@<sha> # v4.x.y`). Los trabajos `e2e` e `images` se añaden en los Pasos 8 y 9.
- [ ] **Paso 5.5:** `dependabot.yml`: ecosistemas `npm` (raíz), `github-actions`, `docker` (`/infra/compose/caddy`, `/apps/api`), semanal, máximo 5 PR abiertos.
- [ ] **Paso 5.6:** ADR 0001 (por qué monorepo TypeScript con pnpm): contexto, decisión, consecuencias, 15–25 líneas.
- [ ] **Paso 5.7:** commit `chore: pnpm monorepo, strict TypeScript, lint and CI (block 2 step 5)`, push, `gh run watch` → CI en verde. Si falla, arreglar en este paso.

---

### Bloque 2 · Paso 6 de 11 — Configuración, base de datos y usuario por comando

**Skill:** `superpowers:test-driven-development`, `superpowers:verification-before-completion`. **Modelo:** Opus orquesta, `programador` escribe.

**Files:**
- Create: `apps/api/src/config.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/db/client.ts`, `apps/api/src/db/migrate.ts`, `apps/api/drizzle.config.ts`, `apps/api/drizzle/0000_*.sql` (generado), `apps/api/src/security/crypto.ts`, `apps/api/src/auth/password.ts`, `apps/api/src/auth/totp.ts`, `apps/api/src/auth/username.ts`, `apps/api/src/cli/create-user.ts`
- Test: `apps/api/src/**/*.test.ts` junto a cada archivo; `apps/api/test/db.ts` (ayudante: PGlite en memoria + migraciones)

**Interfaces:**
- Produces:
  - `loadConfig(env: NodeJS.ProcessEnv): Config` — Zod; campo ← variable: `nodeEnv: 'development'|'test'|'production'` ← `NODE_ENV`; `port` ← `PORT` (por defecto `3000`); `host` ← `HOST` (por defecto `127.0.0.1`); `databaseUrl?: string` ← `DATABASE_URL` (obligatorio en producción); `masterKey: Buffer` ← `VIGIA_MASTER_KEY` (32 bytes en base64, obligatorio); `domain: string` ← `VIGIA_DOMAIN`; `sessionCookieName` ← `SESSION_COOKIE_NAME` (por defecto `__Host-vigia_session`); `trustProxy: string | false` ← `TRUST_PROXY` (por defecto `false`; en el servidor `172.30.0.1`). Error claro con el nombre de la variable que falta, nunca su valor.
  - `createDb(config: Config): Promise<Db>` — node-postgres si hay `databaseUrl`; PGlite en memoria si no y `nodeEnv !== 'production'`; en producción sin URL lanza error.
  - `runMigrations(db: Db): Promise<void>`; `apps/api/src/db/migrate.ts` es también ejecutable (`node dist/db/migrate.js`).
  - Tablas: `servers` (`id uuid pk`, `name text unique`, `created_at timestamptz`), con una fila sembrada en la migración `name = 'homelab'`; `users` (`id uuid pk`, `username text unique`, `password_hash text`, `totp_secret_enc text`, `totp_last_step bigint null`, `failed_logins int default 0`, `locked_until timestamptz null`, `created_at`); `sessions` (`id_hash text pk` = sha256 del token, `user_id uuid fk`, `csrf_token text`, `created_at`, `last_seen_at`, `expires_at` = creación + 12 h, `ip text`, `user_agent text`).
  - `encrypt(plain: string, key: Buffer): string` / `decrypt(blob: string, key: Buffer): string` — AES-256-GCM, IV aleatorio de 12 bytes, formato `v1:<iv b64>:<tag b64>:<datos b64>`.
  - `hashPassword(p: string): Promise<string>` / `verifyPassword(hash: string, p: string): Promise<boolean>` — argon2id, `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`. `DUMMY_HASH` exportado (para gastar el mismo tiempo con usuarios que no existen).
  - `normalizeUsername(raw: string): string` — trim + minúsculas; válido `^[a-z0-9_.-]{3,32}$`.
  - `createTotpSecret(): string` (base32, 20 bytes); `totpUri(secret, username, issuer = 'Vigía'): string`; `checkTotp(secret: string, code: string, now: number, lastStep: number | null): { ok: true; step: number } | { ok: false }` — período 30 s, 6 cifras, SHA1, ventana ±1 paso, rechaza `step <= lastStep`.

- [ ] **Paso 6.1: pruebas que fallan** (una por línea, con sus valores):
  - `config.test.ts`: sin `VIGIA_MASTER_KEY` → error que contiene `VIGIA_MASTER_KEY` y no contiene ningún valor; clave de 31 bytes → error; producción sin `DATABASE_URL` → error.
  - `crypto.test.ts`: `decrypt(encrypt('abc', k), k) === 'abc'`; dos cifrados del mismo texto son distintos; un byte cambiado en los datos → lanza; otra clave → lanza.
  - `password.test.ts`: `verifyPassword(await hashPassword('pw'), 'pw') === true`; con `'pw2'` → `false`; el hash empieza por `$argon2id$v=19$m=19456,t=2,p=1$`.
  - `username.test.ts`: `normalizeUsername(' Arin ') === 'arin'`; `'ab'` y `'a b'` → lanzan.
  - `totp.test.ts` (con `now` fijo y código generado con `otpauth` para ese instante): código actual → `ok`; código de `now − 30 s` → `ok`; de `now − 60 s` → no; de `now + 30 s` → `ok`; mismo código con `lastStep` igual a su paso → no; `'12345'` y `'abcdef'` → no.
  - `db/schema.test.ts` (PGlite): tras `runMigrations` existe una fila `servers.name = 'homelab'`; insertar dos `users` con el mismo `username` → error de unicidad.
- [ ] **Paso 6.2:** ejecutar `pnpm --filter @vigia/api test` → FAIL por no existir los módulos.
- [ ] **Paso 6.3:** implementar las firmas de arriba; generar la migración con `drizzle-kit generate` y añadir a mano el `INSERT` de `servers`.
- [ ] **Paso 6.4:** `create-user.ts` (`pnpm --filter @vigia/api create-user` en local; `node dist/cli/create-user.js` en la imagen): pide usuario, contraseña dos veces (sin eco, mínimo 12 caracteres, máximo 256), crea el secreto TOTP, **pinta el QR en la terminal** (paquete `qrcode`, tipo `terminal`) y **pide un código del móvil antes de guardar**; si el código falla 3 veces, no guarda nada. Si ya existe un usuario → sale con error «Ya existe un usuario; la v1 tiene uno solo». El secreto se guarda con `encrypt(…, masterKey)`. Nunca imprime la contraseña ni el secreto en texto. Prueba: `create-user.test.ts` con la entrada simulada → usuario guardado, `totp_secret_enc` empieza por `v1:` y no contiene el secreto en claro; segunda ejecución → error.
- [ ] **Paso 6.5:** `pnpm typecheck && pnpm lint && pnpm test` en verde; commit `feat(api): config, database schema, crypto and create-user command (block 2 step 6)`; push; CI en verde.

---

### Bloque 2 · Paso 7 de 11 — Login, sesiones, CSRF, bloqueo y cabeceras

**Skill:** `superpowers:test-driven-development`, `superpowers:verification-before-completion`. **Modelo:** Opus orquesta, `programador` escribe.

**Files:**
- Create: `packages/shared/src/auth.ts`, `apps/api/src/server.ts` (`buildServer`), `apps/api/src/main.ts`, `apps/api/src/auth/sessions.ts`, `apps/api/src/auth/lockout.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/security/headers.ts`, `apps/api/src/security/csrf.ts`, `apps/api/src/health.ts`
- Test: archivos `*.test.ts` al lado; pruebas de rutas con `app.inject()` sobre PGlite.

**Interfaces:**
- Consumes: todo lo del Paso 6.
- Produces:
  - `@vigia/shared`: `LoginRequest = z.object({ username: z.string().min(1).max(64), password: z.string().min(1).max(256), totp: z.string().regex(/^\d{6}$/) })`; `SessionInfo = z.object({ username: z.string(), csrfToken: z.string(), expiresAt: z.string().datetime() })`; `ApiError = z.object({ error: z.enum(['invalid_credentials','locked','unauthorized','csrf','bad_request','rate_limited']), retryAfterSeconds: z.number().int().optional() })`.
  - `buildServer(config: Config, db: Db, clock?: () => number): Promise<FastifyInstance>` — el reloj inyectable permite probar caducidades.
  - Rutas: `POST /api/auth/login` (body `LoginRequest`) → 200 `SessionInfo` + cookie; `POST /api/auth/logout` → 204; `GET /api/session` → 200 `SessionInfo` o 401; `GET /api/health` → 200 `{ status: 'ok' }` (comprueba la base de datos con `select 1`; sin sesión, sin datos internos); fuera de `/api`, archivos de `apps/web/dist` con vuelta a `index.html` para rutas de la web.
  - Cookie: nombre `config.sessionCookieName`, valor = token aleatorio de 32 bytes en base64url, `HttpOnly; Secure; SameSite=Strict; Path=/`, sin `Domain`, sin `Max-Age` (cookie de sesión del navegador).
  - Caducidad (en `sessions.ts`): válida si `now − last_seen_at < 30 min` **y** `now < expires_at` (creación + 12 h); cada petición válida actualiza `last_seen_at`; caducada → se borra y 401.
  - CSRF (`csrf.ts`): toda petición `POST|PUT|PATCH|DELETE` bajo `/api` exige cabecera `Origin` igual a `https://${config.domain}` (en desarrollo y pruebas también `http://localhost:<puerto>`); con sesión, además cabecera `x-csrf-token` igual a `sessions.csrf_token` (comparación de tiempo constante). Fallo → 403 `{ error: 'csrf' }`.
  - Bloqueo (`lockout.ts`): `lockMinutes(failed: number): number` → `0` si `failed < 5`, si no `min(2 ** (failed − 5), 60)`. Cada fallo suma 1 y fija `locked_until = now + lockMinutes`; un acierto pone el contador a 0. Con bloqueo activo: 429 `{ error: 'locked', retryAfterSeconds }` **sin comprobar la contraseña**. Además `@fastify/rate-limit` en `/api/auth/login`: 10 peticiones por minuto por IP → 429 `rate_limited`.
  - Error de login siempre igual: 401 `{ error: 'invalid_credentials' }` tanto si falla el usuario, la contraseña o el código. Usuario inexistente → `verifyPassword(DUMMY_HASH, …)` para gastar el mismo tiempo.
  - Cabeceras (`headers.ts`, en todas las respuestas): `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cross-Origin-Opener-Policy: same-origin`. HSTS lo pone Caddy (Paso 9). Respuestas de `/api` con `Cache-Control: no-store`.

- [ ] **Paso 7.1: pruebas que fallan** (`routes.test.ts`, `sessions.test.ts`, `lockout.test.ts`, `headers.test.ts`, `csrf.test.ts`), con un usuario creado por el ayudante de pruebas:
  - login correcto → 200, `Set-Cookie` contiene `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/` y no contiene `Domain`; el cuerpo cumple `SessionInfo`; en la tabla `sessions` el `id_hash` no es el token.
  - contraseña mala, código malo, usuario inexistente → los tres 401 con cuerpo idéntico `{ error: 'invalid_credentials' }`.
  - `" ARIN "` como usuario entra igual que `arin`.
  - contraseña de 257 caracteres → 400 `bad_request` (y argon2 no se llama: espía en `verifyPassword`).
  - mismo código TOTP dos veces seguidas (segundo login con todo correcto) → el segundo da 401.
  - `lockMinutes`: 4 → 0, 5 → 1, 6 → 2, 7 → 4, 11 → 60, 20 → 60. Ruta: 5 fallos → la 6.ª petición con la contraseña **correcta** da 429 `locked` con `retryAfterSeconds` entre 1 y 60; con el reloj 61 s después entra bien y el contador vuelve a 0.
  - 11 logins en un minuto desde la misma IP → el 11.º da 429 `rate_limited`.
  - sesión: reloj +29 min → `GET /api/session` 200; +31 min sin uso → 401; con una petición cada 20 min, a las 11 h 40 min → 200 y a las 12 h 01 min → 401.
  - CSRF: `POST /api/auth/logout` con sesión y sin `x-csrf-token` → 403; con `Origin: https://evil.example` → 403; con ambas correctas → 204 y la sesión ya no existe.
  - cabeceras: `GET /` y `GET /api/health` traen la CSP exacta de arriba y `X-Frame-Options: DENY`; `/api/*` trae `Cache-Control: no-store`.
  - `GET /api/health` → 200 `{ status: 'ok' }`.
- [ ] **Paso 7.2:** ejecutar → FAIL. **Paso 7.3:** implementar. **Paso 7.4:** ejecutar → PASS; `pnpm test:coverage` con umbral ≥ 80 % en `src/auth/**` y `src/security/**` (umbral escrito en la config de Vitest, falla si baja).
- [ ] **Paso 7.5:** `main.ts`: `loadConfig(process.env)` → `createDb` → `buildServer` → `listen({ host: config.host, port: config.port })`; cierre limpio con `SIGTERM`.
- [ ] **Paso 7.6:** commit `feat(api): login with argon2id and TOTP, sessions, CSRF, lockout and security headers (block 2 step 7)`; push; CI en verde.

---

### Bloque 2 · Paso 8 de 11 — Web: idiomas, tema y pantalla de entrar

**Skill:** `frontend-design:frontend-design`, `vectorlab-ux-skills:forms`, `vectorlab-ux-skills:labels`, `vectorlab-ux-skills:errors`, `vectorlab-ux-skills:keyboard`, `superpowers:test-driven-development`; al final `vectorlab-ux-skills:ux-audit` sobre la pantalla de entrar. **Modelo:** Opus orquesta, `programador` escribe. Sigue al pie de la letra `design/mockups/login.html` y `home.html` aprobados.

**Files:**
- Create: `apps/web/index.html`, `apps/web/vite.config.ts`, `apps/web/public/theme-init.js`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/i18n/index.ts`, `apps/web/src/i18n/locales/es.json`, `apps/web/src/i18n/locales/en.json`, `apps/web/src/theme.ts`, `apps/web/src/api.ts`, `apps/web/src/pages/LoginPage.tsx`, `apps/web/src/pages/HomePage.tsx`, `apps/web/src/components/AppShell.tsx`, `apps/web/src/components/SegmentedControl.tsx`, `apps/web/src/styles.css` (importa `design/tokens.css`)
- Create: `e2e/login.spec.ts`, `playwright.config.ts`
- Test: `apps/web/src/**/*.test.tsx` (Vitest + Testing Library + jsdom)

**Interfaces:**
- Consumes: contrato `@vigia/shared` (`LoginRequest`, `SessionInfo`, `ApiError`) y las rutas del Paso 7.
- Produces:
  - `pickLanguage(stored: string | null, navigatorLanguages: readonly string[]): 'es' | 'en'` — guardado válido gana; si no, el primer idioma del navegador que empiece por `es` → `es`, por `en` → `en`; si ninguno → `en`. Se guarda en `localStorage['vigia.lang']` y se pone en `<html lang>`.
  - `pickTheme(stored: string | null, prefersDark: boolean): 'light' | 'dark'` — `localStorage['vigia.theme']`; si no, el del sistema. Se aplica como `<html data-theme>`. `public/theme-init.js` (archivo externo, **no** script en línea, por la CSP) lo aplica antes de pintar.
  - `apiFetch<T>(path: string, init?: RequestInit): Promise<T>` — `credentials: 'same-origin'`, añade `x-csrf-token` en métodos que cambian algo; ante 401 en cualquier ruta salvo el propio login, borra el estado de sesión y navega a `/login?expired=1`.
  - Rutas: `/login` (pública) y `/` (protegida; sin sesión → `/login`).

- [ ] **Paso 8.1: pruebas que fallan:**
  - `i18n.test.ts`: `pickLanguage(null, ['es-MX'])` → `'es'`; `(null, ['fr-FR','en-GB'])` → `'en'`; `(null, ['fr'])` → `'en'`; `('es', ['en-US'])` → `'es'`; `('xx', ['es'])` → `'es'`. Además: `es.json` y `en.json` tienen exactamente el mismo conjunto de claves (recorrido recursivo).
  - `theme.test.ts`: `pickTheme(null, true)` → `'dark'`; `('light', true)` → `'light'`; `('rojo', false)` → `'light'`.
  - `LoginPage.test.tsx`: cada campo tiene etiqueta visible asociada (`getByLabelText`); el código acepta solo 6 cifras (`inputMode="numeric"`, `autoComplete="one-time-code"`); el botón dice el texto de la clave `login.submit` («Entrar» / «Sign in»); un 401 muestra `login.errors.invalid` sin borrar el usuario; un 429 `locked` muestra `login.errors.locked` con los minutos; con `?expired=1` muestra `login.expired` («Tu sesión ha caducado. Vuelve a entrar.»).
  - `api.test.ts`: con `fetch` simulado que da 401 en `GET /api/session` → se llama a la navegación con `/login?expired=1` una sola vez (sin bucle).
- [ ] **Paso 8.2:** ejecutar → FAIL. **Paso 8.3:** implementar; ESLint con `eslint-plugin-i18next` (`no-literal-string` en JSX) para que ningún texto quede escrito en el código. **Paso 8.4:** ejecutar → PASS.
- [ ] **Paso 8.5: E2E** `e2e/login.spec.ts` (Chromium, viewport 375 × 812): `webServer` de Playwright lanza `pnpm --filter @vigia/api start:e2e` (`apps/api/src/e2e-server.ts`: PGlite en memoria + usuario `e2e` sembrado con un secreto TOTP de prueba fijo en el código de la prueba, marcado como falso para gitleaks con `gitleaks:allow`; **se niega a arrancar si `NODE_ENV=production`** y no entra en la imagen) sirviendo `apps/web/dist`; casos: entrar bien → ve la pantalla de inicio con el nombre del usuario; salir → vuelve a entrar; código malo → mensaje de error; cambiar idioma a inglés → el botón dice «Sign in» y persiste al recargar; tema oscuro → `html[data-theme="dark"]` y persiste. Cookie de pruebas: `SESSION_COOKIE_NAME=vigia_session` (Chromium trata `localhost` como seguro, así que `Secure` sigue puesto).
- [ ] **Paso 8.6:** añadir trabajo `e2e` a `ci.yml` (instala solo Chromium, sube el informe si falla).
- [ ] **Paso 8.7:** `vectorlab-ux-skills:ux-audit` sobre la pantalla de entrar a 375 px y 1280 px, claro y oscuro; arreglar lo que salga dentro de lo aprobado en el boceto. Comparar con `design/mockups/login.html` con capturas.
- [ ] **Paso 8.8:** commit `feat(web): i18n, theme, login and home shell (block 2 step 8)`; push; CI en verde.

---

### Bloque 2 · Paso 9 de 11 — Imágenes, Compose, Caddy y publicación en GHCR

**Skill:** `superpowers:test-driven-development` (para los scripts: comprobaciones con `docker compose config` y `shellcheck`), `superpowers:verification-before-completion`. **Modelo:** Opus orquesta, `programador` escribe. **Aún no se toca el servidor.**

**Files:**
- Create: `apps/api/Dockerfile` (varias etapas: `node:<LTS exacta>-alpine` fijada por digest; construye shared + web + api; imagen final solo con `dist`, `apps/web/dist`, dependencias de producción y `drizzle/`; usuario `node`; `HEALTHCHECK` con `wget -qO- http://127.0.0.1:3000/api/health`)
- Create: `infra/compose/caddy/Dockerfile` (`caddy:<2.x exacta>-builder` + `xcaddy build --with github.com/caddy-dns/cloudflare@<versión exacta>` → `caddy:<2.x exacta>-alpine`; `setcap cap_net_bind_service=+ep /usr/bin/caddy`)
- Create: `infra/compose/docker-compose.yml`, `infra/compose/Caddyfile`, `infra/compose/.env.example`, `infra/compose/init-secrets.sh`, `infra/compose/deploy.sh`, `infra/compose/status.sh`, `docs/adr/0002-caddy-host-network.md`
- Create: `infra/compose/test-compose.sh`
- Modify: `.github/workflows/ci.yml` (trabajo `images` y comprobaciones de compose)

**Interfaces:**
- Produces:
  - Imágenes `ghcr.io/ariinromeror/vigia-api:<sha corto>` y `ghcr.io/ariinromeror/vigia-caddy:<sha corto>` (además `:main`), solo `linux/amd64`.
  - `.env.example` (sin valores): `VIGIA_VERSION`, `VIGIA_DOMAIN`, `VIGIA_TS_IP`, `VIGIA_MASTER_KEY`, `POSTGRES_PASSWORD`, `CF_API_TOKEN`, `ACME_EMAIL`.
  - Compose (proyecto `vigia`): red `vigia_net` con subred fija `172.30.0.0/24` y puerta `172.30.0.1`.
    - `db`: `postgres:<mayor.menor exacta>-alpine` por digest, volumen `vigia_db`, sin puertos, `healthcheck: pg_isready`, `mem_limit: 256m`, `shm_size: 64m`, `command` con `shared_buffers=64MB`, `max_connections=20`.
    - `migrate`: imagen api, `command: node dist/db/migrate.js`, `restart: "no"`, `depends_on: db (service_healthy)`, `mem_limit: 128m`.
    - `api`: `ipv4_address: 172.30.0.10`, sin puertos, `HOST=0.0.0.0` dentro del contenedor, `TRUST_PROXY=172.30.0.1`, `depends_on: migrate (service_completed_successfully)`, `mem_limit: 256m`.
    - `caddy`: `network_mode: host`, volúmenes `caddy_data` y `caddy_config`, `mem_limit: 64m`.
    - **Sin `env_file`:** cada servicio recibe en `environment:` solo sus variables, interpoladas desde `/opt/vigia/.env` (Caddy no ve la llave maestra; la API no ve el token de Cloudflare). La API recibe `DATABASE_URL=postgres://vigia:${POSTGRES_PASSWORD}@db:5432/vigia`. Volumen de `db` montado en `/var/lib/postgresql` (desde PostgreSQL 18 los datos van en un subdirectorio por versión).
    - En todos los de larga vida: `restart: unless-stopped`, `read_only: true` (con `tmpfs: /tmp`; `db` con su volumen y `tmpfs: /var/run/postgresql`), `cap_drop: [ALL]` (Caddy añade solo `NET_BIND_SERVICE`; `db` añade las mínimas que necesite: `CHOWN`, `SETUID`, `SETGID`, `FOWNER`, `DAC_READ_SEARCH`, comprobadas en el Paso 10), `security_opt: [no-new-privileges:true]`, usuario no root salvo el arranque de `db`. Total de límites: 576 MB, pero el objetivo es < 500 MB **de uso real** en reposo (se mide en el Paso 11).
  - Caddyfile: global `admin off`, `auto_https disable_redirects`, `default_bind {$VIGIA_TS_IP}`, `email {$ACME_EMAIL}`; sitio `{$VIGIA_DOMAIN}` con `tls { dns cloudflare {$CF_API_TOKEN} }`, `header Strict-Transport-Security "max-age=31536000"` (sin `includeSubDomains` ni `preload`), `header -Server`, `reverse_proxy 172.30.0.10:3000`. Nada escucha en `:80`.
  - `init-secrets.sh` (Arin, con `sudo`): crea `/opt/vigia/` (root, 700) y `/opt/vigia/.env` (root, 600) si no existe; genera `VIGIA_MASTER_KEY` (`openssl rand -base64 32`) y `POSTGRES_PASSWORD` (`openssl rand -hex 24`); toma `VIGIA_TS_IP` de `tailscale ip -4`; pide `VIGIA_DOMAIN` y `ACME_EMAIL` en claro y `CF_API_TOKEN` con `read -rs`; **nunca imprime valores**, solo «guardado». Si el archivo ya existe, no lo pisa (sale con aviso).
  - `deploy.sh <version>` (Arin, con `sudo`): copia `docker-compose.yml` y `Caddyfile` a `/opt/vigia/`, guarda la versión actual en `/opt/vigia/previous_version`, escribe la nueva en `.env`, `docker compose pull`, `up -d --wait --wait-timeout 180`; si falla, vuelve a la versión anterior con el mismo `up -d --wait` y sale con error. Al final imprime `docker compose ps` (sin `.env`).
  - `status.sh` (Arin, con `sudo`): `docker compose ps`, `docker stats --no-stream` de los contenedores `vigia-*` y `ss -tlnH`.
  - Trabajo `images` en CI: solo en `push` a `main`, `needs: [check, gitleaks, e2e]`, `permissions: contents: read, packages: write`; construye las dos imágenes, Trivy (`severity: CRITICAL,HIGH`, `ignore-unfixed: true`, `exit-code: 1`) **antes** de subir; sube a GHCR. Además, en `check`: `docker compose -f infra/compose/docker-compose.yml --env-file infra/compose/.env.example config -q` y `shellcheck infra/compose/*.sh`.

- [ ] **Paso 9.1: comprobaciones que fallan primero** (script `infra/compose/test-compose.sh`, ejecutado en CI): sobre `docker compose config --format json` comprueba con `jq` que ningún servicio tiene `ports`, que todos los de larga vida tienen `mem_limit`, `restart: unless-stopped`, `cap_drop` con `ALL` y `no-new-privileges`, y que solo `caddy` usa `network_mode: host`. Sin compose aún → falla.
- [ ] **Paso 9.2:** escribir Dockerfiles, compose, Caddyfile y scripts. `shellcheck` sin avisos; `test-compose.sh` pasa en CI (el Mint no tiene Docker: estas comprobaciones corren en CI).
- [ ] **Paso 9.3:** ADR 0002: por qué Caddy en la red del host atado a la IP de Tailscale (Docker publica en `127.0.0.1` por `daemon.json`; publicar en la IP de Tailscale falla al arrancar si Tailscale aún no tiene IP; con la red del host Caddy sale y Docker lo reintenta; la API no publica nada).
- [ ] **Paso 9.4:** commit `feat(infra): images, compose, Caddy and image publishing (block 2 step 9)`; push; CI en verde con las dos imágenes en GHCR y Trivy sin hallazgos altos.
- [ ] **Paso 9.5 (Arin, en GitHub):** poner los dos paquetes de GHCR como **públicos** (el repo ya lo es y las imágenes no llevan secretos), para que el servidor descargue sin guardar ningún token. Claude lo comprueba con `docker manifest inspect` en CI o `curl` anónimo al registro.

---

### Bloque 2 · Paso 10 de 11 — Primer despliegue en el servidor (DNS, secretos, usuario)

**Skill:** `superpowers:executing-plans`, `superpowers:verification-before-completion`. **Modelo:** Opus, esfuerzo alto. **No reiniciar el servidor. No tocar red, firewall ni systemd del host.**

**Arin con sus manos:** crear el token de Cloudflare, aprobar el registro DNS, lanzar los scripts con `sudo`, escanear el QR, probar desde el iPhone.

- [ ] **Paso 10.1 (lista de DNS, antes de tocar nada):** Arin abre Cloudflare → `mimbri.com` → DNS → Records y dice qué registros hay (o hace una captura). Claude los apunta en la bitácora (nombres y tipos; son públicos) y confirma que **no existe** `server` (`panel` lo usa otro proyecto). Si existe algo con ese nombre, se para y decide Arin.
- [ ] **Paso 10.2 (Arin, Cloudflare):** crear un token de API con permiso **Zone → DNS → Edit** solo para la zona `mimbri.com`, con caducidad (sugerido 1 año) y sin pegarlo en el chat. Anotar la fecha de caducidad en la bitácora (sin el token).
- [ ] **Paso 10.3 (Arin aprueba, Arin hace):** registro `A` `server` → IP de Tailscale del servidor, **solo DNS (nube gris, sin proxy)**, TTL automático. Claude comprueba desde el Mint `getent hosts server.mimbri.com` → una IP dentro de `100.64.0.0/10` (sin escribirla en el repo).
- [ ] **Paso 10.4:** Claude copia `infra/compose/` al servidor (`scp -r infra/compose homelab:~/vigia-compose`). Arin: `ssh -t homelab "sudo bash ~/vigia-compose/init-secrets.sh"` (escribe dominio, email y token sin eco). Como `/opt/vigia` es de root, la comprobación la lanza Arin: `ssh -t homelab "sudo stat -c '%a %U' /opt/vigia/.env"` → `600 root`.
- [ ] **Paso 10.5:** Arin: `ssh -t homelab "sudo bash ~/vigia-compose/deploy.sh <sha corto del último CI verde>"` → todos los servicios `healthy`, `migrate` en `exited (0)`.
- [ ] **Paso 10.6:** comprobaciones de Claude: desde el Mint `curl -sS -o /dev/null -w '%{http_code}' https://server.mimbri.com/api/health` → `200`; `curl -sSI https://server.mimbri.com/` muestra `strict-transport-security`, `content-security-policy` y sin cabecera `server`; certificado de Let's Encrypt válido (`curl -v` sin `-k`). En el servidor, `ssh homelab "ss -tlnH"` → solo `127.x`, `::1`, la IP de Tailscale (`:22`, `:443`) y DNS local; nada en `:80`, nada en `0.0.0.0`. Arin lanza `sudo bash ~/blindaje/checklist.sh D` → D4 PASS.
- [ ] **Paso 10.7 (Arin):** `ssh -t homelab "sudo docker compose --project-directory /opt/vigia -f /opt/vigia/docker-compose.yml --env-file /opt/vigia/.env exec api node apps/api/src/cli/create-user.ts"` (con `exec`, no `run`: la API tiene IP fija y un segundo contenedor falla; `/opt/vigia` es solo de root, así que el `cd` previo no funciona): escribe usuario y contraseña (sin eco), escanea el QR con la app de códigos del iPhone, escribe un código para confirmar.
- [ ] **Paso 10.8 (Arin, iPhone con Tailscale):** abrir `https://server.mimbri.com`, entrar con contraseña + código, cambiar a inglés y volver, probar tema oscuro, salir. Luego **apagar Tailscale en el iPhone** y abrir la misma dirección → no abre. Volver a encenderlo.
- [ ] **Paso 10.9 (si algo falla):** si el certificado no sale, mirar `sudo docker compose logs caddy` (Arin lo lanza; el token no aparece en los logs de Caddy). Si el iPhone no resuelve el nombre, comprobar en la consola de Tailscale que el DNS no lo bloquea (algunos routers rechazan respuestas con IPs 100.x); arreglo: en Tailscale DNS, «Override local DNS» con un resolvedor público. Nada de esto cambia el firewall.
- [ ] **Paso 10.10:** documentar en `README.md` (inglés) «Deploying» con los tres comandos (`init-secrets.sh`, `deploy.sh`, `create-user.ts`) y en `docs/seguridad/emergencia.md` el caso «se filtra el token de Cloudflare» (revocar en Cloudflare → crear otro → editar `/opt/vigia/.env` → `deploy.sh` con la misma versión). Commit `feat(infra): first deployment on the server (block 2 step 10)`.

---

### Bloque 2 · Paso 11 de 11 — Comprobación final del bloque

**Skill:** `superpowers:verification-before-completion`. **Modelo:** Opus, esfuerzo alto. **No reiniciar.**

- [ ] **Paso 11.1:** repasar el «Terminado cuando» del mapa, punto por punto, con prueba de cada uno:
  - `DESIGN.md` y las 13 pantallas aprobadas → citar las entradas de la bitácora.
  - CI en verde → `gh run list --branch main --limit 1` con `success`.
  - Login desde el iPhone en los dos idiomas con Tailscale; sin Tailscale no abre → lo que Arin confirmó en 10.8.
  - Sesión 30 min / 12 h, CSRF y bloqueo → nombres de las pruebas del Paso 7 en verde en el último CI.
  - `ux-audit` de entrar → resultado del Paso 8.
- [ ] **Paso 11.2:** medir memoria en reposo (Arin: `sudo bash ~/vigia-compose/status.sh`, 10 min después de entrar sin tocar nada): suma de `vigia-*` < 500 MB; anotar la cifra por contenedor en `docs/seguridad/blindaje.md` (apartado nuevo «Panel, first deployment») y en el README.
- [ ] **Paso 11.3:** sesión real: Arin entra desde el Mint, deja la pestaña 31 min sin tocar y pulsa algo → vuelve a «Entrar» con el aviso de sesión caducada.
- [ ] **Paso 11.4:** checklist completo del servidor (Arin: `sudo bash ~/blindaje/checklist.sh`) → mismo resultado que el Paso 12 del Bloque 1 (34 PASS, 0 FAIL).
- [ ] **Paso 11.5:** añadir a `infra/blindaje/CHECKLIST.md` la fila **P4** — «MANUAL: tras el reinicio de P3, sin tocar nada, `https://server.mimbri.com/api/health` da 200 desde el Mint en menos de 5 min» → **PENDING** (se hace con P3).
- [ ] **Paso 11.6:** cierre del bloque en la bitácora («Bloque 2 cerrado», con P4 pendiente si P3 sigue pendiente) y prompt del **Bloque 3 · Paso 1** (plan detallado del Bloque 3, con `superpowers:writing-plans`).
