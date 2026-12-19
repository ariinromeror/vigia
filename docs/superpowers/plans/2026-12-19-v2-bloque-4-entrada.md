# V2 · Bloque 4 — Entrada: plan detallado

## En corto (para Arin)

- Entrada nueva con el faro, igual que el boceto que aprobaste. Tocas la luz y cambia entre claro y oscuro.
- Icono nuevo del faro y un número rojo con los problemas reales abiertos.
- Entras con la cara o la huella. La sesión dura 90 días desde el último uso. Con contraseña, todo sigue como hoy.
- En Ajustes ves la lista de aparatos, puedes quitar cualquiera y cerrar todas las sesiones menos la tuya.
- Si quitas el aparato que estás usando, tu sesión se cierra en ese momento. Te avisa antes de confirmar.
- Añadir un aparato y cerrar todas las sesiones piden el código de 6 cifras. Quitar un aparato no lo pide, porque solo resta acceso.
- Son 8 pasos. Solo te necesito en el 7 (pruebas en tu iPhone) y en el 8 (el sí para publicar).
- En el Paso 7 hay que borrar el icono viejo del iPhone y ponerlo otra vez: es la forma segura de ver el nuevo. Habrá que volver a activar los avisos.

---

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 8» es **una ventana**. Al terminar: comprobación, commit local por ruta, `BITACORA.md`, `docs/aprendizaje/APRENDIZAJE.md` (3 preguntas), «CONTINUAR AQUÍ» con el prompt siguiente y cierre corto. Nunca dos pasos en la misma ventana.
>
> **Quién ejecuta:** Sonnet, esfuerzo alto, todos los pasos (decisión de Arin; manda sobre los modelos del mapa). El plan ya trae las decisiones: si algo no coincide, o una orden falla dos veces, **parar y avisar**; no improvisar.

**Goal:** entrar en Vigía con la cara o la huella desde una pantalla propia, sin aflojar nada de lo que hoy la protege.

**Architecture:** la API guarda llaves de acceso (passkeys) en una tabla nueva y cada sesión sabe si nació de una contraseña o de una llave. Las de contraseña conservan sus límites; las de llave duran 90 días desde el último uso y mueren con su llave (borrado en cascada). Los retos son de un solo uso, viven 5 minutos en memoria y los de alta van atados a la sesión que escribió el código. La web habla con el aparato por una sola puerta (`passkey-client`), que la demo y las pruebas sustituyen. El login es el boceto aprobado, pasado a React con colores propios. El número del icono sale del semáforo en vivo y, con la app cerrada, del propio aviso.

**Tech Stack:** TypeScript, Zod 4, Drizzle (PGlite en pruebas), Fastify, React 19, Vitest, Playwright, `@simplewebauthn/server` 14.2.1 y `@simplewebauthn/browser` 14.2.0.

**Spec:** [2026-12-16-vigia-v2-design.md](../specs/2026-12-16-vigia-v2-design.md), §7, §10 (llaves y tipo de sesión), §11 (falla la cara) y §14. Mapa: [2026-12-16-vigia-v2-mapa.md](2026-12-16-vigia-v2-mapa.md), «Bloque 4» y «Reglas para todos los pasos». Boceto: `design/mockups/login-faro/`.

## Decisiones del Paso 1

1. **Biblioteca: `@simplewebauthn/server` 14.2.1 y `@simplewebauthn/browser` 14.2.0**, versiones exactas. Comprobado el 2026-12-19: última publicación hace 4 días, licencia MIT, Node 22 o más, `pnpm audit` sin avisos en la instalación aparte, tipos correctos con el `tsconfig` estricto del proyecto, unos 23 MB de memoria en la API (hoy usa 56 de 256). La del navegador no trae dependencias. El proyecto ya tiene 1 aviso moderado ajeno; CI solo corta en `high`.
2. **Probado fuera del repositorio:** con una llave simulada, la biblioteca acepta la buena y rechaza sin comprobación de persona, otro dominio, reto viejo, contador hacia atrás, firma mala y basura. En el Chromium del proyecto, la llave virtual hace alta y entrada completas en `localhost`.
3. **Quitar el aparato mientras se usa: la sesión se cierra en el acto**, no se convierte en sesión de contraseña. Se cierran todas las sesiones de esa llave, también sus conexiones en vivo. El diálogo avisa antes.
4. **Añadir pide código; quitar, no.** El mapa y el diseño solo ponen el código en el alta. Quitar solo resta acceso, igual que quitar un móvil, y tras «Cerrar todas las sesiones» permite quitar el perdido sin esperar otro código.
5. **«Aparato» es una llave.** El iPhone la guarda en el llavero de iCloud, así que Safari, la app instalada y otros aparatos de Apple de la misma cuenta comparten una. Quitarla los saca a todos. Queda escrito en el ADR.
6. **Galleta de la sesión:** la de llave lleva `Max-Age` de 90 días y se renueva en cada `GET /api/session`. Sin eso el iPhone la borraría al cerrar la app. La de contraseña sigue sin `Max-Age`.
7. **El bloqueo por contraseñas malas no bloquea la cara**, y entrar con la cara no borra ese contador. La entrada con cara tiene su límite de 10 intentos por minuto.
8. **`GET /api/auth/methods` es público** y solo dice si hay alguna llave (`{ passkey: true }`). La petición de entrada no incluye identificadores de llaves.
9. **Dominio de la llave:** sale de la cabecera `Origin`, solo si está en `allowedOrigins` (`apps/api/src/security/csrf.ts:17`). En producción esa lista tiene solo el dominio del panel.
10. **Número rojo:** suma de los motivos `problem-critical` y `problems-open` del semáforo en vivo. No hace peticiones, así que no alarga la sesión de contraseña. Con la app cerrada, el número viaja en el aviso; por eso se tocan también `packages/shared/src/alerts/push.ts` y `apps/worker/src/push/`, que el mapa no citaba. Si un problema se resuelve con la app cerrada, el número baja al abrirla o con el siguiente aviso.
11. **Cuatro iconos, los mismos nombres.** `icon.svg` pasa a ser la versión simple (icono de la pestaña, que hoy no existe); los tres PNG salen del dibujo grande.
12. **Del login de hoy desaparecen** el lema, la pista del código y la ayuda de «sin acceso», porque el boceto no los tiene. Los avisos (sesión cerrada, datos incorrectos, bloqueo) van entre el título y los campos.
13. **Sesiones caducadas:** el servidor guarda 16 filas, casi todas muertas. «Cerrar todas» las borra, pero solo cuenta las que seguían vivas.
14. **Migración única:** `0013_passkeys` (Paso 4). Hoy hay 13 aplicadas, de `0000` a `0012`.
15. **Líneas del mapa confirmadas:** `apps/api/src/auth/sessions.ts:6-7` guarda los límites; `sessions` está en `packages/db/src/schema/auth.ts:22-34`; las carpetas `login/`, `settings/`, `pwa/`, `public/` y `e2e/login.spec.ts` existen. La prueba de la cara del Bloque 1 salió bien, así que los Pasos 4 y 5 se hacen.

**Fuera de este bloque (a `docs/IDEAS.md`):** aviso al móvil al añadir una llave; limpieza nocturna de sesiones muertas; recordar en cada navegador la última forma de entrar; pedir al iPhone que borre la llave quitada; la frase de auditoría de un código malo en reglas de ruido habla de «reiniciar una app».

## Global Constraints

- Rama local `v2/bloque-4-entrada`. Un commit local por paso, sin subir. Un solo commit en `main` al cerrar (Paso 8).
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con el sí de Arin.
- El repositorio es público: ni IP, ni correos, ni nombres de equipos, ni el dominio privado del panel. Secretos nunca en el chat ni en el repositorio.
- No se tocan `docs/BITACORA-servidor-antigua.md` ni `docs/GUIA-APPS.md`.
- Base de datos: solo se **añade**. Vuelta atrás: `sudo vigia update v2.0.0-beta.3`.
- Contraseña: 30 minutos sin uso y 12 horas como mucho, sin cambios. Llave: 90 días desde el último uso.
- Comprobación de persona (cara, huella o PIN) **obligatoria** en el alta y en la entrada.
- Reiniciar, parar, arrancar, aprobar reglas y cambiar claves siguen pidiendo el código, también con sesión de cara.
- `apps/api/src/security/headers.ts` no cambia: `git diff main -- apps/api/src/security/headers.ts` vacío en todos los pasos.
- El boceto no se rediseña. El amarillo como botón existe solo en el login.
- Todo texto visible en español e inglés. Código, commits y ADR en inglés.
- Archivos de 200 líneas como mucho. `free -h` antes de las pruebas (parar por debajo de 4 GB disponibles); pruebas por paquete con `--maxWorkers=2`; un solo agente a la vez.
- Lint: `NODE_OPTIONS=--max-old-space-size=4096 pnpm lint`.
- Los rechazos de una llave se registran con `log.info`, no con `error`: Vigía lee sus propios registros y crearía problemas.
- Arin no toca la terminal. Se le pide una cosa cada vez, en una frase.

## Review Focus

1. **Cerrar la app del iPhone y abrirla al día siguiente:** la sesión sigue. → Tarea 4.3 (`the passkey cookie lasts 90 days and is renewed`).
2. **El iPhone sigue ofreciendo una llave ya quitada del panel:** se explica y se ofrece contraseña, sin error genérico. → Tareas 4.6 (`a removed key answers PASSKEY_UNKNOWN`) y 5.2.
3. **Quitar el aparato con el panel abierto en vivo:** la conexión se corta al momento, no al minuto. → Tarea 4.7 (`removing the key closes its live socket at once`).
4. **No se puede saber si hay llaves (servidor lento o caído):** sale la contraseña. → Tarea 5.2 (`if the methods cannot be read, the password form shows`).
5. **Móvil tumbado o ventana baja, con aviso de bloqueo y tres errores:** el formulario no se corta y se puede bajar. → Tarea 2.3 (`a notice and three errors never cut the form`).

Además: dos envíos de la misma respuesta a la vez (4.6) y el alta abandonada a medias (5.3).

## Preparación de cada ventana

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"
VIGIA_SSH=…    # usuario@dirección: está en la nota final de «CONTINUAR AQUÍ»
VIGIA_SUDO=…   # archivo de la clave sudo: está en la misma nota
srv() { ssh -o BatchMode=yes "$VIGIA_SSH" "sudo -S -p '' bash -c $(printf %q "$1")" < "$VIGIA_SUDO"; }
vsql() { srv "docker exec -e PGOPTIONS='-c log_min_messages=panic -c log_min_error_statement=panic' vigia-db-1 psql -U vigia -d vigia -tAc $(printf %q "$1")"; }
git switch v2/bloque-4-entrada && git status --short   # solo los dos ajenos
```

Las funciones no duran entre llamadas: se definen en cada una. El servidor solo hace falta en los Pasos 7 y 8.

## Plantilla del prompt de cada paso

Cada paso trae su nombre y su skill; el resto es igual.

```
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V2 · Bloque 4 · Paso N de 8: <nombre>.

Plan: docs/superpowers/plans/2026-12-19-v2-bloque-4-entrada.md. Lee «Decisiones del Paso 1», «Global Constraints», «Review Focus», «Preparación de cada ventana», lo que va de «Cómo deshacer un paso» a «Cierre común» y el «Paso N de 8» entero. Nada más del plan.
Skill: <la del paso>. Rama v2/bloque-4-entrada.
Sigue el paso al pie de la letra. Si algo no coincide con el plan o una orden falla dos veces, para y avísame en una frase.

<apartado «SERVIDOR Y SEGURIDAD» copiado de «CONTINUAR AQUÍ»>

CIERRE
Commit local del paso, entrada en BITACORA.md, sección en APRENDIZAJE.md con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso N+1 (esta misma plantilla) y el mismo prompt en el chat. Háblame en español, muy corto y sin jerga. No hagas el paso siguiente. Cierra con: «abre un chat nuevo en esta carpeta y escribe /estado».
```

**Cómo deshacer un paso de código:** `git reset --hard <commit del paso anterior>` en la rama. **En el servidor:** `sudo vigia update v2.0.0-beta.3`.

**Regla de parada (todos los pasos):** parar y avisar en una frase si una prueba que debía salir verde sigue roja tras dos intentos, si un archivo pasa de 200 líneas sin un corte con sentido, si la migración trae `DROP` o toca algo que no es de este bloque, si hay que aflojar una cabecera de seguridad, o si el servidor no vuelve en 3 minutos.

**Cierre común:** `pnpm typecheck`, lint, las pruebas de los paquetes tocados y, si cambió la web, `pnpm --filter @vigia/web build && pnpm e2e`. Todo en verde antes del commit.

---

## Paso 1 de 8 — Plan detallado

Hecho: código, mapa y diseño leídos, líneas confirmadas, decisiones probadas y este plan. Sin código de producto.

- [x] Arin dice sí al plan.
- [x] Crear la rama `v2/bloque-4-entrada` desde `main` y guardar este plan en `docs/superpowers/plans/2026-12-19-v2-bloque-4-entrada.md`.
- [x] Ideas a `docs/IDEAS.md`, bitácora, `APRENDIZAJE.md` con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso 2 y commit `docs: plan v2 block 4, sign-in`.

---

## Paso 2 de 8 — Login del faro

Skill: `superpowers:executing-plans`, `vectorlab-ux-skills:reduced-motion` y, al final, `vectorlab-ux-skills:ux-audit` · Depende de: Paso 1 · Arin: nada.

En este paso solo existe la contraseña. El botón de la cara llega en el Paso 5.

### Task 2.1: La escena y la luz

**Files:** Create `apps/web/src/login/faro/faro-scene.tsx`, `faro-lamp.tsx`, `faro-land.tsx`, `faro-icons.tsx`, `use-lamp.ts`, `faro-lamp.test.tsx`; `apps/web/src/styles/faro-colors.css`, `faro-scene.css`, `faro-form.css`. Modify `apps/web/src/styles/index.css`, `apps/web/src/i18n/locales/{es,en}.json`.

**Interfaces (Produces):**

```ts
// use-lamp.ts: usa chooseTheme (theme/apply-theme.ts), así se recuerda igual que hoy
export function useLamp(): { theme: Theme; used: boolean; moving: boolean; flip: () => void };
// faro-lamp.tsx: <g role="button" tabIndex={0}>, Enter y Espacio con preventDefault
export function FaroLamp(props: { theme: Theme; onFlip: () => void }): ReactElement;
export function FaroScene(props: { theme: Theme; used: boolean; onFlip: () => void }): ReactElement;
export function FaroLand(): ReactElement;   // las dos colinas
export function FaceIcon(): ReactElement; export function KeyIcon(): ReactElement; export function DoorIcon(): ReactElement;
```

- [ ] Copiar los dibujos (`path`, estrellas, `viewBox`) tal cual de `design/mockups/login-faro/login.js`, y las reglas de `form.css` y `scene.css` a los tres archivos CSS. Cambios obligados, y solo estos:
  - Prefijo `faro-` en clases, variables y animaciones (`.page` ya existe en la web). Los `fill="var(--x)"` pasan a clases.
  - Las variables y su transición de 0,9 s viven en `:root:has(.faro)` y `:root[data-theme='light']:has(.faro)`, para no tocar el resto del panel. También el fondo de `html` y `body`.
  - Desde 768 px, `.faro-land` no es `absolute`: es `position: relative; min-height: max(100dvh, 700px); padding-top: 96px; display: flex; align-items: end`, con la escena absoluta detrás. Se ve igual, pero la página crece si el formulario es alto.
  - Sin `style=""` ni `<style>`: la política de seguridad los bloquea.
- [ ] `moving` pone las clases del parpadeo y del giro durante 1000 ms y limpia su temporizador al desmontar. Con `prefers-reduced-motion: reduce`, sin transiciones ni animaciones.
- [ ] **Pruebas** (`faro-lamp.test.tsx`): `the lamp switches the theme and remembers it` (botón «Cambiar a modo oscuro» → `data-theme="dark"`, `localStorage['vigia.theme'] === 'dark'` y el botón pasa a «Cambiar a modo claro»); `the lamp works with Enter and Space`; `the hint goes away after the first use`.

### Task 2.2: El formulario

**Files:** Create `apps/web/src/login/password-box.tsx`, `code-boxes.tsx`, `enter-button.tsx`, `language-button.tsx`. Modify `login-page.tsx`, `login-form.tsx`, `login-page.test.tsx`, `login-errors.test.tsx`, `apps/web/src/app.test.tsx`, `apps/web/src/setup/setup-page.test.tsx`, `apps/web/src/styles/auth.css`, textos. Move `login/password-input.tsx` → `setup/password-input.tsx` (solo lo usa el asistente).

**Interfaces (Produces):**

```ts
export function PasswordBox(props: { control: FieldControl; value: string; inputRef: Ref<HTMLInputElement>; onChange: (v: string) => void; onBlur: () => void }): ReactElement;
export function CodeBoxes(props: { control: FieldControl; value: string; inputRef: Ref<HTMLInputElement>; onChange: (v: string) => void; onBlur: () => void }): ReactElement;
export function EnterButton(props: { busy: boolean; icon: ReactNode; detail?: string | undefined; type: 'submit' | 'button'; onClick?: (() => void) | undefined }): ReactElement;
export function LanguageButton(): ReactElement;
```

- [ ] `useLoginForm`, `login-errors.ts` y `login-validation.ts` no cambian. `Field` se reutiliza, con estilos bajo `.faro` y sin su icono de error (el boceto no lo lleva).
- [ ] `CodeBoxes`: seis cajas de dibujo (`aria-hidden`) y **un solo** campo real transparente encima, con `inputMode="numeric"`, `autoComplete="one-time-code"` y `maxLength={6}`. La caja activa es `min(longitud, 5)` y solo se marca con el foco dentro.
- [ ] `EnterButton` ocupado: `aria-busy` y texto «Entrando». No se usa `disabled`; `submit` ya ignora el segundo envío.
- [ ] `LanguageButton` enseña el otro idioma, con su atributo `lang`, y llama a `chooseLanguage`.
- [ ] `login-notices.tsx` va entre el `h1` y los campos, con fondo `--faro-field` y texto `--faro-text` (contraste 15 a 1) y `--faro-bad` para errores (10 a 1).
- [ ] Textos (es / en):
  - `login.title`: Vigía / Vigía · `login.say`: El servidor de casa, siempre a la vista. / Your home server, always in sight.
  - `login.submitting`: Entrando / Signing in · `login.lampHint`: Pulsa la luz para cambiar el modo / Tap the light to change the mode
  - `login.toLight`: Cambiar a modo claro / Switch to light mode · `login.toDark`: Cambiar a modo oscuro / Switch to dark mode
  - `login.see`: Ver / Show · `login.hide`: Ocultar / Hide · `login.showPassword`: Ver contraseña / Show password
  - `login.errors.codeInvalid`: Escribe las 6 cifras de tu app de códigos. / Enter the 6 digits from your code app.
  - Se borran `login.tagline`, `login.codeHint` y `login.help`.
- [ ] `auth.css` se queda solo con lo que usa el asistente (`.auth-prefs`, `.pref`, `.pref-label`). Antes de borrar cada regla, `grep` de su clase.
- [ ] **Pruebas:** las de hoy se conservan con el título «Vigía» y el botón «Ver contraseña». Nuevas: `the boxes show the typed digits` (escribir `12ab3` deja `123` en el campo y `1`, `2`, `3` en las cajas); `while signing in the button is busy and a second click sends nothing` (una sola llamada a `POST /api/auth/login`); `the language button changes the language and remembers it`.
- [ ] `pnpm --filter @vigia/web test --maxWorkers=2 src/login src/setup src/app.test.tsx` → rojo antes, verde después.

### Task 2.3: Navegador, comparación y diseño

**Files:** Modify `e2e/login.spec.ts`, `e2e/setup.spec.ts`, `design/DESIGN.md` (§15 nuevo).

- [ ] En los e2e: título «Vigía»; el idioma se cambia con el botón «English»; el modo, con el botón «Cambiar a modo oscuro».
- [ ] Pruebas nuevas en `e2e/login.spec.ts`:
  - `the login fits every size`: 320×568, 360×740, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1280×800 y 1920×1080, en claro y oscuro: sin desplazamiento lateral y con el título y «Entrar» dentro de la página.
  - `a notice and three errors never cut the form`: 844×390 y 768×600, con `POST /api/auth/login` respondiendo `429 locked` y, después, los tres campos vacíos: el `h1` tiene `y >= 0` y se llega a «Entrar» bajando.
  - `the keyboard reaches everything in order`: idioma, luz, usuario, contraseña, ver, código, Entrar.
  - `with reduced motion nothing moves`: tras tocar la luz, `document.getAnimations()` da 0.
  - `the login breaks no security rule`: ningún mensaje de consola con «Content Security Policy».
- [ ] **Comparación con el boceto**, con un guion temporal fuera del repositorio (Playwright; la web con `vite preview`, el boceto con `file://`). En los 9 tamaños, 2 modos y 2 idiomas, con el boceto en `usepass` y su enlace `.pass .other` oculto, la posición y el tamaño de estas parejas difieren **2 px como mucho**: `h1`; `#u` y `#login-username`; `#p` y `#login-password`; `.boxes` y `.faro-boxes`; `.pass .in` y `.faro-enter`; `.near` y `.faro-near`; `.sea` y `.faro-sea`; `.hint` y `.faro-hint`; `.lang` y `.faro-lang`. Además, mirar a ojo 320, 390, 768, 1280 y 1920 en los dos modos.
- [ ] `DESIGN.md` §15 «Login: the lighthouse»: botón amarillo y paleta propia solo en esta pantalla, movimiento de 0,9 s, la luz como interruptor y los contrastes medidos (texto 8,3 o más; error 5,4 o más; borde 3,4 o más).
- [ ] `vectorlab-ux-skills:ux-audit` sobre `login/`. Se arregla lo que no contradiga el boceto; lo demás se apunta.
- [ ] Cierre común, también `pnpm --filter @vigia/web build:demo && pnpm e2e:demo`. Commit `feat(web): lighthouse login (block 4 step 2)`.

---

## Paso 3 de 8 — Icono y número rojo

Skill: `superpowers:test-driven-development` · Depende de: Paso 1 · Arin: nada.

### Task 3.1: Los cuatro iconos

**Files:** Replace `apps/web/public/icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`. Modify `apps/web/index.html`. Create `apps/web/src/pwa/icons.test.ts`.

- [ ] **Prueba primero:** `the three PNG icons have their size and no transparency` (ancho en el byte 16, alto en el 20, tipo de color `2` en el 25; 192, 512 y 180); `the small icon is the lighthouse` (`icon.svg` es idéntico a `design/mockups/login-faro/icon-small.svg`); `the page links the tab icon`.
- [ ] `icon.svg` es copia de `icon-small.svg`. Los PNG salen de `icon.svg` del boceto con Playwright: página del tamaño exacto, SVG al 100 % sin márgenes y `page.screenshot()` (da RGB sin transparencia, comprobado).
- [ ] `index.html`: `<link rel="icon" type="image/svg+xml" href="/icon.svg" />`. El manifiesto no cambia y la lista de archivos de la demo tampoco.

### Task 3.2: El número con la app abierta

**Files:** Create `apps/web/src/pwa/app-badge.ts`, `app-badge.test.ts`, `use-app-badge.ts`, `use-app-badge.test.tsx`. Modify `apps/web/src/shell/app-shell.tsx`.

```ts
/** Real open problems inside a traffic light: the same number the light and the list show. */
export function openProblems(light: TrafficLight): number;
export function badgeSupported(): boolean;
/** Puts the number on the app icon; 0 takes it away. Never fails. */
export async function showBadge(count: number): Promise<void>;
/** Only in the installed app and where badges exist; otherwise it does not even subscribe. */
export function useAppBadge(): void;
```

- [ ] **Pruebas:** `critical and counted problems add up` (dos `problem-critical`, un `problems-open` con valor 3 y un `disk-high` → 5); sin motivos → 0; `showBadge(3)` llama a `setAppBadge(3)`; `showBadge(0)` llama a `clearAppBadge` y no a `setAppBadge`; sin soporte o con error, termina sin fallar; `a browser tab does not subscribe`; `the installed app shows the number and updates it`.
- [ ] El gancho usa `useLive('traffic-light', isStandalone() && badgeSupported())`, sin ninguna llamada a `apiFetch`.

### Task 3.3: El número con la app cerrada

**Files:** Modify `packages/shared/src/alerts/push.ts`, `push.test.ts`, `apps/worker/src/push/outbox-sender.ts`, `outbox-sender.test.ts`, `apps/web/public/sw.js`, `apps/web/src/pwa/sw.test.ts`. Create `apps/worker/src/push/open-problems.ts`.

```ts
// PushPayload gana: badge: z.number().int().nonnegative().optional()
export async function countOpenProblems(db: Db, serverId: string): Promise<number>;   // open + problemScopeWhere('real')
```

- [ ] **Pruebas del worker:** `the push carries the real open problems` (2 reales abiertos, 1 callado, 1 de prueba y 1 resuelto → `badge: 2`); sin problemas, `badge: 0`; con la cola vacía no se cuenta nada.
- [ ] **Pruebas de `sw.js`:** `badge` 2 pone 2; 0 lo quita; sin `badge` no toca nada; sin soporte o con error, **el aviso sale igual**.
- [ ] Contar una vez por tanda en `sendOutbox` y pasar el número a `buildPayload`.
- [ ] Cierre común. Commit `feat: lighthouse icon and open-problem badge (block 4 step 3)`.

---

## Paso 4 de 8 — Cara o huella: el servidor

Skill: `superpowers:test-driven-development` y, al final, `security-review` · Depende de: Paso 1 · Arin: nada.

### Task 4.1: Biblioteca y contratos

**Files:** Modify `apps/api/package.json`, `pnpm-lock.yaml`, `packages/shared/src/audit.ts`, `audit.test.ts`, `index.ts`, `packages/db/src/audit/write-audit.ts` (`ALLOWED_KEYS`), `apps/web/src/audit/audit-phrase.ts`, textos. Create `packages/shared/src/passkeys.ts`, `passkeys.test.ts`.

```ts
export const SecurityCodeInput = z.strictObject({ code: z.string().regex(/^\d{6}$/) });
export const PasskeyRegistration;   // id, rawId, type 'public-key', clientExtensionResults, response { clientDataJSON, attestationObject, transports? }
export const PasskeyAssertion;      // igual, con response { clientDataJSON, authenticatorData, signature, userHandle? }
export const PasskeyCreateInput = z.strictObject({ label: z.string().trim().min(1).max(60), response: PasskeyRegistration });
export const PasskeyLoginInput = z.strictObject({ response: PasskeyAssertion });
export const PasskeyView = z.object({ id: z.uuid(), label: z.string(), createdAt: z.iso.datetime(), lastUsedAt: z.iso.datetime().nullable(), current: z.boolean() });
export const LoginMethods = z.object({ passkey: z.boolean() });
// AuditEvent gana 'passkey.added' y 'passkey.removed' (settings). AuditDetail y ALLOWED_KEYS ganan 'method'.
```

- [ ] Los textos en base64url se validan con `/^[A-Za-z0-9_-]+$/` y tope: identificadores 1400, `attestationObject` 20000, el resto 4096. Las claves de más se descartan.
- [ ] `pnpm --filter @vigia/api add -E @simplewebauthn/server@14.2.1`; `pnpm audit --audit-level high` → sale con 0.
- [ ] Frases de auditoría (es / en): `login.ok` con `method: 'passkey'`: Entró en el panel con cara o huella / Signed in with face or fingerprint. `passkey.added`: Añadió «{{label}}» para entrar con cara o huella / Added “{{label}}” for face or fingerprint sign-in. `passkey.removed`: Quitó «{{label}}» de la entrada con cara o huella / Removed “{{label}}” from face or fingerprint sign-in.
- [ ] **Pruebas:** respuesta válida aceptada; con `+`, con 20001 caracteres o con otro `type`, rechazada; nombre vacío o de 61, rechazado; todos los eventos tienen frase (la prueba ya existe).

### Task 4.2: Tabla y migración

**Files:** Modify `packages/db/src/schema/auth.ts`, `auth.test.ts`, `packages/db/src/upgrade-from-v1.test.ts`. Create `packages/db/drizzle/0013_passkeys.sql` (generado) y su `meta/`.

```ts
export const passkeys = pgTable('passkeys', {
  id: uuid('id').primaryKey().defaultRandom(),
  serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  credentialId: text('credential_id').notNull().unique(),
  publicKey: text('public_key').notNull(),                     // base64url
  counter: bigint('counter', { mode: 'number' }).notNull().default(0),
  transports: jsonb('transports').$type<string[]>().notNull().default([]),
  label: text('label').notNull(),
  createdAt: timestamptz('created_at').notNull(),
  lastUsedAt: timestamptz('last_used_at'),
});
// sessions gana:
kind: text('kind').notNull().default('password'),
passkeyId: uuid('passkey_id').references(() => passkeys.id, { onDelete: 'cascade' }),
```

- [ ] `pnpm --filter @vigia/db db:generate --name passkeys` → una tabla nueva, dos `ADD COLUMN` en `sessions` y sus claves ajenas. Cualquier otra cosa: parar.
- [ ] **Pruebas:** `deleting a passkey deletes its sessions and no other`; el mismo `credential_id` dos veces falla; `upgrade-from-v1`: una sesión de `v1` sigue igual, con `kind = 'password'` y `passkey_id = null`, y hay 14 migraciones.

### Task 4.3: Cuánto dura cada sesión

**Files:** Create `apps/api/src/auth/session-lifetime.ts`, `session-lifetime.test.ts`. Modify `sessions.ts`, `sessions.test.ts`, `peek-session.ts`, `routes.ts`.

```ts
export const IDLE_MS = 30 * 60_000; export const MAX_MS = 12 * 3_600_000; export const PASSKEY_IDLE_MS = 90 * 24 * 3_600_000;
export type SessionKind = 'password' | 'passkey';
/** Only a row marked 'passkey' that still has its key gets the long life; anything else is strict. */
export function sessionKind(row: { kind: string; passkeyId: string | null }): SessionKind;
export function expiryFrom(kind: SessionKind, nowMs: number): Date;
export function isSessionAlive(row: { kind: SessionKind; lastSeenAt: Date; expiresAt: Date }, nowMs: number): boolean;
// sessions.ts: meta gana passkeyId?: string; SessionContext gana kind y passkeyId
// routes.ts: export function sessionCookieOptions(kind: SessionKind)   // passkey: COOKIE_OPTIONS + maxAge 7776000
```

- [ ] `touchSession`: en las de llave, además de `lastSeenAt`, mueve `expiresAt` a 90 días desde ahora.
- [ ] `GET /api/session` vuelve a poner la galleta solo si la sesión es de llave.
- [ ] **Pruebas:** las de contraseña de hoy siguen iguales. Con llave: viva a los 89 días, muerta a los 90, viva al cabo de un año si se usa cada 60 días; `the passkey cookie lasts 90 days and is renewed` (`Max-Age=7776000`); una fila `passkey` sin llave sigue las reglas de contraseña; la conexión en vivo no alarga la sesión.

### Task 4.4: Piezas comunes

**Files:** Create `apps/api/src/auth/login-outcome.ts`, `confirm-security-code.ts`, `confirm-security-code.test.ts`. Modify `apps/api/src/auth/routes.ts`.

```ts
export interface LoginOutcome {
  /** Session row and cookie, audit line, device cookie and alerts: the same for every way in. */
  succeed: (request: FastifyRequest, reply: FastifyReply, user: { userId: string; username: string; passkeyId?: string }, nowMs: number) => Promise<SessionInfo>;
  fail: (request: FastifyRequest, nowMs: number) => Promise<void>;
}
export function createLoginOutcome(deps: { db: Db; serverId: string; config: Config; clock: () => number; log: AuditDeps['log'] }): LoginOutcome;

export class SecurityCodeError extends Error { code: 'SECURITY_CODE_INVALID' | 'SECURITY_CODE_USED' | 'SECURITY_CODE_LOCKED'; status: 401 | 423 }
export async function confirmSecurityCode(deps: AuditDeps & { masterKey: Buffer; lock: CodeLock }, who: Who, code: string): Promise<void>;
```

- [ ] `login-outcome.ts` es lo que hoy hace `routes.ts:46-91`, movido tal cual. Contraseña y cara comparten la misma ventana de fallos. Las pruebas de `routes.test.ts` y `new-device.test.ts` pasan **sin tocarlas**.
- [ ] `confirmSecurityCode` sigue el modelo de `apps/api/src/noise/confirm-noise-code.ts`: `target: 'security'`, `scope: 'security'`, aviso con sujeto `security-code` y el **mismo** candado que las demás pantallas.
- [ ] **Pruebas:** código malo → 401 y línea de auditoría; repetido → `USED` y no cuenta para el bloqueo; cinco malos → 423 y un aviso.

### Task 4.5: Alta de una llave

**Files:** Create en `apps/api/src/auth/passkeys/`: `challenge-store.ts`, `relying-party.ts`, `passkey-errors.ts`, `passkey-store.ts`, `register-passkey.ts`, `passkey-routes.ts`, con sus pruebas; `apps/api/test/soft-passkey.ts`. Modify `apps/api/src/server.ts`.

```ts
export const CHALLENGE_TTL_MS = 5 * 60_000; export const MAX_PENDING = 200;
export interface ChallengeStore { issue: (challenge: string, owner: string) => void; /** True once, for its owner and in time. Always forgets it. */ take: (challenge: string, owner: string) => boolean }
export function createChallengeStore(clock: () => number): ChallengeStore;
/** The address the browser is on, only if it is one of ours. Throws PASSKEY_REJECTED. */
export function relyingParty(config: Config, origin: string | undefined): { id: string; origin: string };
// Códigos: PASSKEY_INVALID 400, PASSKEY_NOT_SAVED 400, PASSKEY_REJECTED 401, PASSKEY_UNKNOWN 401, PASSKEY_NOT_FOUND 404, PASSKEY_EXISTS 409
```

Rutas, las dos con sesión:
- `POST /api/passkeys/options` con `{ code }` → comprueba el código y devuelve las opciones de alta.
- `POST /api/passkeys` con `{ label, response }` → 201 y `PasskeyView`. Auditoría `passkey.added` con `label`.

- [ ] Opciones: `rpName: 'Vigía'`; `userID` son los bytes del `id` del usuario (así un alta repetida en el mismo aparato sustituye a la vieja); `attestationType: 'none'`; `excludeCredentials` con las que hay; `residentKey: 'required'` y `userVerification: 'required'`; algoritmos `[-8, -7, -257]`, los mismos al comprobar.
- [ ] El dueño del reto es el `tokenHash` de la sesión que escribió el código. Un alta rechazada responde 400, nunca 401, porque la web cerraría la sesión.
- [ ] `soft-passkey.ts` es una llave simulada para las pruebas, sin navegador. Esta parte ya está probada; el resto son sus dos métodos:

```ts
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest();
const head = (major: number, n: number) =>
  n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n]) : Buffer.from([(major << 5) | 25, n >> 8, n & 255]);
type Cbor = number | string | Uint8Array | Map<Cbor, Cbor>;
function cbor(v: Cbor): Buffer {
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
  return Buffer.concat([head(2, v.length), v]);
}
// Clave P-256. COSE: Map([[1, 2], [3, -7], [-1, 1], [-2, x], [-3, y]])
// authData = sha(rpId) + flags + contador (4 bytes) + en el alta: 16 ceros, longitud del id (2 bytes), id, COSE
// flags: alta 0x45 (sin persona 0x41); entrada 0x05 (sin persona 0x01)
// attestationObject = cbor(Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]))
// firma de la entrada = sign('sha256', authData + sha(clientDataJSON), clave)
export interface SoftTweak { verified?: boolean; origin?: string; rpId?: string; counter?: number; challenge?: string }
export function createSoftPasskey(): {
  register: (options: { challenge: string }, tweak?: SoftTweak) => object;
  login: (options: { challenge: string }, tweak?: SoftTweak) => object;
};
```

- [ ] **Pruebas:** alta correcta → 201, una fila, clave pública guardada y línea de auditoría. Se rechaza y no guarda nada: sin sesión; con código malo; sin comprobación de persona; con otro origen; con otro `rpId`; con el reto de otra sesión; a los 5 minutos y 1 segundo; la misma respuesta dos veces. La misma llave otra vez → 409. Almacén: el reto 201 echa al más viejo. `relyingParty` en producción rechaza `localhost`.

### Task 4.6: Entrar con la llave

**Files:** Create en `apps/api/src/auth/passkeys/`: `login-passkey.ts`, `passkey-login-routes.ts`, `passkey-login.test.ts`, `passkey-login-refused.test.ts`. Modify `apps/api/src/auth/routes.ts`.

Rutas públicas. Las dos `POST`, con el límite de 10 por minuto del login de hoy:
- `GET /api/auth/methods` → `{ passkey: boolean }`.
- `POST /api/auth/passkey/options` → opciones con `userVerification: 'required'` y sin lista de llaves.
- `POST /api/auth/passkey/verify` con `{ response }` → `SessionInfo` por `outcome.succeed`.

- [ ] Orden: validar el cuerpo, buscar la llave (si no está, `PASSKEY_UNKNOWN`), verificar con `requireUserVerification: true` y `expectedChallenge` que llama a `take`, guardar contador y `lastUsedAt`, abrir la sesión. Cualquier fallo pasa por `outcome.fail` y responde 401.
- [ ] **Pruebas buenas:** entra; la sesión es `passkey` y lleva su llave; `lastUsedAt` cambia; auditoría con `method: 'passkey'`; el primer uso de un navegador avisa «aparato nuevo» una vez; con la contraseña bloqueada, la cara entra y el bloqueo sigue.
- [ ] **Pruebas malas (401 y ninguna sesión):** sin comprobación de persona; otro origen; otro `rpId`; firma cambiada; reto inventado, caducado o pedido para un alta; contador hacia atrás; `the same answer twice lets in only once`, también en paralelo; `a removed key answers PASSKEY_UNKNOWN`. El intento 11 en un minuto → 429.
- [ ] **El código sigue mandando:** con sesión de cara y código malo, `POST /api/apps/web/actions` → `ACTION_CODE_INVALID`, `POST /api/noise-rules/approve` → `NOISE_CODE_INVALID` y `POST /api/passkeys/options` → `SECURITY_CODE_INVALID`.

### Task 4.7: Lista, baja y cierre al momento

**Files:** Create `apps/api/src/live/session-recheck.ts`, `apps/api/src/auth/passkeys/passkey-remove.test.ts`. Modify `live/session-watch.ts`, `live/live-route.ts`, `auth/passkeys/passkey-routes.ts`, `server.ts`.

```ts
/** "Look at your session now": every open live socket checks itself at once instead of waiting a minute. */
export interface SessionRecheck { request: () => void; on: (check: () => void) => () => void }
export function createSessionRecheck(): SessionRecheck;
// SessionWatchDeps gana recheck: SessionRecheck
```

- `GET /api/passkeys` → `{ items: PasskeyView[] }`, la más reciente primero; `current` es la llave de esta sesión.
- `DELETE /api/passkeys/:id` → 204, auditoría `passkey.removed`, `recheck.request()` y, si era la actual, borra la galleta.

- [ ] **Pruebas:** quitar una llave deja en 401 sus dos sesiones y no toca la de contraseña ni la de otra llave; quitar la actual responde 204 y la siguiente petición 401; `removing the key closes its live socket at once` (código 4401 sin avanzar el reloj); un identificador ajeno o inventado → 404; sin sesión → 401.

### Task 4.8: Decisión escrita y revisión

- [ ] `docs/adr/0018-passkeys.md` (inglés, forma del 0017): por qué la biblioteca, persona comprobada siempre, 90 días solo con llave, la baja cierra la sesión, quitar sin código, una llave puede vivir en varios aparatos de Apple, y qué pasa al volver atrás (se entra con contraseña; las sesiones largas se cierran a los 30 minutos sin uso).
- [ ] `security-review` sobre los cambios del paso. Se arregla lo que sea verdad, con prueba primero.
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2`, `pnpm exec vitest run packages/db packages/shared --maxWorkers=2` y cierre común. Commit `feat(api): passkey sign-in (block 4 step 4)`.

---

## Paso 5 de 8 — Cara o huella: las pantallas

Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:errors` · Depende de: Pasos 2 y 4 · Arin: nada.

### Task 5.1: La puerta al aparato

**Files:** Create `apps/web/src/passkeys/passkey-client.ts`, `passkey-errors.ts`, `passkey-errors.test.ts`, `apps/web/src/api/passkeys.ts`. Modify `apps/web/package.json`, `apps/web/src/api/api-fetch.ts`, `api-fetch.test.ts`.

```ts
export interface PasskeyClient { supported: () => boolean; create: (options: unknown) => Promise<unknown>; get: (options: unknown) => Promise<unknown> }
export function getPasskeyClient(): PasskeyClient;
/** Only the demo entry and the tests call this. */
export function setPasskeyClient(next: PasskeyClient): void;
export type PasskeyFailure = 'cancelled' | 'exists' | 'unknown-key' | 'rate-limited' | 'generic';
export function toPasskeyFailure(error: unknown): PasskeyFailure;
// api/passkeys.ts: readLoginMethods, readLoginOptions, sendLogin, readCreateOptions(code), addPasskey(label, response), listPasskeys, removePasskey(id)
```

- [ ] `pnpm --filter @vigia/web add -E @simplewebauthn/browser@14.2.0`.
- [ ] `api-fetch.ts`: la lista de nombres admite `PASSKEY` y `SECURITY`; un 401 con `SECURITY_CODE_*` no cierra la sesión; las dos rutas de entrada con llave se tratan como la del login.
- [ ] **Pruebas:** `NotAllowedError` → `cancelled`; `ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED` o `PASSKEY_EXISTS` → `exists`; `PASSKEY_UNKNOWN` → `unknown-key`; `rate_limited` → `rate-limited`; lo demás → `generic`.

### Task 5.2: El botón en la entrada

**Files:** Create `apps/web/src/login/use-login-method.ts`, `face-entry.tsx`, `use-face-entry.ts`, `face-entry.test.tsx`. Modify `login-page.tsx`, `login-form.tsx`, `login-errors.ts`, `login-notices.tsx`, `session/session-context.ts`, `session-provider.tsx`, `styles/faro-form.css`, textos y las pruebas que digan «Tu sesión ha caducado».

```ts
export function useLoginMethod(): { method: 'loading' | 'passkey' | 'password'; canUsePasskey: boolean; show: (method: 'passkey' | 'password') => void };
// SessionValue gana: signInWithPasskey: () => Promise<void>
```

- [ ] Sale la cara si `methods.passkey` y el navegador lo admite. Si no, o si la pregunta falla, la contraseña. Mientras carga: título y hueco de 128 px, sin saltos.
- [ ] Los dos enlaces del boceto cambian de una forma a otra y llevan el foco al primer campo o al botón, con `preventScroll`. Sin llaves, el enlace «Usar Face ID o huella» no existe.
- [ ] Textos (es / en):
  - `login.passkey.with`: con Face ID o huella / with Face ID or fingerprint
  - `login.passkey.usePassword`: Usar contraseña y código / Use password and code · `login.passkey.use`: Usar Face ID o huella / Use Face ID or fingerprint
  - `login.failure.passkey`: No se ha podido comprobar tu cara o huella. Prueba otra vez o entra con contraseña y código. / Your face or fingerprint could not be checked. Try again, or use your password and code. (primera frase, título; segunda, cuerpo)
  - `login.failure.passkeyUnknown`: Este aparato ya no está en la lista. Entra con contraseña y código. Después puedes añadirlo otra vez en Ajustes. / This device is no longer on the list. Use your password and code. You can add it again later in Settings. (igual)
  - `login.expired`: Tu sesión se ha cerrado. Se cierra sola tras un rato sin uso, o si la cierras desde otro aparato. Entra de nuevo para seguir donde estabas. / Your session was closed. It closes by itself after a while without use, or if you close it from another device. Sign in again to carry on. (igual)
- [ ] **Pruebas:** `without devices the password form shows at once`; `with devices the face button shows first`; `if the methods cannot be read, the password form shows`; `a browser without passkeys gets the password form`; `a cancelled face offers password and code`; `a removed device is told so`; un doble toque manda una sola petición; al acertar, va a Inicio.
- [ ] Repetir la comparación de 2 px del Paso 2 con los dos estados completos: la cara (`[data-face]`, `.face .other`, `.say`) y la contraseña con su enlace.

### Task 5.3: Los aparatos en Ajustes

**Files:** Create en `apps/web/src/settings/access/`: `access-section.tsx`, `passkeys-list.tsx`, `use-passkeys.ts`, `confirm-passkey-dialog.tsx`, `remove-passkey-dialog.tsx`, `access-section.test.tsx`. Modify `settings-page.tsx` (después de «Notificaciones»), `settings-test-helpers.tsx`, `styles/settings.css`, textos, `audit/audit-phrase.ts`, `audit-phrase.test.ts`.

- [ ] Alta en dos toques: `CodeDialog` pide el código y trae las opciones; después «Código correcto» con el botón «Usar cara o huella», que llama al aparato. Así el iPhone siempre ve un toque justo antes, y si falla se repite sin gastar otro código. Cerrar a medias no deja nada guardado.
- [ ] El nombre sale de `deviceLabel()` (`pwa/device.ts`). Cada fila: nombre, día de alta, última entrada, «Es el que estás usando» si toca, y «Quitar».
- [ ] Al quitar el actual, la web llama a `expireSession()` y vuelve a la entrada.
- [ ] Textos (es / en), en `settings.access`:
  - Título: Entrada / Sign-in. Explicación: Entra con tu cara o tu huella en vez de escribir la contraseña. La sesión dura 90 días desde el último uso. / Sign in with your face or fingerprint instead of typing the password. The session lasts 90 days from the last use.
  - Añadir este aparato / Add this device · Ningún aparato añadido todavía. / No device added yet.
  - Código correcto. Ahora confirma con tu cara, tu huella o el PIN del aparato. / Code accepted. Now confirm with your face, fingerprint or device PIN. · Usar cara o huella / Use face or fingerprint
  - Última entrada {{ago}} / Last sign-in {{ago}} · Sin entradas todavía / No sign-ins yet · Es el que estás usando / The one you are using
  - ¿Quitar «{{label}}», añadido el {{date}}? Se cerrarán sus sesiones y tendrá que entrar con contraseña y código. / Remove “{{label}}”, added on {{date}}? Its sessions will close and it will need the password and code.
  - Es el que estás usando: tu sesión se cerrará ahora. / It is the one you are using: your session will close now.
  - Este aparato ya está en la lista. / This device is already on the list. · Este navegador no permite entrar con cara o huella. / This browser cannot sign in with face or fingerprint.
  - `actions.errors.SECURITY_CODE_{INVALID,USED,LOCKED}`: los mismos textos que `NOISE_CODE_*`.
- [ ] Auditoría: con `scope: 'security'`, un código malo dice «El código de 6 cifras no era el correcto al cambiar la seguridad» / “The 6-digit code was wrong when changing security”, y uno repetido, «El código ya se había usado al cambiar la seguridad» / “The code had already been used when changing security”.
- [ ] **Pruebas:** lista vacía; añadir manda el código y después el nombre y la respuesta; código malo se ve en el diálogo; cara cancelada se repite **sin pedir otro código**; aparato repetido; navegador sin soporte no enseña el botón; quitar otro recarga la lista; quitar el actual avisa y lleva a la entrada.

### Task 5.4: Demo y navegador

**Files:** Create `apps/web/src/demo/routes/passkeys-routes.ts` con su prueba, `apps/web/src/demo/data/passkeys.ts`, `apps/web/src/demo/demo-passkey-client.ts`, `e2e/login-passkey.spec.ts`, `e2e/support/virtual-key.ts`. Modify `demo-state.ts`, `demo-state-types.ts`, `data/all-outputs.ts`, `routes/index.ts`, `routes/session-routes.ts`, `routes/action-code.ts`, `web-calls.ts`, `main-demo.tsx`, `e2e/demo/support/demo-session.ts`, `e2e/demo/demo-actions.spec.ts`, `e2e/support/fake-settings-api.ts`, `e2e/support/totp.ts`, `e2e/login.spec.ts`, `apps/api/src/e2e-server.ts`.

- [ ] Demo: un «iPhone» inventado en la lista; el botón de la cara entra sin llamar al aparato; añadir y quitar cambian solo esa pestaña.
- [ ] `fakeSettingsApi` responde `GET /api/passkeys`. Sin eso, el servidor real da 401 y las pruebas de Ajustes se caen.
- [ ] `e2e-server.ts`: ruta `GET /api/e2e/clock` → `{ now }` y salto de 30 s tras cada código usado con éxito (`/api/auth/login`, `/api/passkeys/options`, `/api/sessions/close-others`). Las pruebas sacan el código de ese reloj, no de un contador. Ese archivo no va en la imagen (`apps/api/Dockerfile`).
- [ ] `virtual-key.ts`: `WebAuthn.addVirtualAuthenticator` por CDP con `ctap2`, `internal`, llave residente y persona verificada; `setVerified(false)` simula una cara que falla.
- [ ] **e2e** (en serie, y la última deja el servidor sin llaves): `add this device, sign out and come back with the face`; `a face that fails offers password and code`; `removing the device in use signs it out and the login asks for the password`.
- [ ] Cierre común, con `build:demo` y `pnpm e2e:demo`. Commit `feat(web): passkey sign-in and devices (block 4 step 5)`.

---

## Paso 6 de 8 — Cerrar todas las sesiones

Skill: `superpowers:test-driven-development` · Depende de: Paso 5 · Arin: nada.

### Task 6.1: El servidor

**Files:** Create `apps/api/src/auth/close-sessions.ts`, `close-sessions-route.ts`, `close-sessions.test.ts`. Modify `server.ts`, `packages/shared/src/audit.ts`, `packages/db/src/audit/write-audit.ts`, `apps/web/src/audit/audit-phrase.ts`, textos.

```ts
/** Deletes every session of the user but this one. Returns how many were still alive. */
export async function closeOtherSessions(db: Db, userId: string, keepTokenHash: string, nowMs: number): Promise<number>;
// POST /api/sessions/close-others { code } → 200 { closed: number }
// AuditEvent gana 'sessions.closed' (access); AuditDetail y ALLOWED_KEYS ganan 'count'
```

- [ ] Orden: código, borrar, `recheck.request()`, auditoría con `count`. Frase: Cerró las demás sesiones ({{number}}) / Closed the other sessions ({{number}}).
- [ ] **Pruebas:** tres sesiones vivas (dos de contraseña y una de llave) y una caducada: responde `closed: 2`, la propia da 200, las otras 401 y no queda la caducada; la conexión en vivo de otra sesión se cierra al momento y la propia sigue; con código malo no se cierra ninguna; las llaves no se borran; sin sesión → 401.

### Task 6.2: El botón

**Files:** Create `apps/web/src/api/sessions.ts`, `apps/web/src/settings/access/close-sessions.tsx`, `close-sessions.test.tsx`. Modify `access-section.tsx`, textos, `demo/routes/session-routes.ts`, `demo/web-calls.ts`, `e2e/login-passkey.spec.ts`.

- [ ] Textos (es / en): Cerrar todas las sesiones / Close all sessions · Se cerrarán en todos los aparatos menos en este. / They will close on every device but this one. · No había ninguna otra sesión abierta. / No other session was open. · Se ha cerrado 1 sesión. / 1 session closed. · Se han cerrado {{count}} sesiones. / {{count}} sessions closed. · ¿Has perdido un aparato? Quítalo de esta lista. / Lost a device? Remove it from this list.
- [ ] Al acabar: el resultado con `role="status"`, la pregunta y el foco en la lista de aparatos. Sin aparatos, solo el resultado.
- [ ] **Pruebas:** pide código; 0, 1 y 2 sesiones; el foco llega a la lista; código malo en el diálogo. **e2e** con dos contextos de navegador: se cierra desde uno y el otro acaba en la entrada.
- [ ] `docs/seguridad/modelo-amenazas.md`, «Access and sessions»: ya hay llaves de acceso (una página falsa no puede usarlas) y botón de cerrar sesiones; añadir la fila «un teléfono robado y desbloqueado»: la sesión dura 90 días, pero las acciones piden el código, y se corta quitando el aparato.
- [ ] Cierre común. Commit `feat: close every other session (block 4 step 6)`.

---

## Paso 7 de 8 — Ensayo

Skill: `code-review` (nivel medio) y `superpowers:verification-before-completion` · Depende de: Pasos 3 y 6 · Arin: las pruebas en su iPhone.

### Task 7.1: Revisión y suite completa

- [ ] `code-review` (nivel medio) sobre `git diff main...v2/bloque-4-entrada`. Se arregla lo que sea verdad, con prueba primero.
- [ ] `free -h` (4 GB o más) y, sola y sin agentes: `pnpm exec vitest run --coverage --maxWorkers=2` → 0 fallos y `apps/api/src/auth/**` por encima del 80 %. Después `bats infra/install/tests infra/compose/tests`, `bash infra/compose/test-compose.sh`, `shellcheck` como en CI, `pnpm --filter @vigia/web build`, `pnpm e2e`, `pnpm --filter @vigia/web build:demo`, `pnpm e2e:demo` y `pnpm audit --audit-level high`.
- [ ] Commit local con los arreglos.

### Task 7.2: La versión de ensayo, ida y vuelta

- [ ] `srv 'systemctl start vigia-backup.service; systemctl show vigia-backup.service -p Result --value'` → `success`. Apuntar los recuentos de `problems`, `error_events`, `host_metric_minutes` y `audit_log`.
- [ ] `sudo bash infra/install/rehearse.sh <carpeta temporal>/ensayo`, `scp` a una carpeta nueva del servidor, `docker load` y `vigia update --bundle …` como en `docs/DESPLIEGUE.md` → `Vigia is now on v0.0.0-dev.<sha7>`. Si falla, vuelve sola: leer el error, arreglar en la rama y repetir.
- [ ] `vsql "select count(*) from drizzle.__drizzle_migrations"` → `14`.
- [ ] Atrás: `srv 'vigia update v2.0.0-beta.3 && vigia check'` → contenedores sanos, panel y `/api/health` 200, la tabla `passkeys` sigue. Adelante otra vez. Los recuentos son iguales o mayores.
- [ ] Memoria con `docker stats --no-stream`: Vigía por debajo de 500 MB y la API por debajo de 200. Auditoría de contenedores en verde.

### Task 7.3: El iPhone de Arin, de una en una

Cada punto es una frase a Arin; se espera su respuesta y Claude comprueba con `vsql` lo que se pueda.

- [ ] En Safari, abrir el panel: se ve el faro, y al tocar la luz cambia entre claro y oscuro.
- [ ] Entrar con contraseña y código.
- [ ] Ajustes → Entrada → «Añadir este aparato»: código y cara. → `select count(*) from passkeys` da 1.
- [ ] Salir y entrar con la cara. → `select kind from sessions order by last_seen_at desc limit 1` da `passkey`.
- [ ] Borrar el icono viejo del iPhone y añadirlo otra vez desde Safari. Se ve el faro.
- [ ] Abrir la app nueva y entrar con la cara, sin dar nada de alta.
- [ ] Activar los avisos en Ajustes y quitar el móvil viejo de esa lista. → `push_subscriptions` da 1.
- [ ] Cerrar la app del todo, abrirla y seguir dentro.
- [ ] Número rojo: con la app cerrada, Claude lanza `provoke-error.sh`; llega el aviso y sale un 1. Arin abre el problema, lo marca como resuelto y el número desaparece.
- [ ] Con Safari y la app dentro, «Cerrar todas las sesiones» desde la app: Safari sale al momento.
- [ ] Quitar el aparato en uso: avisa, cierra y la entrada pide la contraseña. Después, añadirlo otra vez para dejarlo listo.
- [ ] Si la cara falla en la app instalada pero va en Safari, o al revés: parar, apuntar qué sale y avisar. La contraseña sigue funcionando.
- [ ] Borrar del servidor la carpeta del ensayo. El servidor se queda en la versión de ensayo hasta el Paso 8. Cierre del paso.

---

## Paso 8 de 8 — Cierre

Skill: `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion` · Depende de: Paso 7 · Arin: dar el sí.

### Task 8.1: Un solo commit

- [ ] Escribir antes la sección de `APRENDIZAJE.md` de este paso y guardarla en la rama.
- [ ] `git status --short` enseña solo los dos ajenos. `git fetch origin` y `git merge origin/main` en la rama (si trae cambios, repetir la suite del Paso 7).
- [ ] `git merge-base --is-ancestor main v2/bloque-4-entrada && echo DENTRO` → `DENTRO`.
- [ ] Juntar:

```bash
git switch main
git reset --hard origin/main
git merge --squash v2/bloque-4-entrada
git commit -m "feat: v2 block 4, lighthouse login, passkeys, new icon and close all sessions"
[ "$(git rev-parse main^{tree})" = "$(git rev-parse v2/bloque-4-entrada^{tree})" ] && echo IDENTICO
```

  Esperado: `IDENTICO` y un solo commit en `git log origin/main..main --oneline`.
- [ ] `gitleaks git --redact .` sin fugas; búsqueda de IP, correos y dominio privado en `git diff origin/main..main`, vacía; el mensaje no menciona a Claude; `shellcheck` como en CI.

### Task 8.2: Subir y publicar

- [ ] Preguntar: «¿Subo el Bloque 4 a GitHub y lo publico?». Sin un sí, parar aquí.
- [ ] `git push origin main` y CI en verde (`check`, `gitleaks`, `e2e`, `images`). `check` tiene un tope de 15 minutos: si se corta por tiempo, repetirlo una vez. Si falla de verdad, arreglo en un commit nuevo y avisar de que serán dos.
- [ ] `git tag -a v2.0.0-beta.4 -m v2.0.0-beta.4 && git push origin v2.0.0-beta.4`. `Release` en verde, sale como «prerelease» y la estable sigue siendo `v1.0.0`. La demo pública enseña el faro.

### Task 8.3: El servidor y la limpieza

- [ ] `srv 'vigia update v2.0.0-beta.4 && vigia check'` → `Release: v2.0.0-beta.4`, contenedores sanos; panel y `/api/health` 200; `select count(*) from passkeys` da 1.
- [ ] Vuelta atrás, por si hiciera falta: `sudo vigia update v2.0.0-beta.3` (se entra con contraseña; las llaves quedan guardadas).
- [ ] Con `IDENTICO` comprobado y la subida hecha: `git branch -D v2/bloque-4-entrada`. Borrar por su etiqueta exacta las imágenes de ensayo, aquí y en el servidor.
- [ ] Bitácora (bloque cerrado, versión y vuelta atrás), nota final de «CONTINUAR AQUÍ» al día y el prompt de «V2 · Bloque 5 · Paso 1 de 7» con su apartado «SERVIDOR Y SEGURIDAD».

---

## Qué cubre del diseño

- §7 «En tierra», luz que cambia el modo, botón amarillo y avisos actuales: Paso 2.
- §7 icono nuevo con versión simple y número rojo: Paso 3.
- §7 llave ligada al dominio, con persona comprobada: 4.5 y 4.6.
- §7 alta con código, lista y baja que cierra la sesión: 4.5, 4.7 y 5.3.
- §7 sin aparatos, contraseña directa: 5.2.
- §7 90 días desde el último uso; contraseña como hoy: 4.3.
- §7 el código de 6 cifras, siempre: 4.6 (pruebas con sesión de cara).
- §7 cerrar todas las sesiones y enseñar la lista: Paso 6.
- §10 llaves de acceso y tipo de sesión, con su servidor: 4.2.
- §11 falla la cara o la huella, contraseña y código: 5.2.
- §14 todos los tamaños, dos modos, dos idiomas, teclado e iPhone: 2.3 y 7.3.
- Mapa, prueba desde `v1.0.0` e ida y vuelta: 4.2 y 7.2.
- Mapa, la demo trae sus pantallas nuevas: 5.4 y 6.2.
