# V2 · Bloque 5 — Más claro: plan detallado

## En corto (para Arin)

- Idioma y claro/oscuro siempre en el menú, con cambio suave.
- «Mientras no estabas» en Inicio: dos líneas como mucho con lo que pasó desde tu última visita.
- Info en el menú: qué es cada app y cómo se usa cada pantalla, con pasos y un ejemplo.
- Un «?» arriba, en todas las pantallas, que lleva a su explicación.
- Cuenta como visita nueva volver tras una hora o más. Volver a los 10 minutos, no.
- Son 7 pasos. Te necesito en el 2 (el sí al dibujo), en el 6 (buscar algo en Info sin ayuda) y en el 7 (el sí para publicar).

---

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 7» es **una ventana**. Al terminar: comprobación, commit local por ruta, `BITACORA.md`, `docs/aprendizaje/APRENDIZAJE.md` (3 preguntas), «CONTINUAR AQUÍ» con el prompt siguiente y cierre corto. Nunca dos pasos en la misma ventana.
>
> **Quién ejecuta:** Sonnet, esfuerzo alto, todos los pasos (decisión de Arin; manda sobre los modelos del mapa). El plan ya trae las decisiones: si algo no coincide, o una orden falla dos veces, **parar y avisar**; no improvisar.

**Goal:** que una persona entienda Vigía, y lo que pasó mientras no miraba, sin preguntar a nadie.

**Architecture:** la web avisa a la API cuando la persona abre, vuelve o cambia de pantalla; una sola orden SQL decide si es visita nueva y guarda el hueco, y el resumen se cuenta al momento con datos que ya existen. Info es una página con índice y un tema cada vez, con dirección propia: los temas de apps salen del informe en vivo y los de pantallas, de una lista tipada más los textos. El «?» vive en la barra de arriba y sabe en qué pantalla está por la dirección. El modo claro/oscuro pasa a una pieza común que avisa a quien lo enseña y a las gráficas.

**Tech Stack:** TypeScript, Zod 4, Drizzle (PGlite en pruebas), Fastify, React 19, React Router, i18next, Vitest, Playwright. Sin dependencias nuevas.

**Spec:** [2026-12-16-vigia-v2-design.md](../specs/2026-12-16-vigia-v2-design.md), §4, §8, §10 (última visita), §12 y §14. Mapa: [2026-12-16-vigia-v2-mapa.md](2026-12-16-vigia-v2-mapa.md), «Bloque 5» y «Reglas para todos los pasos».

## Decisiones del Paso 1

1. **Qué cuenta como visita.** Actividad es abrir el panel, volver a él (la pestaña o la app pasa a estar a la vista) o cambiar de pantalla. Si entre una actividad y la siguiente pasa **una hora o más**, empieza una visita nueva. Tener Vigía abierta sin tocarla no es actividad.
2. **Un reloj por persona y servidor**, no por aparato: lo visto en el móvil ya está visto en el ordenador.
3. **El hueco es fijo:** va de la última actividad al comienzo de la visita nueva, y no crece durante la visita. La primera vez no hay hueco y no se enseña nada.
4. **Una sola orden SQL** (`INSERT … ON CONFLICT DO UPDATE`) decide y guarda. Probada en PGlite el 2026-12-19: 10 y 59 minutos no abren visita, 60 sí, repetir la llamada no cambia el hueco y un reloj atrasado no lo retrocede.
5. **Qué se cuenta.** Caídas (`app-down`: apps y webs), cortes de internet, problemas reales nuevos o que han vuelto, y copias. No cuentan las apps de prueba, el ruido callado ni los problemas del arranque.
6. **Lo que hizo la propia persona no es una caída.** No cuenta una caída si la última acción sobre esa app fue «parar», o si hubo una acción en los 2 minutos anteriores. Sin esto, parar una app y salir daría «1 caída» al volver.
7. **«Todo tranquilo»** solo sale si no hubo caídas, cortes ni problemas y ninguna copia falló ni se quedó solo en el servidor. Una noche buena enseña «Todo tranquilo» y «1 copia hecha».
8. **La llamada de visita es una petición normal**: toca la sesión como cualquier otra, y volver al panel es usarlo. Los límites no cambian (contraseña: 30 minutos sin uso y 12 horas). No hay peticiones periódicas.
9. **Idioma y modo van en el pie del menú**, que no se desplaza. Ya existen (`apps/web/src/preferences/`), pero desde el Bloque 4 solo salen en el asistente y en la demo: una vez dentro no se podían cambiar.
10. **Cambio suave.** Modo: 0,9 s, como el faro, registrando los 20 colores de `design/tokens.css` con `@property` y animándolos solo mientras dura el cambio. Probado en el Chromium del proyecto: no se anima al cargar, a mitad está a medio camino y con «reducir movimiento» cambia al instante. Idioma: un texto no se funde color a color, así que el panel reaparece en 200 ms.
11. **Las gráficas se quedaban con los colores viejos:** `time-chart.tsx` lee la paleta solo al crearse. Con el modo en el menú se vería siempre. Se vuelven a pintar al acabar el cambio.
12. **Info enseña un tema cada vez**, no una página larguísima: `/info` (índice), `/info/screen/:id` y `/info/app/:name`. En el ordenador, el índice queda al lado; en el móvil, se entra en un tema y se vuelve al índice. El dibujo del Paso 2 lo confirma.
13. **Un solo «?» en la barra de arriba**, que siempre está a la vista, en vez de uno por cabecera (el mapa decía «cabeceras»). Inicio no tiene título visible y así una pantalla nueva lo tiene sin hacer nada. En Info no sale.
14. **Info solo lista contenedores.** Las webs de fuera no tienen ficha.
15. **Los nombres de los botones en Info salen de las mismas claves que los botones**, para que nunca digan cosas distintas.
16. **Migración única:** `0014_last_visits` (Paso 3). Hoy hay 14 aplicadas, de `0000` a `0013`.
17. **Líneas del mapa confirmadas:** existen `shell/`, `preferences/`, `theme/`, `home/` y `shell/menu-items.ts` (9 entradas, sin Info). Los iconos `info` y `help` ya están en el dibujo común.

**Fuera de este bloque:** las reparaciones en «Mientras no estabas» y el Reparador en Info (Bloque 6, Paso 9). Un buscador dentro de Info va a `docs/IDEAS.md`.

## Global Constraints

- Rama local `v2/bloque-5-mas-claro`. Un commit local por paso, sin subir. Un solo commit en `main` al cerrar (Paso 7).
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con el sí de Arin.
- El repositorio es público: ni IP, ni correos, ni nombres de equipos, ni el dominio privado del panel. Secretos nunca en el chat ni en el repositorio.
- No se tocan ni se añaden `docs/BITACORA-servidor-antigua.md`, `docs/GUIA-APPS.md` ni `especificaciones-tecnicas-servidor.txt`. Se guarda por ruta, nunca con `git add .`.
- Base de datos: solo se **añade**. Vuelta atrás: `sudo vigia update v2.0.0-beta.4`.
- `apps/api/src/security/headers.ts` no cambia: `git diff main -- apps/api/src/security/headers.ts` vacío en todos los pasos. Sin `style=""` ni `<style>` nuevos.
- Todo texto visible en español e inglés (`apps/web/src/i18n/locales/{es,en}.json`). Código, commits y ADR en inglés.
- Textos de Info: frases cortas, sin jerga, para alguien que no es técnico. Se habla de tú.
- Solo tokens de `design/tokens.css`. Zonas táctiles de 44 px. Sin desplazamiento lateral desde 320 px.
- Archivos de 200 líneas como mucho. `free -h` antes de las pruebas (parar por debajo de 4 GB disponibles); pruebas por paquete con `--maxWorkers=2`; un solo agente a la vez.
- Lint: `NODE_OPTIONS=--max-old-space-size=4096 pnpm lint`.
- Arin no toca la terminal. Se le pide una cosa cada vez, en una frase.

## Review Focus

1. **Parar una app a propósito y volver a las dos horas:** no dice «1 caída». → Tarea 3.3 (`an app the user stopped is not an outage`).
2. **Dos pestañas, o el móvil y el ordenador, abiertos a la vez tras una noche fuera:** los dos enseñan el mismo resumen. → Tarea 3.2 (`two openings at once share the same gap`).
3. **Cambiar el modo con una gráfica delante:** la gráfica cambia también. → Tarea 3.4 (`the chart is painted again when the fade ends`).
4. **Una app sin ficha, con descripción en un solo idioma o que ya no existe:** se explica, sin huecos ni página en blanco. → Tarea 4.2.
5. **El servidor no contesta o aún no hay informe:** Info sigue explicando las pantallas, e Inicio se ve igual sin el resumen. → Tareas 4.2 (`screens are listed even without app data`) y 3.5 (`nothing shows when the visit call fails`).

## Preparación de cada ventana

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"
VIGIA_SSH=…    # usuario@dirección: está en la nota final de «CONTINUAR AQUÍ»
VIGIA_SUDO=…   # archivo de la clave sudo: está en la misma nota
srv() { ssh -o BatchMode=yes "$VIGIA_SSH" "sudo -S -p '' bash -c $(printf %q "$1")" < "$VIGIA_SUDO"; }
vsql() { srv "docker exec -e PGOPTIONS='-c log_min_messages=panic -c log_min_error_statement=panic' vigia-db-1 psql -U vigia -d vigia -tAc $(printf %q "$1")"; }
git switch v2/bloque-5-mas-claro && git status --short   # solo los tres ajenos
```

Las funciones no duran entre llamadas: se definen en cada una. El servidor solo hace falta en los Pasos 6 y 7.

## Plantilla del prompt de cada paso

Cada paso trae su nombre y su skill; el resto es igual.

```
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V2 · Bloque 5 · Paso N de 7: <nombre>.

Plan: docs/superpowers/plans/2026-12-19-v2-bloque-5-mas-claro.md. Lee desde «Decisiones del Paso 1» hasta «Cierre común» y el «Paso N de 7» entero. Nada más del plan.
Skill: <la del paso>. Rama v2/bloque-5-mas-claro.
Sigue el paso al pie de la letra. Si algo no coincide con el plan o una orden falla dos veces, para y avísame en una frase.

<apartado «SERVIDOR Y SEGURIDAD» copiado de «CONTINUAR AQUÍ»>

CIERRE
Commit local del paso, entrada en BITACORA.md, sección en APRENDIZAJE.md con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso N+1 (esta misma plantilla) y el mismo prompt en el chat. Háblame en español, muy corto y sin jerga. No hagas el paso siguiente. Cierra con: «abre un chat nuevo en esta carpeta y escribe /estado».
```

**Cómo deshacer un paso de código:** `git reset --hard <commit del paso anterior>` en la rama. **En el servidor:** `sudo vigia update v2.0.0-beta.4`.

**Regla de parada (todos los pasos):** parar y avisar en una frase si una prueba que debía salir verde sigue roja tras dos intentos, si un archivo pasa de 200 líneas sin un corte con sentido, si la migración trae `DROP` o toca otra tabla, si hay que aflojar una cabecera de seguridad, o si el servidor no vuelve en 3 minutos.

**Cierre común:** `pnpm typecheck`, lint, las pruebas de los paquetes tocados y, si cambió la web, `pnpm --filter @vigia/web build && pnpm e2e` y `pnpm --filter @vigia/web build:demo && pnpm e2e:demo`. Todo en verde antes del commit.

---

## Paso 1 de 7 — Plan detallado

Hecho: código, mapa y diseño leídos, líneas confirmadas, dos decisiones probadas y este plan. Sin código de producto.

- [x] Arin dice sí al plan.
- [x] Crear la rama `v2/bloque-5-mas-claro` desde `main` y guardar este plan.
- [x] Idea a `docs/IDEAS.md`, bitácora, `APRENDIZAJE.md` con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso 2 y commit `docs: plan v2 block 5, clearer panel`.

---

## Paso 2 de 7 — Dibujo de Info

Skill: `vectorlab-ux-skills:page-patterns` y `design:ux-copy` · Depende de: Paso 1 · Arin: **aprobar el dibujo.**

### Task 2.1: El boceto

**Files:** Create `design/mockups/info.html`, `design/mockups/info/info-index.js`, `info-topics.js`, `info-texts.js`, `design/mockups/styles/info.css`. Modify `design/mockups/shared/app-shell.js` (entrada «Info» al final del menú, «?» en la barra y los dos selectores en el pie), `design/mockups/styles/{all,sidebar,app-shell}.css`, `design/mockups/viewer/viewer.js` (pantalla nueva), `design/mockups/index.html` (14 pantallas y su fila en la tabla).

- [ ] Se dibuja como `apps.html`: mismos tokens, `?theme=`, `?lang=es|en` y `?state=`. Estados:
  - `default` (índice): título «Info», una frase, y dos grupos: «Pantallas» (las 9 del menú, con su icono y su nombre) y «Apps» (nombre y para qué sirve, en una línea).
  - `app`: ficha de una app que se puede manejar. Nombre, para qué sirve, caja, tipo, «Cómo reiniciarla» en 4 pasos y el botón «Abrir nube».
  - `screen`: la pantalla «Apps»: para qué es, qué ves y qué puedes tocar (nombre del botón y una frase), pasos numerados y un ejemplo.
  - `nodata`: sin informe de apps; las pantallas siguen y en «Apps» sale el texto de `apps.noData`.
- [ ] Desde 1024 px: índice a la izquierda (260 px, fijo al bajar) y tema a la derecha, con 70 caracteres de ancho como mucho. Por debajo: el índice ocupa la página; un tema lleva arriba «Volver al índice».
- [ ] El «?» va a la derecha de la barra de arriba: botón de icono de 44 px con el nombre accesible «Ayuda de esta pantalla».
- [ ] Pie del menú: idioma, modo y, debajo, usuario y «Salir». Los nombres «Idioma» y «Tema» solo para lectores de pantalla.
- [ ] «Mientras no estabas» se dibuja en `home.html`, bajo el semáforo: título y dos líneas. Variantes `?state=away` («2 caídas · 1 corte de red · 3 problemas» y «1 copia hecha») y `?state=calm` («Todo tranquilo» y «1 copia hecha»).

### Task 2.2: Comprobar y aprobar

- [ ] Guion temporal de Playwright fuera del repositorio: 320, 375, 390, 768, 1024, 1280 y 1920 de ancho, claro y oscuro, es y en, los 4 estados de Info y los 2 de Inicio. Ninguno con desplazamiento lateral; textos con contraste 4,5 o más; en 320 px, las dos líneas de Inicio no se parten. Si «corte de red» se parte, se usa «corte» en el dibujo y en el Paso 3.
- [ ] Mirar las capturas de 375 y 1280 en los dos modos y arreglar lo que se vea mal.
- [ ] Enseñar a Arin el dibujo (ruta completa de `design/mockups/index.html` para abrirla en el navegador) y preguntar: «¿Te gusta así la página de Info, o qué cambio?». Sin un sí no se sigue. Los cambios que pida se hacen aquí y se vuelve a preguntar.
- [ ] `design/DESIGN.md`: §16 «Info and help» (medidas, estados y tabla de textos es/en, como §14) y §9, menú: orden con Info al final, selectores en el pie y el «?» en la barra.
- [ ] Commit `docs(design): info page, help button and away summary mockups (block 5 step 2)`.

---

## Paso 3 de 7 — Idioma y modo en el menú, y «Mientras no estabas»

Skill: `superpowers:test-driven-development` · Depende de: Pasos 1 y 2 · Arin: nada.

### Task 3.1: Contrato y tabla

**Files:** Create `packages/shared/src/visit.ts`, `visit.test.ts`, `packages/db/src/schema/visits.ts`, `visits.test.ts`, `packages/db/drizzle/0014_last_visits.sql` (generado, con su `meta/`). Modify `packages/shared/src/index.ts`, `packages/db/src/schema/index.ts`, `packages/db/src/upgrade-from-v1.test.ts`.

**Interfaces (Produces):**

```ts
// packages/shared/src/visit.ts
export const VISIT_GAP_MS = 3_600_000;
const count = z.number().int().nonnegative();
export const VisitRecap = z.object({
  from: z.iso.datetime(), to: z.iso.datetime(),
  downs: count, outages: count, problems: count,
  backupsOk: count, backupsLocal: count, backupsFailed: count,
});
export const VisitReply = z.object({ recap: VisitRecap.nullable() });
// packages/db/src/schema/visits.ts
export const lastVisits = pgTable('last_visits', {
  serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
  awayFrom: timestamp('away_from', { withTimezone: true }),
  awayTo: timestamp('away_to', { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.serverId, t.userId] })]);
```

- [ ] Pruebas primero: `one row per server and user`; `is removed with its user`; `is removed with its server`; el contrato rechaza números negativos. En `upgrade-from-v1`: `last_visits` vacía y `toHaveLength(15)`.
- [ ] `pnpm --filter @vigia/db db:generate --name last_visits` → una tabla nueva y sus dos claves ajenas. Cualquier otra cosa: parar.
- [ ] `pnpm --filter @vigia/shared test --maxWorkers=2` y `pnpm --filter @vigia/db test --maxWorkers=2` en verde.

### Task 3.2: El reloj de la visita

**Files:** Create `apps/api/src/visit/record-visit.ts`, `record-visit.test.ts`.

```ts
export interface VisitGap { from: Date; to: Date }
/** Notes activity now and returns the gap before the current visit, or null if there is none. */
export async function recordVisit(db: Db, who: { serverId: string; userId: string }, nowMs: number): Promise<VisitGap | null>;
```

- [ ] El cuerpo es una sola orden; si `excluded.last_seen_at - last_visits.last_seen_at >= interval '1 hour'`, `away_from` toma el `last_seen_at` viejo y `away_to` el nuevo; si no, se quedan. `last_seen_at = greatest(los dos)`.
- [ ] Pruebas: `the first visit has no gap`; `coming back after 10 minutes is the same visit` (null); `59 minutes is the same visit and 60 is a new one`; `the gap stays while the visit lasts` (nueva a las 12:00, otra llamada a las 12:40, mismo hueco); `two openings at once share the same gap` (`Promise.all` de dos llamadas con la misma hora); `a late clock never moves the visit back`; `each user has their own clock`.

### Task 3.3: Contar lo que pasó

**Files:** Create `apps/api/src/visit/visit-recap.ts`, `visit-recap.test.ts`, `visit-routes.ts`, `visit-routes.test.ts`, `docs/adr/0019-last-visit.md`. Modify `apps/api/src/server.ts` (una línea junto a `registerTimelineRoutes` y su import).

```ts
export async function readRecap(db: Db, serverId: string, gap: VisitGap): Promise<VisitRecap>;
export function registerVisitRoutes(app: FastifyInstance, deps: { db: Db; serverId: string; clock: () => number }): void;
// POST /api/visit, preHandler requireSession, sin cuerpo → 200 VisitReply
```

- [ ] Todo se cuenta con `>= from` y `< to`:
  - `downs`: filas `app-down` de `timeline_events` por su `at`, sin las de apps con `kind = 'test'` en `app_cards` y sin las propias. Propia: de las filas `action` de esa app con `at <= caída + 1 minuto`, la última tiene `data->>'action' = 'stop'`, o su `at` es `>= caída - 2 minutos`.
  - `outages`: filas `internet-outage` por su `at`.
  - `problems`: `problemScopeWhere('real')` y (`first_seen` o `reopened_at` en el hueco), en cualquier estado, cada problema una vez.
  - Copias: `backup_runs` por `finished_at`, según `status` (`ok`, `local_only`, `failed`).
- [ ] Pruebas de `readRecap`: `counts what happened inside the gap only` (una fila de cada tipo antes, dentro, justo en `from` —cuenta— y justo en `to` —no cuenta—); `a test app never counts`; `an app the user stopped is not an outage` (parada a las 10:00, caída a las 10:01 y caída de su web a las 10:20); `a crash after a restart by the user counts` (reinicio 10:00, caída 11:00); `muted, startup and test problems do not count`; `a problem that came back counts once`; `the three backup states are counted apart`; `another server is never counted`.
- [ ] Pruebas de la ruta, con `buildTestApp` y su reloj: 401 sin sesión; 403 sin testigo CSRF; primera llamada `{ recap: null }`; a los 10 minutos, null; a la hora (con entrada nueva, porque la de contraseña ya caducó), el resumen con `from` y `to`.
- [ ] ADR corto: un reloj por persona, una hora, qué es actividad y por qué no hay peticiones periódicas.

### Task 3.4: Idioma y modo en el menú

**Files:** Create `apps/web/src/theme/theme-store.ts`, `theme-store.test.ts`, `use-theme.ts`, `apps/web/src/preferences/menu-preferences.tsx`, `fade-language.ts`, `apps/web/src/styles/theme-fade.css`, `theme-fade.test.ts`, `apps/web/src/shell/sidebar.test.tsx`, `e2e/preferences.spec.ts`. Modify `theme/apply-theme.ts`, `preferences/{theme-switch,language-switch}.tsx`, `preferences/preferences.test.tsx`, `login/faro/use-lamp.ts`, `shell/sidebar.tsx`, `charts/time-chart.tsx`, `time-chart.test.tsx`, `styles/{index,sidebar}.css`, `design/DESIGN.md` (§8).

```ts
// theme-store.ts
export const THEME_FADE_MS = 900;
export function currentTheme(): Theme;                          // data-theme de <html>
export function subscribeTheme(listener: () => void): () => void;
export function notifyTheme(): void;                            // la llama applyTheme
export function fadeToTheme(theme: Theme): void;                // clase theme-fade, chooseTheme, y la quita al acabar
export function paintCount(): number;                           // sube cuando los colores ya son los definitivos
// use-theme.ts (useSyncExternalStore)
export function useTheme(): Theme;
export function useThemePaint(): number;
// fade-language.ts
export function fadeToLanguage(language: Language): void;       // chooseLanguage y clase lang-fade 200 ms
```

- [ ] `paintCount` sube al acabar el fundido; con `fadeToTheme` y movimiento reducido, o con `applyTheme` a secas, sube en el acto. jsdom no tiene `matchMedia`: sin ella se actúa como si hubiera movimiento. Un segundo cambio a mitad del primero reinicia el temporizador.
- [ ] `theme-fade.css`: `@property` para los 20 `--color-*` de `design/tokens.css` (valor inicial, el claro); `.theme-fade` con su transición de `0.9s ease-in-out`; `.lang-fade .app` con una animación de opacidad de 0.4 a 1 en `--duration-base`. Con `prefers-reduced-motion: reduce`, nada se mueve. Solo se anima `opacity` en el idioma: nada de `transform`, que movería el menú fijo.
- [ ] `ThemeSwitch` y `useLamp` leen `useTheme()`, así el menú, la barra de la demo y la luz nunca dicen cosas distintas. `ThemeSwitch` usa `fadeToTheme`; `LanguageSwitch`, `fadeToLanguage`. La luz sigue con `chooseTheme`.
- [ ] `time-chart.tsx`: `useThemePaint()` entra en las dependencias del efecto que crea la gráfica.
- [ ] `MenuPreferences` (los dos selectores con `segmented--fill`) va en `sidebar.tsx`, en el pie, encima de usuario y «Salir». Cambiar no cierra el menú del móvil.
- [ ] Pruebas: `every colour token is registered for the fade` (compara los `--color-*` de `tokens.css` con los `@property`; falla si falta uno); `two switches on the page always agree`; `the fade class goes away after 900 ms`; `a second change restarts the fade`; `with reduced motion it changes at once`; `the chart is painted again when the fade ends`; `the menu offers language and theme`; `changing the theme keeps the menu open`.
- [ ] `e2e/preferences.spec.ts`: en 375 (menú abierto) y 1280, cambiar idioma y modo desde el menú, recargar y que siga; a 844×390 los selectores se ven sin bajar; a los 400 ms del cambio el fondo está a medio camino y a los 1100 es el final; con movimiento reducido, `document.getAnimations()` da 0.

### Task 3.5: «Mientras no estabas» en Inicio

**Files:** Create `apps/web/src/api/visit.ts`, `apps/web/src/visit/visit-context.ts`, `visit-provider.tsx`, `visit-provider.test.tsx`, `apps/web/src/home/away-card.tsx`, `away-card.test.tsx`, `apps/web/src/demo/data/visit.ts`, `apps/web/src/demo/routes/visit-routes.ts`, `visit-routes.test.ts`, `e2e/away.spec.ts`. Modify `shell/app-shell.tsx`, `home/home-page.tsx`, `demo/routes/index.ts`, `demo/web-calls.ts`, `demo/data/{all-outputs.ts,schemas.test.ts}`, `styles/cards.css`, textos.

```ts
export function sendVisit(): Promise<VisitRecap | null>;        // POST /api/visit, validado con VisitReply
export const VisitContext: Context<VisitRecap | null>;          // valor de serie: null
export function VisitProvider(props: { children: ReactNode }): ReactElement;  // envuelve el Outlet en AppShell
export function AwayCard(): ReactElement | null;                // en HomePage, justo debajo del semáforo
```

- [ ] `VisitProvider` llama al montar, al cambiar `pathname` y con `visibilitychange` cuando la página pasa a estar visible. Como mucho una vez por minuto, contando desde la última que salió **bien**. Si falla, no enseña nada y conserva el resumen anterior.
- [ ] `AwayCard`: título y dos líneas, partes unidas con « · » y solo las que no son cero. Línea 1 enlaza a `/timeline` y línea 2 a `/backups`. «Todo tranquilo» sin enlace. Si solo falló una copia, la línea 1 no sale.

| Clave | es | en |
|---|---|---|
| `home.away.title` | Mientras no estabas | While you were away |
| `home.away.calm` | Todo tranquilo | All quiet |
| `home.away.downs_one` / `_other` | {{count}} caída / {{count}} caídas | {{count}} crash / {{count}} crashes |
| `home.away.outages_one` / `_other` | {{count}} corte de red / {{count}} cortes de red | {{count}} outage / {{count}} outages |
| `home.away.problems_one` / `_other` | {{count}} problema / {{count}} problemas | {{count}} problem / {{count}} problems |
| `home.away.backupsOk_one` / `_other` | {{count}} copia hecha / {{count}} copias hechas | {{count}} backup done / {{count}} backups done |
| `home.away.backupsLocal_one` / `_other` | {{count}} copia solo en el servidor / {{count}} copias solo en el servidor | {{count}} backup only on the server / {{count}} backups only on the server |
| `home.away.backupsFailed_one` / `_other` | {{count}} copia fallida / {{count}} copias fallidas | {{count}} failed backup / {{count}} failed backups |

- [ ] Pruebas de la tarjeta: `nothing shows without a gap`; `a calm night says so and counts the backup`; `a failed backup is never a calm night`; `zeros are left out`; `one and many read well in both languages`. Del proveedor: `opening counts`; `coming back to the tab counts, once a minute`; `changing screen counts`; `a failed call is tried again on the next move`; `nothing shows when the visit call fails`.
- [ ] Demo: hueco de 8 horas, `outages` 1, `problems` 1, `backupsOk` 1 y el resto 0. Una prueba comprueba que cuadra con `demoTimeline` (la caída de `sample-app` es de prueba y no cuenta).
- [ ] `e2e/away.spec.ts`, con `POST /api/visit` respondido desde la prueba: a 320 px, con «2 caídas · 1 corte de red · 3 problemas» y «1 copia hecha», cada línea ocupa una sola línea de texto, en los dos idiomas y los dos modos.
- [ ] Cierre común. Commit `feat: language and theme in the menu, while you were away (block 5 step 3)`.

---

## Paso 4 de 7 — Info: la página y las apps

Skill: `superpowers:executing-plans` · Depende de: Pasos 2 y 3 · Arin: nada.

### Task 4.1: Las piezas comunes

**Files:** Create `apps/web/src/apps/about-of.ts`, `about-of.test.ts`. Modify `app-detail/card-facts.tsx`, `shell/menu-items.ts`, `shell/sidebar.tsx`, textos.

```ts
// Sale tal cual de card-facts.tsx, que pasa a importarla
export function aboutOf(card: AppCard, language: string): { text: string; lang: 'es' | 'en' } | null;
// MenuItem gana:
/** The item stays marked on the pages under it (Info topics). */
nested?: boolean;
```

- [ ] Entrada nueva al final: `{ id: 'info', icon: 'info', to: '/info', nested: true }`, con `menu.items.info` «Info» en los dos idiomas. `NavLink` usa `end={!item.nested}`; las demás entradas siguen igual.

### Task 4.2: Índice y tema de app

**Files:** Create `apps/web/src/info/info-layout.tsx`, `info-index.tsx`, `info-home.tsx`, `app-topic.tsx`, `info-not-found.tsx`, `info-paths.ts`, `info-page.test.tsx`, `app-topic.test.tsx`, `apps/web/src/styles/info.css`. Modify `apps/web/src/app.tsx`, `styles/index.css`, textos, `e2e/demo/demo-screens.spec.ts` (`/info` y `/info/app/nube`).

```ts
// info-paths.ts
export const screenPath = (id: string) => `/info/screen/${id}`;
export const appPath = (name: string) => `/info/app/${encodeURIComponent(name)}`;
// app.tsx, dentro de AppShell
<Route path="info" element={<InfoLayout />}>
  <Route index element={<InfoHome />} />
  <Route path="app/:name" element={<AppTopic />} />
  <Route path="*" element={<InfoNotFound />} />
</Route>
```

- [ ] `InfoLayout` llama una sola vez a `useAppsSnapshot()` y pasa las apps por el contexto del `Outlet`. El índice es `<nav aria-label>` con dos listas. Apps por nombre visible (`card.name ?? name`); las de prueba, con la palabra «prueba». La lista «Pantallas» sale de `MENU_ITEMS` sin `info`; en este paso, cada una enlaza a su pantalla (`item.to`) y en el Paso 5 pasa a su tema.
- [ ] Al entrar en un tema, el foco va a su `h1` (`tabIndex={-1}`) y la página sube. En el móvil, «Volver al índice».
- [ ] `AppTopic`: nombre, nombre del contenedor si es distinto, para qué sirve (`aboutOf`, con su `lang`; si falta, «Sin descripción»), caja, tipo y «Cómo reiniciarla»:
  - `manageable`: 1 «Abre la app», 2 «Pulsa {{button}}» (texto de `actions.restart.button`), 3 «Escribe el código de 6 cifras de tu app de códigos», 4 «Espera unos segundos: no se borra nada». Debajo, enlace a `/apps/<nombre>`.
  - Si no: `actions.notManageable`, sin pasos.
- [ ] Textos nuevos en `info.*` como los aprobó Arin en el Paso 2 (tabla de `DESIGN.md` §16).
- [ ] Pruebas: `a new app with a card shows up with no code change` (una app inventada en la respuesta de `/api/apps` sale en el índice y tiene su página); `an app without a card says so and uses its container name`; `the other language is better than none`; `an app that cannot be managed shows no steps`; `an app that is gone offers the way back`; `screens are listed even without app data` (error 500 y `NO_DATA`); `a strange name keeps its address` (`a/b c`); `the topic heading takes the focus`.
- [ ] Cierre común. Commit `feat(web): info page with one topic per app (block 5 step 4)`.

---

## Paso 5 de 7 — Info: las pantallas y el «?»

Skill: `design:ux-copy` y, al final, `vectorlab-ux-skills:ux-audit` · Depende de: Paso 4 · Arin: nada.

### Task 5.1: La lista de temas

**Files:** Create `apps/web/src/info/screen-topics.ts`, `screen-topics.test.ts`, `screen-topic.tsx`, `screen-topic.test.tsx`. Modify `info/info-index.tsx`, `apps/web/src/app.tsx` (`<Route path="screen/:id" element={<ScreenTopic />} />`), textos.

```ts
export interface TopicPart { id: string; /** An i18n key the screen itself uses. */ label: string }
export interface ScreenTopicDef { id: string; parts: readonly TopicPart[]; steps: number }
export const SCREEN_TOPICS: readonly ScreenTopicDef[];
```

Textos por tema: `info.screens.<id>.what`, `.parts.<parte>`, `.steps.1…n` y `.example`.

- [ ] La prueba, primero: `every menu screen has its topic in both languages`. Recorre `MENU_ITEMS` sin `info` y exige, en `es.json` y en `en.json`: un tema con 2 partes o más y 2 pasos o más; que cada `label` exista; y que `what`, cada parte, cada paso y `example` tengan texto. Otra: `no topic is left without a screen`.
- [ ] Partes y pasos de cada tema. El ejemplo de cada uno usa nombres inventados («nube», «blog»):

| Tema | Partes (`label`) | Los pasos enseñan a |
|---|---|---|
| `home` | `home.away.title`, `home.kpi.now`, `home.memoryChart.title` | saber en un vistazo si todo va bien: mirar el color y la palabra, leer la frase, entrar donde diga |
| `server` | `server.range.label`, `server.charts.memory.title` | comparar hoy con la semana pasada |
| `apps` | `apps.search.label`, `apps.addWeb`, `actions.restart.button`, `actions.stop.button`, `actions.start.button`, `appDetail.logs.title` | reiniciar una app: entrar en ella, Reiniciar, código de 6 cifras, esperar |
| `problems` | `problems.scope.label`, `problemDetail.explanation.title`, `problemDetail.resolve`, `problemDetail.ignore`, `problemDetail.note.write` | entender un problema y cerrarlo |
| `timeline` | `timeline.filters.kind`, `timeline.filters.date`, `timeline.filters.clearAll` | averiguar si falló una app o internet |
| `alerts` | `alerts.sections.apps.title`, `alerts.save` | apagar un aviso y cambiar su límite |
| `backups` | `backups.tabs.summary`, `backups.tabs.history`, `backups.restore.title` | comprobar que la copia de anoche salió |
| `audit` | `audit.filters.kind`, `audit.filters.date` | ver quién entró ayer |
| `settings` | `settings.notifications.title`, `settings.access.title`, `settings.access.close`, `settings.connections.title`, `settings.maintenance.title`, `settings.noise.heading` | poner mantenimiento antes de tocar algo |

- [ ] Antes de escribir cada texto, abrir la pantalla en el código y comprobar que lo que se dice es verdad (qué pide código, qué se guarda al momento, qué se borra). `what`: una o dos frases. Cada parte y cada paso: una frase.
- [ ] `ScreenTopic`: título con el nombre del menú, «Qué ves y qué puedes tocar», «Paso a paso», «Ejemplo» y un enlace «Abrir {{screen}}». Un `id` desconocido enseña `InfoNotFound`. El índice ya enlaza a los temas.

### Task 5.2: El «?»

**Files:** Create `apps/web/src/info/help-link.tsx`, `help-link.test.tsx`, `e2e/info.spec.ts`. Modify `shell/app-shell.tsx`, `styles/app-shell.css`, textos.

```ts
/** Menu screen of an address: '/apps/nube' → 'apps', '/' → 'home', '/info/…' → null. */
export function screenIdOf(pathname: string): string | null;
export function HelpLink(): ReactElement | null;   // en la barra de arriba, a la derecha
```

- [ ] Es un enlace a `screenPath(id)` con el icono `help`, 44 px y nombre «Ayuda: {{screen}}» / “Help: {{screen}}”. `screenIdOf` compara por tramos: `/appsx` no es Apps.
- [ ] Pruebas: una por cada entrada de `MENU_ITEMS`, más `/apps/nube`, `/problems/1`, `/info` y una dirección desconocida.
- [ ] `e2e/info.spec.ts`: en 375 y 1280, desde las 9 pantallas el «?» lleva a su tema y «Atrás» vuelve; en 320, 375, 768, 1024, 1280 y 1920, claro y oscuro, es y en, el índice, un tema de pantalla y uno de app no tienen desplazamiento lateral; se recorre con teclado; ningún mensaje de consola con «Content Security Policy».
- [ ] Añadir `/info/screen/apps` a `demo-screens.spec.ts`.
- [ ] `vectorlab-ux-skills:ux-audit` sobre `info/`, `home/away-card.tsx` y el pie del menú. Se arregla lo que no contradiga el dibujo; lo demás, a `docs/IDEAS.md`.
- [ ] Cierre común. Commit `feat(web): every screen explained in info, with a help button (block 5 step 5)`.

---

## Paso 6 de 7 — Ensayo

Skill: `code-review` (nivel medio) y `superpowers:verification-before-completion` · Depende de: Pasos 3 y 5 · Arin: buscar en Info, sin ayuda.

### Task 6.1: Revisión y suite completa

- [ ] `code-review` (nivel medio) sobre `git diff main...v2/bloque-5-mas-claro`. Se arregla lo que sea verdad, con prueba primero.
- [ ] `free -h` (4 GB o más) y, sola y sin agentes: `pnpm exec vitest run --coverage --maxWorkers=2` → 0 fallos. Después `bats infra/install/tests infra/compose/tests`, `bash infra/compose/test-compose.sh`, `shellcheck` como en CI, `pnpm --filter @vigia/web build`, `pnpm e2e`, `pnpm --filter @vigia/web build:demo`, `pnpm e2e:demo` y `pnpm audit --audit-level high`.
- [ ] Commit local con los arreglos.

### Task 6.2: La versión de ensayo, ida y vuelta

- [ ] `srv 'systemctl start vigia-backup.service; systemctl show vigia-backup.service -p Result --value'` → `success`. Apuntar los recuentos de `problems`, `error_events`, `host_metric_minutes`, `audit_log`, `passkeys` y `push_subscriptions`.
- [ ] `sudo bash infra/install/rehearse.sh <carpeta temporal>/ensayo`, `scp` a una carpeta nueva del servidor, `docker load` y `vigia update --bundle …` como en `docs/DESPLIEGUE.md`. Si falla, vuelve sola: leer el error, arreglar en la rama y repetir.
- [ ] `vsql "select count(*) from drizzle.__drizzle_migrations"` → `15`.
- [ ] Atrás: `srv 'vigia update v2.0.0-beta.4 && vigia check'` → contenedores sanos, `/api/health` 200 y la tabla `last_visits` sigue. Adelante otra vez. Los recuentos son iguales o mayores.
- [ ] Memoria con `docker stats --no-stream`: Vigía por debajo de 500 MB y la API por debajo de 200. Auditoría de contenedores en verde.

### Task 6.3: Arin, de una en una

Cada punto es una frase a Arin; se espera su respuesta antes del siguiente.

- [ ] «Abre Vigía en el iPhone y cambia el modo y el idioma desde el menú.» Cambia suave y sigue así al cerrar y abrir.
- [ ] «Busca en Vigía para qué sirve una de tus apps. No te digo dónde.» Si pregunta o se pierde, se apunta en qué punto y se arregla en la rama.
- [ ] «Ahora busca cómo se reinicia, sin reiniciarla.» Igual.
- [ ] El resumen: para no esperar una hora, Claude pide permiso en una frase y atrasa dos horas `last_seen_at` en `last_visits` con `vsql`. Arin abre Inicio y dice qué lee; se compara con la línea de tiempo de ese hueco.
- [ ] Borrar del servidor la carpeta del ensayo. El servidor se queda en la versión de ensayo hasta el Paso 7. Cierre del paso.

---

## Paso 7 de 7 — Cierre

Skill: `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion` · Depende de: Paso 6 · Arin: dar el sí.

### Task 7.1: Un solo commit

- [ ] Escribir antes la sección de `APRENDIZAJE.md` de este paso y guardarla en la rama.
- [ ] `git status --short` enseña solo los tres ajenos. `git fetch origin` y `git merge origin/main` en la rama (si trae cambios, repetir la suite del Paso 6).
- [ ] `git merge-base --is-ancestor main v2/bloque-5-mas-claro && echo DENTRO` → `DENTRO`.
- [ ] Juntar:

```bash
git switch main
git reset --hard origin/main
git merge --squash v2/bloque-5-mas-claro
git commit -m "feat: v2 block 5, info page, help button, menu preferences and while you were away"
[ "$(git rev-parse main^{tree})" = "$(git rev-parse v2/bloque-5-mas-claro^{tree})" ] && echo IDENTICO
```

  Esperado: `IDENTICO` y un solo commit en `git log origin/main..main --oneline`.
- [ ] `gitleaks git --redact .` sin fugas; búsqueda de IP, correos y dominio privado en `git diff origin/main..main`, vacía; el mensaje no menciona a Claude; `shellcheck` como en CI.

### Task 7.2: Subir y publicar

- [ ] Preguntar: «¿Subo el Bloque 5 a GitHub y lo publico?». Sin un sí, parar aquí.
- [ ] `git push origin main` y CI en verde (`check`, `gitleaks`, `e2e`, `images`). `check` tiene un tope de 15 minutos: si se corta por tiempo, repetirlo una vez. Si falla de verdad, arreglo en un commit nuevo y avisar de que serán dos.
- [ ] `git tag -a v2.0.0-beta.5 -m v2.0.0-beta.5 && git push origin v2.0.0-beta.5`. `Release` en verde, sale como «prerelease» y la estable sigue siendo `v1.0.0`. La demo pública enseña Info.

### Task 7.3: El servidor y la limpieza

- [ ] `srv 'vigia update v2.0.0-beta.5 && vigia check'` → `Release: v2.0.0-beta.5`, contenedores sanos; panel y `/api/health` 200; `select count(*) from last_visits` da 1.
- [ ] Vuelta atrás, por si hiciera falta: `sudo vigia update v2.0.0-beta.4`. No se pierde nada.
- [ ] Con `IDENTICO` comprobado y la subida hecha: `git branch -D v2/bloque-5-mas-claro`. Borrar por su etiqueta exacta las imágenes de ensayo, aquí y en el servidor.
- [ ] Bitácora (bloque cerrado, versión y vuelta atrás), nota final de «CONTINUAR AQUÍ» al día y el prompt de «V2 · Bloque 6 · Paso 1» con su apartado «SERVIDOR Y SEGURIDAD».

---

## Qué cubre del diseño

- §8 idioma y claro/oscuro siempre en el menú, con cambio suave: 3.4.
- §8 Info con índice, apps desde su ficha, pantallas con botones, pasos y ejemplo: Pasos 2, 4 y 5.
- §8 «?» en cada pantalla: 5.2.
- §8 «Mientras no estabas», dos líneas, una hora, «Todo tranquilo», sin IA: 3.2, 3.3 y 3.5. Las reparaciones, en el Bloque 6.
- §8 la demo trae lo nuevo con datos inventados: 3.5, 4.2 y 5.2.
- §10 última visita, con su servidor: 3.1.
- §12 una app nueva solo necesita su ficha: 4.2.
- §14 todos los tamaños, dos modos, dos idiomas y teclado: 2.2, 3.4, 3.5 y 5.2.
- Mapa, prueba desde `v1.0.0` e ida y vuelta: 3.1 y 6.2.
- Mapa, una prueba falla si una pantalla no tiene explicación: 5.1.
