# V2 · Bloque 2 — Fichas y gasto: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (recommended) or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 7» es **una ventana**. Al terminar: comprobación, commit local por ruta, `BITACORA.md`, `docs/aprendizaje/APRENDIZAJE.md` (3 preguntas), «CONTINUAR AQUÍ» con el prompt siguiente y cierre corto. Nunca dos pasos en la misma ventana.
>
> **Quién ejecuta:** Sonnet, esfuerzo alto, todos los pasos (decisión de Arin del 2026-12-16; manda sobre los modelos del mapa). El plan ya trae las decisiones: si algo no coincide con lo que dice, o una orden falla dos veces, **parar y avisar**; no improvisar.

**Goal:** cada app dice qué es, para qué sirve y cuánto gasta, y la pantalla Apps se ve por cajas.

**Architecture:** la ficha viaja en etiquetas de Docker (`vigia.*`). El portero las lee y valida con una función de `@vigia/shared`, y las manda dentro de cada `AppInfo` (`card`). La API guarda la ficha en la tabla nueva `app_cards` solo cuando cambia. El portero mide memoria y procesador de las apps en marcha una vez por minuto y guarda en su memoria la última lectura de cada una; cada informe de 15 s lleva esa última lectura. El procesador sale de dos lecturas seguidas (un minuto entre ellas), como parte del servidor entero (0–100). La web agrupa las apps en cajas por `card.group`.

**Tech Stack:** TypeScript, Zod 4, Drizzle (PGlite en pruebas), Fastify, React 19, Vitest, Playwright, Bash (`test-compose.sh`), Docker Compose.

**Spec:** [2026-12-16-vigia-v2-design.md](../specs/2026-12-16-vigia-v2-design.md), §4 (fichas, cajas, gasto por app), §10 (datos nuevos), §15. Mapa: [2026-12-16-vigia-v2-mapa.md](2026-12-16-vigia-v2-mapa.md), «Bloque 2» y «Reglas para todos los pasos».

## Decisiones del Paso 1 (lo que el mapa dejaba abierto)

1. **Dónde se guarda el último gasto conocido: en la memoria del portero.** Un registro por contenedor con su última lectura (memoria, procesador, hora y `startedAt`). Cada informe de 15 s la lleva en `cpuPct` y `memBytes`. No va a la base ni a la API: el histórico ya va a `app_metric_minutes`. Si el portero se reinicia, el gasto sale «sin datos» hasta 2 minutos (memoria al primer minuto, procesador al segundo). Una lectura de más de 3 minutos cuenta como «sin datos». Un contenedor parado no gasta: `null`.
2. **Qué cuenta como «el panel» en `panel-heavy`: las apps con `card.kind === 'panel'`.** Las cinco piezas protegidas son siempre `panel`, digan lo que digan sus etiquetas (el portero lo fuerza con `isPanelPiece`). Las piezas de un solo uso de Vigía (`migrate`, `backup`, `restore-db`) llevan `vigia.kind: panel` en el compose y también cuentan. La app de prueba (`test`) ya no cuenta: resuelve la nota de `docs/IDEAS.md` del Bloque 1. `kind` no da permisos: la protección sigue siendo la lista de `PANEL_SERVICES`.
3. **Procesador por app = parte del servidor entero (0–100)**, no «de un núcleo» como `docker stats`. Así las apps suman como mucho lo que gasta el servidor, igual que el procesador del servidor en Vigía.
4. **La ficha va en `AppInfo.card`**, con valor de serie si falta (informe de un portero viejo). La tabla `app_cards` se escribe solo cuando cambia algo (y una vez tras arrancar la API).
5. **Webs de Render:** van en su propia caja, «Webs fuera del servidor», sin gasto.
6. **Nombres de las líneas del mapa confirmados el 2026-12-17:** `app-info.ts` (sin ficha), `main.ts:48` (`sampleApps`), `app-metrics.ts:37` (lectura de Docker con `one-shot`: media desde el arranque), `minute-aggregator.ts:126` (salta la app si falta un dato), `vigia-alerts.ts:47` (`startsWith('vigia-')`). Las migraciones de `v1.0.0` son `0000` a `0008` y no han cambiado.

## Global Constraints

- Rama local `v2/bloque-2-fichas`. Un commit local por paso, sin subir. Un solo commit en `main` al cerrar (Paso 7).
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con el sí de Arin.
- El repositorio es público: ni IP, ni correos, ni nombres de equipos, ni el dominio privado del panel. Secretos nunca en el chat ni en el repositorio.
- No se tocan `docs/BITACORA-servidor-antigua.md` ni `docs/GUIA-APPS.md`.
- Base de datos: solo se **añade** (tabla `app_cards`). Nada se borra ni se renombra. Vuelta atrás: `sudo vigia update v2.0.0-beta.1`.
- Sin contenedores nuevos. Vigía entera por debajo de 500 MB; el portero por debajo de 60 MB.
- Etiquetas de la ficha, exactamente: `vigia.name`, `vigia.about.es`, `vigia.about.en`, `vigia.kind` (`real`, `test` o `panel`), `vigia.group`, `vigia.repo` (`dueño/nombre`), y la que ya existe `vigia.manageable`.
- Si falta o no vale: nombre → el del contenedor; para qué sirve → «Sin descripción»; `kind` → `real`; caja → «Sin clasificar»; repositorio → ninguno.
- Todo texto visible en español e inglés (`apps/web/src/i18n/locales/`). Código, commits y ADR en inglés.
- Archivos de 200 líneas como mucho (bocetos incluidos). `free -h` antes de las pruebas (parar por debajo de 4 GB disponibles); pruebas por paquete con `--maxWorkers=2`; un solo agente a la vez.
- Lint: `NODE_OPTIONS=--max-old-space-size=4096 pnpm lint` (a secas se queda sin memoria).
- Arin no toca la terminal. Se le pide una cosa cada vez, en una frase.

## Review Focus

1. **Una etiqueta trae texto raro** (muy largo, saltos de línea, `<script>`, solo espacios): cuenta como ausente y el informe entero sigue entrando. → Paso 3, tareas 3.1 y 3.4.
2. **Un contenedor ajeno dice `vigia.kind: panel`, o una pieza del panel dice `test`:** la pieza sigue siendo `panel` y sin botones; el ajeno solo suma en la memoria del panel: la ficha no le da ni le quita protección. → Paso 3, tarea 3.2; Paso 4, tarea 4.4.
3. **Un contenedor se reinicia entre dos lecturas** (el contador vuelve a cero): sin cifra falsa de procesador; la memoria sí. → Paso 4, tarea 4.1.
4. **Docker no contesta por un contenedor** (se borra a mitad, error 500): los demás se miden y el informe sale igual. → Paso 4, tarea 4.2.
5. **Volver a `v2.0.0-beta.1` con la tabla nueva puesta, y regresar:** arranca, no pierde datos y la vuelta aplica bien. → Paso 3, tarea 3.3 (prueba desde `v1.0.0`); Paso 6, tarea 6.3 (ida y vuelta real).

Además: un informe de un portero viejo, sin `card`, entra con la ficha de serie (Paso 3, tarea 3.1).

## Preparación de cada ventana

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"
VIGIA_SSH=…    # usuario@dirección: está en la nota final de «CONTINUAR AQUÍ»
VIGIA_SUDO=…   # archivo de la clave sudo: está en la misma nota
srv() { ssh -o BatchMode=yes "$VIGIA_SSH" "sudo -S -p '' bash -c $(printf %q "$1")" < "$VIGIA_SUDO"; }
vsql() { srv "docker exec vigia-db-1 psql -U vigia -d vigia -tAc $(printf %q "$1")"; }
git switch v2/bloque-2-fichas && git status --short   # solo los dos ajenos
```

Las funciones no duran entre llamadas: se definen en cada una. Antes de cada `vsql`, mirar las columnas en `packages/db/src/schema/`.

## Plantilla del prompt de cada paso

```
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V2 · Bloque 2 · Paso N de 7: <nombre>.

Plan: docs/superpowers/plans/2026-12-17-v2-bloque-2-fichas.md. Lee «Decisiones del Paso 1», «Global Constraints», «Review Focus», «Preparación de cada ventana» y el «Paso N de 7» entero. Nada más del plan.
Skill: <la del paso>. Rama v2/bloque-2-fichas.
Sigue el paso al pie de la letra. Si algo no coincide con el plan o una orden falla dos veces, para y avísame en una frase.

<apartado «SERVIDOR Y SEGURIDAD» copiado de «CONTINUAR AQUÍ»>

CIERRE
Commit local del paso, entrada en BITACORA.md, sección en APRENDIZAJE.md con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso N+1 (esta misma plantilla) y el mismo prompt en el chat. Háblame en español, muy corto y sin jerga. No hagas el paso siguiente. Cierra con: «abre un chat nuevo en esta carpeta y escribe /estado».
```

**Cómo deshacer un paso de código:** `git reset --hard <commit del paso anterior>` en la rama (el servidor no se toca hasta el Paso 6).

---

## Paso 1 de 7 — Plan detallado

Hecho en esta ventana: rama creada, líneas confirmadas, decisiones arriba, este plan. Arin dice sí al plan.

---

## Paso 2 de 7 — Dibujo de las cajas

Skill: `vectorlab-ux-skills:page-patterns` y `frontend-design:frontend-design` · Depende de: Paso 1.

**Files:** Modify `design/mockups/apps.html` (pasa de tabla a cajas), `design/mockups/styles/all.css` (importa la hoja nueva), `design/DESIGN.md` (sección nueva). Create `design/mockups/apps/app-boxes.js`, `design/mockups/styles/boxes.css`. Delete `design/mockups/apps/app-rows.js` si ningún otro boceto lo carga (`grep -rn app-rows design/`).

### Task 2.1: Qué enseña el boceto

- [ ] Leer `design/DESIGN.md` §2 a §13 y el boceto actual `design/mockups/apps.html`. Patrón de página: **lista** (`page-patterns`), con las filas agrupadas en tarjetas.
- [ ] Cajas del estado por defecto, con datos inventados:
  - **Vigía** (icono de escudo): `Vigía API`, `Vigía worker`, `Vigía gatekeeper`, `Vigía DB`, `Caddy` en marcha; `Vigía migrate` parada (normal); `Sample app` con la palabra «prueba».
  - **Casa**: `Nube` reiniciándose (la caja enseña el peor estado: aviso), `Blog` en marcha, recién arrancada y con el gasto «midiendo…».
  - **Sin clasificar** (icono de interrogación): `copias`, sin ficha: se ve el nombre del contenedor.
  - **Webs fuera del servidor** (icono de globo): `tienda-demo`, dormida. Sin gasto.
- [ ] Cabecera de cada caja: icono, título, estado (el peor de sus apps, con la marca del semáforo de §3; una app parada no cuenta si hay otras con estado, así `Vigía migrate` no pinta de gris la caja), número de apps y gasto total («212 MB · 3 % CPU»). Si ninguna app tiene dato: «Sin datos de gasto».
- [ ] Fila de app: nombre para personas, debajo el nombre del contenedor en letra mono pequeña (solo si es distinto), la palabra «prueba» si es de prueba, estado y memoria. Toda la fila enlaza a su página.
- [ ] Orden: primero las cajas con peor estado; a igual estado, por título; «Sin clasificar» y «Webs fuera del servidor» al final, en ese orden. Dentro, primero las apps con problemas y después por nombre.
- [ ] Anchos (cambiado por Arin al ver el dibujo): todas las cajas a lo ancho, una debajo de otra; las apps dentro de cada caja en una columna por debajo de 768 px, dos desde 768 y tres desde 1280. Sin desbordes de 320 a 1920.
- [ ] Estados (`?state=` como los demás bocetos): `default`, `nodata` («Aún no hay datos de las apps»), `error` (el de hoy, con «Reintentar») y `empty` (búsqueda sin resultados, con «Borrar búsqueda»). El buscador se queda y busca por nombre, contenedor, imagen y caja.
- [ ] Idioma: `?lang=en` cambia todos los textos (diccionario `es`/`en` en `app-boxes.js`), como los textos de la tabla de 2.2.

### Task 2.2: Textos (los copia el Paso 5)

| Clave | es | en |
|---|---|---|
| `apps.box.unclassified` | Sin clasificar | Unclassified |
| `apps.box.webs` | Webs fuera del servidor | Websites outside the server |
| `apps.box.count` | {{count}} apps | {{count}} apps |
| `apps.box.spend` | {{memory}} · {{cpu}} % CPU | {{memory}} · {{cpu}} % CPU |
| `apps.box.noSpend` | Sin datos de gasto | No usage data yet |
| `apps.box.measuring` | midiendo… | measuring… |
| `apps.kind.test` | prueba | test |
| `appDetail.card.title` | Ficha | App card |
| `appDetail.card.about` | Para qué sirve | What it is for |
| `appDetail.card.noAbout` | Sin descripción | No description |
| `appDetail.card.group` | Caja | Box |
| `appDetail.card.kind` | Tipo | Type |
| `appDetail.card.kinds.real` / `test` / `panel` | Real / Prueba / Pieza de Vigía | Real / Test / Part of Vigía |
| `appDetail.card.repo` | Código | Code |

Si al dibujar un texto no cabe, se cambia aquí y en el boceto, y se dice a Arin.

### Task 2.3: Comprobar y enseñar

- [ ] Con Playwright (MCP), en `file://…/design/mockups/apps.html`: anchos 320, 375, 768, 1280 y 1920; `?theme=light|dark`; `?lang=es|en`. En cada una: `document.documentElement.scrollWidth <= innerWidth` → `true`. Capturas de 375 y 1280 en claro y oscuro.
- [ ] `design/DESIGN.md`: sección nueva «## 14. Apps by boxes (v2)» con: anatomía de caja y fila, columnas por ancho, regla de iconos (escudo si la caja tiene alguna app `panel`; interrogación para «Sin clasificar»; globo para las webs; caja para las demás), orden, estados y la tabla de 2.2. Es el contrato del Paso 5.
- [ ] Archivos del boceto de 200 líneas como mucho.
- [ ] `xdg-open design/mockups/apps.html` y pasarle a Arin las capturas de 375 px. **Arin: aprobar el dibujo.** Sin su sí, se corrige y se vuelve a enseñar; no se pasa al Paso 3 sin él.
- [ ] Al aprobar: `## 14` con «approved 2026-…» y `git commit -m "design: apps screen by boxes, mockup approved (block 2 step 2)"`.

---

## Paso 3 de 7 — Fichas

Skill: `superpowers:test-driven-development` · Depende de: Paso 1 (no necesita el dibujo).

### Task 3.1: La ficha en shared

**Files:** Create `packages/shared/src/app-card.ts`, `app-card.test.ts`. Modify `packages/shared/src/metrics.ts`, `metrics.test.ts`, `index.ts`.

**Interfaces (Produces):**

```ts
export const APP_KINDS = ['real', 'test', 'panel'] as const;
export const AppKind = z.enum(APP_KINDS);
export type AppKind = z.infer<typeof AppKind>;
export const APP_CARD_LABELS = {
  name: 'vigia.name', aboutEs: 'vigia.about.es', aboutEn: 'vigia.about.en',
  kind: 'vigia.kind', group: 'vigia.group', repo: 'vigia.repo',
} as const;
export const CARD_LIMITS = { name: 60, about: 200, group: 40 } as const;
/** owner/name on GitHub. */
export const REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;
export const AppCard = z.object({
  name: cardText(CARD_LIMITS.name).nullable(),
  aboutEs: cardText(CARD_LIMITS.about).nullable(),
  aboutEn: cardText(CARD_LIMITS.about).nullable(),
  kind: AppKind,
  group: cardText(CARD_LIMITS.group).nullable(),
  repo: z.string().regex(REPO_PATTERN).nullable(),
});
export type AppCard = z.infer<typeof AppCard>;
export const DEFAULT_APP_CARD: AppCard; // todo null y kind 'real'
/** Reads the card from a container's labels. A missing, empty or invalid value counts as absent. */
export function appCardFromLabels(labels: Readonly<Record<string, string>> | null | undefined): AppCard;
```

`cardText(max)` (privada): `z.string().min(1).max(max).regex(/^[^\p{Cc}]*$/u)`. `appCardFromLabels` recorta espacios de cada valor antes de validar; `kind` tiene que ser exactamente uno de `APP_KINDS` tras recortar. En `metrics.ts`, `AppInfo` gana `card: AppCard.default(() => ({ ...DEFAULT_APP_CARD }))`.

- [ ] **Pruebas** (`app-card.test.ts`):
  - `a full card is read`: las seis etiquetas válidas → los seis valores.
  - `no labels give the default card`: `null`, `undefined` y `{}` → `DEFAULT_APP_CARD`.
  - `invalid values count as absent`: nombre de 61 caracteres, `about` con `\n`, grupo `'   '`, `kind: 'Panel'`, `kind: 'prod'`, repo `'a/b/c'`, repo `'https://github.com/a/b'` → cada uno `null` (o `'real'` para `kind`) y los demás campos intactos.
  - `values are trimmed`: `vigia.group: '  Casa '` → `'Casa'`.
  - `html is kept as plain text`: `vigia.name: '<b>x</b>'` → `'<b>x</b>'` (la web lo escapa).
  - `exactly at the limit is valid`: nombre de 60, about de 200, grupo de 40.
- [ ] **Pruebas** (`metrics.test.ts`): `an app without card gets the default card` (un `AppsSnapshot` sin `card` se acepta y trae `DEFAULT_APP_CARD`); `an app with a bad card is refused` (`kind: 'x'` → `safeParse` falla).
- [ ] `pnpm exec vitest run packages/shared --maxWorkers=2` → rojo; escribir el código → verde.
- [ ] **Tipos:** `AppInfo` exige ya `card`. Añadir `card: DEFAULT_APP_CARD` (o la ficha que pida la prueba) donde se construye un `AppInfo` a mano: `packages/shared/src/traffic-light/test-fixtures.ts`, `apps/api/src/alerts/producers/app-alerts.test.ts` y `vigia-alerts.test.ts` (en sus funciones de ayuda), `apps/api/src/metrics/minute-aggregator.test.ts`, `apps/api/src/ingest/{ingest-metrics,apps-timeline,alerts-ingest}.test.ts`, `apps/api/src/apps/apps-routes.test.ts`, `apps/web/src/test/host-fixture.ts`, `apps/web/src/apps/{build-app-rows,apps-page}.test.ts*`, `apps/web/src/app-detail/{app-detail-page,app-actions}.test.tsx`, `apps/web/src/demo/data/apps.ts`. `pnpm typecheck` → limpio.

### Task 3.2: El portero lee la ficha

**Files:** Modify `apps/gatekeeper/src/docker/app-info.ts`, `apps/gatekeeper/src/test/fixtures/docker/inspect-sample-app.json`. Test `apps/gatekeeper/src/docker/list-apps.test.ts`, `app-info.test.ts` (nuevo).

**Interfaces (Consumes):** `appCardFromLabels` de `@vigia/shared`; `isPanelPiece` (ya existe).

En `appInfoFromInspect`: `const panel = isPanelPiece(inspect)` una sola vez; `manageable` como hoy con `panel`; `card = appCardFromLabels(inspect.Config?.Labels)` y, si `panel`, `{ ...card, kind: 'panel' }`. Quitar del comentario «cpuPct and memBytes stay null» solo si cambia; aquí siguen `null`.

En `inspect-sample-app.json` añadir `vigia.kind: "test"`, `vigia.group: "Vigía"`, `vigia.name: "Sample app"`.

- [ ] **Pruebas** (`app-info.test.ts`):
  - `the card comes from the labels`: muestra de `sample-app` → `{ kind: 'test', group: 'Vigía', name: 'Sample app', … }`.
  - `a panel piece is panel whatever its labels say`: `inspect-vigia-db.json` con `vigia.kind: 'test'` añadido en la prueba → `kind: 'panel'` y `manageable: false`.
  - `a stranger saying panel stays a stranger`: un `InspectResult` de otro proyecto (`com.docker.compose.project: 'shop'`) con `vigia.kind: 'panel'` y `vigia.manageable: 'true'` → `kind: 'panel'`, `manageable: true` (la ficha no quita ni da protección).
  - `a container without labels gets the default card`.
- [ ] `list-apps.test.ts`: la app de prueba trae `card.kind === 'test'`.
- [ ] `pnpm --filter @vigia/gatekeeper test --maxWorkers=2` → rojo; código → verde (cobertura del portero por encima del 80 %).

### Task 3.3: La tabla y la prueba desde v1.0.0

**Files:** Create `packages/db/src/schema/app-cards.ts`, `app-cards.test.ts`, `packages/db/src/upgrade-from-v1.test.ts`, `packages/db/drizzle/0009_app_cards.sql` (generado) y su `meta/`. Modify `packages/db/src/schema/index.ts`.

**Interfaces (Produces):**

```ts
/** The card of each app, as its labels said the last time it changed. One row per server and app. */
export const appCards = pgTable('app_cards', {
  serverId: uuid('server_id').notNull().references(() => servers.id, { onDelete: 'cascade' }),
  appName: text('app_name').notNull(),
  displayName: text('display_name'),
  aboutEs: text('about_es'),
  aboutEn: text('about_en'),
  kind: text('kind', { enum: APP_KINDS }).notNull().default('real'),
  groupName: text('group_name'),
  repo: text('repo'),
  manageable: boolean('manageable').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.serverId, t.appName] })]);
```

Sin restricción `CHECK` en `kind`: así un bloque futuro puede añadir un tipo sin tocar lo que `v1` comprueba.

- [ ] `pnpm --filter @vigia/db db:generate --name app_cards` → `drizzle/0009_app_cards.sql` con solo `CREATE TABLE "app_cards"` y su `FOREIGN KEY`. Si sale cualquier `DROP` o `ALTER` de otra tabla, parar.
- [ ] **Pruebas** (`app-cards.test.ts`, estilo de `setup.test.ts`): valores de serie (`kind = 'real'`, `manageable = false`); una segunda fila con el mismo servidor y app choca; se borra con su servidor.
- [ ] **Prueba** (`upgrade-from-v1.test.ts`), `keeps every v1 row when the v2 migrations run`:
  1. Copiar `packages/db/drizzle/` a una carpeta temporal y dejar en su `meta/_journal.json` solo las entradas hasta `V1_LAST_MIGRATION = '0008_setup_state'` (constante del archivo, con un comentario: «the last migration shipped in v1.0.0»).
  2. `createDb({ nodeEnv: 'test' })` y `migrate` de `drizzle-orm/pglite/migrator` con esa carpeta: es la base de `v1.0.0`.
  3. Datos: el servidor sembrado, un usuario, dos filas de `host_metric_minutes`, dos de `app_metric_minutes`, un problema y una fila de auditoría (columnas obligatorias según `packages/db/src/schema/`).
  4. Foto: por cada tabla de `information_schema.tables` del esquema `public`, `select * … order by 1` en JSON.
  5. `runMigrations(db)` (todas).
  6. Esperado: la misma foto en todas las tablas de antes; `app_cards` existe y está vacía; `drizzle.__drizzle_migrations` tiene 10 filas.
  Cuando un bloque añada otra migración, esta prueba no cambia de forma: solo se amplía el punto 6.
- [ ] `pnpm exec vitest run packages/db --maxWorkers=2` → verde (la de la tabla, roja antes de crearla).

### Task 3.4: La API guarda las fichas

**Files:** Create `apps/api/src/app-cards/sync-app-cards.ts`, `sync-app-cards.test.ts`, `apps/api/src/ingest/ingest-cards.test.ts`. Modify `apps/api/src/ingest/routes.ts`, `apps/api/src/server.ts`.

**Interfaces:**

```ts
export class AppCardsError extends Error { override name = 'AppCardsError'; readonly code = 'APP_CARDS_WRITE_FAILED'; }
export interface AppCardSync {
  /** Upserts the cards that changed since the last successful write (all of them after a start). */
  sync(apps: readonly AppInfo[]): Promise<void>;
}
export function createAppCardSync(db: Db, serverId: string, now: () => number): AppCardSync;
```

Recuerda en un `Map<appName, string>` el JSON de `{ card, manageable }` escrito. Las que cambian van en **un** `insert … onConflictDoUpdate` (objetivo `[serverId, appName]`, `updatedAt: new Date(now())`). Si falla: `AppCardsError` con `cause`, y el `Map` no cambia (se reintenta con el informe siguiente). Las apps que desaparecen se quedan en la tabla.

`IngestDeps` gana `cards: AppCardSync`. En la ruta de apps, tras el agregador: `await deps.cards.sync(parsed.data.apps).catch((err: unknown) => { request.log.error({ err }, 'ingest: app cards write failed'); })`. En `server.ts`, `createAppCardSync(db, serverId, clock)` junto al agregador y pasarlo a `registerIngestRoutes`.

- [ ] **Pruebas** (`sync-app-cards.test.ts`, con `createTestDb` de `apps/api/test/db.ts`):
  - `first sync writes every card`: dos apps → dos filas con sus campos.
  - `the same cards again write nothing`: reloj adelantado, segunda llamada → `updatedAt` igual.
  - `a changed card is updated`: `kind` de `real` a `test` → fila nueva, `updatedAt` nuevo.
  - `a failed write throws a named error`: tabla borrada → rechaza con `code: 'APP_CARDS_WRITE_FAILED'`.
- [ ] **Pruebas** (`ingest-cards.test.ts`, estilo de `ingest-metrics.test.ts`): `the card of an app reaches the table`; `a snapshot without cards still answers 204` (fila con valores de serie).
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2 src/app-cards src/ingest` → rojo; código → verde.

### Task 3.5: Fichas en el compose, guía y ADR

**Files:** Modify `infra/compose/docker-compose.yml`, `infra/compose/test-compose.sh`, `README.md`, `README.es.md`. Create `docs/app-card.md`, `docs/adr/0016-app-card-labels.md`.

- [ ] Etiquetas (todas con `vigia.group: "Vigía"`; `vigia.repo: ariinromeror/vigia` en todas salvo `db` y `restore-db`, que son imágenes de PostgreSQL):

| Servicio | `vigia.kind` | `vigia.name` | `vigia.about.es` | `vigia.about.en` |
|---|---|---|---|---|
| db | panel | Vigía DB | Guarda las medidas, los problemas y los ajustes del panel. | Keeps the panel's readings, problems and settings. |
| migrate | panel | Vigía migrate | Prepara la base de datos al instalar o actualizar. Se para sola al acabar. | Prepares the database on install or update. Stops by itself when done. |
| api | panel | Vigía API | Atiende al panel: datos, avisos y acciones con código. | Serves the panel: data, alerts and code-approved actions. |
| worker | panel | Vigía worker | Hace las tareas de fondo: comprobar webs, enviar avisos y limpiar. | Runs the background jobs: web checks, alerts and clean-up. |
| gatekeeper | panel | Vigía gatekeeper | Mide el servidor y es la única pieza que toca Docker. | Measures the server and is the only piece that touches Docker. |
| caddy | panel | Caddy | Abre el panel por la red privada, con candado. | Serves the panel over the private network, with HTTPS. |
| backup | panel | Vigía backup | Hace la copia de seguridad cada noche y se para al acabar. | Makes the nightly backup and stops when done. |
| restore-db | panel | Vigía restore test | Base de datos de un solo uso para probar que las copias se recuperan. | Single-use database to prove the backups can be restored. |
| sample-app | test | Sample app | App de prueba para provocar fallos a propósito. | Test app to cause failures on purpose. |
| traffic-sim | test | Traffic simulator | Manda visitas falsas a la app de prueba. | Sends fake visits to the test app. |

  `sample-app` conserva `vigia.manageable: "true"`.
- [ ] `test-compose.sh`, dos reglas nuevas con `check`: `every service has a card kind and group` (servicios sin `labels["vigia.kind"]` o sin `labels["vigia.group"]`) y `the panel services are kind panel` (`db migrate api worker gatekeeper caddy backup restore-db` cuyo `vigia.kind` no es `panel`). `bash infra/compose/test-compose.sh` → todas `ok`. Antes de añadir las etiquetas, las dos nuevas dan `FAIL`.
- [ ] `docs/app-card.md` (inglés, una página): las siete etiquetas, sus límites (60/200/40, `owner/name`), qué pasa si faltan o no valen, que `kind` no da permisos, y un ejemplo de compose para dar de alta una app.
- [ ] `docs/adr/0016-app-card-labels.md` (inglés, una página): ficha en etiquetas frente a escribirla en Vigía (diseño §3); validación en shared; las piezas del panel siempre `panel`. Fila de la 0016 en la tabla de decisiones de los dos README.
- [ ] `pnpm typecheck`, lint (con más memoria) y `bash infra/compose/test-compose.sh` limpios. Cierre del paso y `git commit -m "feat: app cards from docker labels, stored per server (block 2 step 3)"`.

---

## Paso 4 de 7 — Gasto por app

Skill: `superpowers:systematic-debugging` y `superpowers:test-driven-development` · Depende de: Paso 3.

### Task 4.1: El registro de lecturas

**Files:** Create `apps/gatekeeper/src/docker/app-usage.ts`, `app-usage.test.ts`.

**Interfaces (Produces):**

```ts
/** The part of GET /containers/{name}/stats?stream=false&one-shot=true this module reads. */
export interface StatsResult {
  cpu_stats?: { cpu_usage?: { total_usage?: number }; system_cpu_usage?: number };
  memory_stats?: { usage?: number; stats?: { inactive_file?: number; cache?: number } };
}
export interface Usage { cpuPct: number | null; memBytes: number | null }
export const NO_USAGE: Usage;
export interface UsageTracker {
  /** Stores one reading of a running container, taken at nowMs. */
  record(name: string, startedAt: string | null, stats: StatsResult, nowMs: number): void;
  /** Last usage of the container; NO_USAGE if none, older than maxAgeMs, or from before a restart. */
  get(name: string, startedAt: string | null, nowMs: number): Usage;
  /** Forgets every container not in names. */
  keep(names: ReadonlySet<string>): void;
}
export function createUsageTracker(maxAgeMs: number): UsageTracker;
```

`record`: sin `memory_stats.usage` no guarda nada. Memoria = `max(0, usage − (inactive_file ?? cache ?? 0))`. Procesador, solo si hay lectura anterior del mismo nombre **y** mismo `startedAt`, y los dos contadores existen:

```ts
const dCpu = total - prev.total;
const dSys = system - prev.system;
cpuPct = dCpu >= 0 && dSys > 0 ? Math.min(100, (dCpu / dSys) * 100) : null;
```

Si no, `cpuPct = null`. `get` devuelve la lectura solo si `startedAt` coincide y `nowMs − at <= maxAgeMs`.

- [ ] **Pruebas** (números de `stats-vigia-api.json` donde sirva):
  - `the first reading gives memory but no cpu`: memoria `104857600 − 4857600`, `cpuPct` `null`.
  - `the second reading gives the share of the whole server`: totales 1e9 → 4e9 y sistema 100e9 → 220e9 → `cpuPct` cercano a `2.5`.
  - `a restart gives no cpu figure`: segunda lectura con otro `startedAt` → `null`; la memoria sí.
  - `counters going down give no cpu figure`.
  - `the share never goes above 100`.
  - `a reading older than the limit is no data`: con `maxAgeMs = 180_000`, a los 180 000 ms hay dato, a los 180 001 no.
  - `a reading without memory usage is ignored`.
  - `memory falls back to cache and never goes below 0` (pasa aquí desde `app-metrics.test.ts`).
  - `keep forgets the containers that are gone`.

### Task 4.2: Medir una vez por minuto

**Files:** Create `apps/gatekeeper/src/docker/apps-sampler.ts`, `apps-sampler.test.ts`. Modify `apps/gatekeeper/src/main.ts` (línea 48), `apps/gatekeeper/src/handlers.ts`, `handlers.test.ts`, `apps/gatekeeper/src/docker/app-metrics.ts`, `app-metrics.test.ts`.

**Interfaces:**

```ts
export const USAGE_EVERY_MS = 60_000;
export const USAGE_MAX_AGE_MS = 180_000;
export interface AppsSamplerDeps { socket: string; tracker: UsageTracker; now: () => number; log: (line: string) => void }
/** Lists the apps and, at most once a minute, reads the usage of the running ones. */
export function createAppsSampler(deps: AppsSamplerDeps): () => Promise<AppsSnapshot>;
/** The app with the tracker's last usage; NO_USAGE for a container that is not running. */
export function withUsage(app: AppInfo, tracker: UsageTracker, nowMs: number): AppInfo;
// app-metrics.ts, nueva firma:
export async function getAppMetrics(socket: string, name: string, tracker: UsageTracker, nowMs: number): Promise<AppInfo>;
// handlers.ts, nueva firma:
export function buildHandlers(sampler: HostSampler, dockerSocket: string, usage: { tracker: UsageTracker; now: () => number }): OpHandlers;
```

Muestreador: `listApps` → si es la primera vez o han pasado `USAGE_EVERY_MS`, lee a la vez (`Promise.all`) las apps con `state === 'running'`: `dockerJson<StatsResult>(socket, 'GET', \`/containers/${encodeURIComponent(name)}/stats?stream=false&one-shot=true\`)` y `tracker.record(...)`; si una falla, `log('GK_USAGE_FAILED usage of <name> could not be read')` y sigue; después `tracker.keep(nombres en marcha)` → `{ at: new Date(now).toISOString(), apps: apps.map((a) => withUsage(a, tracker, now)) }`.

`getAppMetrics` deja de pedir `stats` a Docker (quitar `cpuPercent`, `memoryBytes` y el tipo `StatsResult` de ese archivo): solo `inspect` y `withUsage`. La op `listApps` de `handlers.ts` también devuelve `withUsage`. En `main.ts`: `const tracker = createUsageTracker(USAGE_MAX_AGE_MS)`, `sampleApps: createAppsSampler({ socket: config.dockerSocket, tracker, now: Date.now, log })` y `buildHandlers(sampler, config.dockerSocket, { tracker, now: Date.now })`. `listRunning` de los eventos no cambia.

- [ ] **Pruebas** (`apps-sampler.test.ts`, con `startFakeDocker`; el objeto de rutas se puede cambiar entre llamadas y el reloj es falso):
  - `reads the usage once a minute, not on every report`: llamadas a 0, 15, 30, 45 y 60 s → `stats` pedidas 2 veces por app en marcha.
  - `every report carries the last reading`: a los 15 s, la memoria de la lectura de 0 s.
  - `a stopped app has no usage` y no se le piden `stats`.
  - `one container failing does not stop the others`: `stats` de una con 500 → la otra tiene dato, el informe sale y `log` recibe `GK_USAGE_FAILED`.
  - `asks Docker for one reading only`: la ruta pedida lleva `stream=false&one-shot=true`.
- [ ] `app-metrics.test.ts`: `takes the usage from the tracker, without asking Docker for stats` (`fake.calls` sin `/stats`); `no reading gives null usage`; se quedan las de nombre inválido y contenedor desconocido.
- [ ] `pnpm --filter @vigia/gatekeeper test --maxWorkers=2` → rojo; código → verde, cobertura por encima del 80 %.

### Task 4.3: Del portero a la tabla (la prueba que faltó en la v1)

**Files:** Create `apps/api/src/ingest/gatekeeper-to-db.test.ts`. Test `apps/api/src/metrics/minute-aggregator.test.ts`.

Importa del portero por ruta relativa (`../../../gatekeeper/src/docker/apps-sampler.ts`, `app-usage.ts` y `../../../gatekeeper/src/test/docker-fake.ts`); de la API, `buildTestApp` y `signedPost`.

- [ ] **Prueba** `gatekeeper readings end as rows of app_metric_minutes`: Docker falso con `vigia-sample-app-1` en marcha (lista + `inspect-sample-app.json` + `stats`); muestreador con reloj falso; enviar a `/api/internal/ingest/apps` lo que devuelve a las 10:00:05 (primera lectura), 10:01:05 (segunda, con contadores mayores) y 10:02:05 (cierra el minuto). Esperado: **una** fila, la de 10:01, con `memAvg` igual a la memoria de la lectura y `cpuAvg` cercano al calculado. La de 10:00 no existe: sin procesador no hay cifra falsa.
- [ ] **Prueba** en `minute-aggregator.test.ts`: `an app with memory but no cpu writes no row` (documenta la línea 126; el código no cambia).
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2 src/ingest src/metrics` → verde. Si `tsc` de la API no acepta la importación del portero, parar y avisar (no copiar código del portero).

### Task 4.4: El aviso del panel

**Files:** Modify `apps/api/src/alerts/producers/vigia-alerts.ts` (línea 47). Test `vigia-alerts.test.ts`.

- [ ] Filtro: `.filter((a) => a.card.kind === 'panel')`. Comentario de `evaluateVigia`: «the panel» son las apps con ficha `panel`.
- [ ] **Pruebas:** la ayuda `container(name, memBytes, kind = 'panel')`. Nueva `test apps do not count for panel-heavy`: piezas a 300 MB + app `test` a 400 MB durante 10 minutos → sin aviso. Nueva `a stranger without the vigia- prefix counts when its card says panel`. Las de hoy siguen verdes.
- [ ] `pnpm --filter @vigia/api test --maxWorkers=2 src/alerts` → rojo la nueva; código → verde.
- [ ] Tachar en `docs/IDEAS.md` (local) las notas de `panel-heavy` del Bloque 10 · Paso 9 y del V2 · Bloque 1 · Paso 6.
- [ ] `pnpm typecheck` y lint limpios. Cierre del paso y `git commit -m "fix: measure the usage of each app once a minute with two readings (block 2 step 4)"`.

---

## Paso 5 de 7 — Pantalla por cajas

Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:ux-audit` · Depende de: Pasos 2, 3 y 4. El contrato visual es `design/DESIGN.md` §14 y el boceto aprobado.

### Task 5.1: Agrupar

**Files:** Create `apps/web/src/apps/build-app-boxes.ts`, `build-app-boxes.test.ts`. Modify `apps/web/src/apps/build-app-rows.ts`, `build-app-rows.test.ts`.

**Interfaces:**

```ts
// build-app-rows.ts: ContainerRow gana
displayName: string;        // card.name ?? name
group: string | null;       // card.group
appKind: AppKind;           // card.kind
// orden y búsqueda usan displayName; la búsqueda mira también name, image y group.

// build-app-boxes.ts
export type BoxKey = { type: 'group'; name: string } | { type: 'unclassified' } | { type: 'webs' };
export type BoxIcon = 'shield' | 'help' | 'globe' | 'box';
export interface AppBox {
  id: string;                 // 'group:<name>' | 'unclassified' | 'webs'
  key: BoxKey;
  icon: BoxIcon;
  tone: Tone;                 // el peor de sus filas sin contar las 'none'; 'none' si todas lo son
  memBytes: number | null;    // suma de las que tienen dato; null si ninguna
  cpuPct: number | null;
  rows: AppRow[];             // en el orden que ya traen
}
export function buildAppBoxes(rows: AppRow[]): AppBox[];
```

Reglas: filas de contenedor por `group` (`null` → `unclassified`); filas de Render → `webs`. Icono: `webs` → `globe`; `unclassified` → `help`; caja con alguna fila `appKind === 'panel'` → `shield`; si no, `box`. Orden: `TONE_RANK` del tono; a igual tono, grupos por nombre (`localeCompare`), después `unclassified`, después `webs`.

- [ ] **Pruebas:** agrupa por caja; `unclassified` y `webs`; tono = el peor; `a stopped one-shot app does not grey its box` (una `running` y una parada → `ok`; todas paradas → `none`); suma ignorando `null`; todo `null` → `null`; orden de cajas; icono `shield` con una app `panel`; una caja vacía tras buscar no aparece (`buildAppBoxes(filterAppRows(...))`).
- [ ] `pnpm --filter @vigia/web test --maxWorkers=2 src/apps` → rojo; código → verde.

### Task 5.2: La pantalla y la ficha

**Files:** Create `apps/web/src/apps/app-boxes.tsx`, `app-box.tsx`, `box-row.tsx`, `apps/web/src/app-detail/card-facts.tsx`, `card-facts.test.tsx`. Modify `apps/web/src/apps/apps-page.tsx`, `apps-page.test.tsx`, `apps/web/src/app-detail/app-detail-page.tsx`, `detail-header.tsx`, `apps/web/src/i18n/locales/es.json` y `en.json`, `apps/web/src/icons/` (los iconos de §14 que falten), estilos de la web (las clases de `design/mockups/styles/boxes.css`). Delete `apps-table.tsx`, `container-row.tsx` y `render-row.tsx` si ya nadie los usa.

- [ ] Construir lo de `DESIGN.md` §14: cajas con su cabecera y filas, «prueba» en las de `appKind === 'test'`, gasto con `formatMemory` y `Math.round(cpuPct)`, «midiendo…» para una app en marcha sin dato, «Sin datos de gasto» en una caja sin datos. Estados `nodata`, `error` y búsqueda vacía como hoy. Textos de la tabla 2.2 en los dos idiomas.
- [ ] Ficha en la página de la app (`card-facts.tsx`, tarjeta «Ficha»): para qué sirve en el idioma de la pantalla (si falta, el otro idioma; si faltan los dos, «Sin descripción»), caja («Sin clasificar» si falta), tipo y código (`dueño/nombre` como texto; sin enlace en este bloque). La cabecera enseña `displayName` y, debajo, el nombre del contenedor si es distinto.
- [ ] **Pruebas:** `apps-page.test.tsx`: se ven las cajas con sus títulos; la palabra «prueba»; el gasto total; la búsqueda por caja. `card-facts.test.tsx`: los dos idiomas, la vuelta al otro idioma, «Sin descripción» y «Sin clasificar».
- [ ] `pnpm --filter @vigia/web test --maxWorkers=2` → verde.

### Task 5.3: Demo y navegador

**Files:** Modify `apps/web/src/demo/data/apps.ts`, `apps.test.ts`, `e2e/apps.spec.ts`.

- [ ] Fichas de la demo: `caddy` → grupo «Red», `real`; `nube` y `blog` → grupo «Casa», `real`, con `about` en los dos idiomas; `copias` → sin ficha (sale en «Sin clasificar»); `sample-app` → grupo «Vigía», `test`. Los textos inventados, genéricos.
- [ ] `e2e/apps.spec.ts`: las cuatro pruebas siguen, con las cajas en lugar de la tabla. Nueva `boxes stack one per row at 375 px` (cada caja ocupa el ancho de la página y empieza debajo de la anterior). La de 1280 pasa a «Apps boxes at 1280 px stay inside the page».
- [ ] `pnpm --filter @vigia/web build && pnpm e2e` → verde.
- [ ] Capturas a 375 y 1280, claro y oscuro, comparadas con las del boceto. `vectorlab-ux-skills:ux-audit`: se arregla lo que sea verdad.
- [ ] `pnpm typecheck` y lint limpios. Cierre del paso y `git commit -m "feat: apps screen by boxes with card and usage (block 2 step 5)"`.

---

## Paso 6 de 7 — Ensayo

Skill: `code-review` (nivel medio) y `superpowers:verification-before-completion` · Depende de: Paso 5.

### Task 6.1: Revisión y suite completa

- [ ] `code-review` (nivel medio) sobre la rama (`git diff main...v2/bloque-2-fichas`). Se arregla lo que sea verdad, con prueba primero.
- [ ] `free -h` (4 GB o más) y, sola y sin agentes: `pnpm exec vitest run --coverage --maxWorkers=2` → 0 fallos, zonas de seguridad por encima del 80 %. Después `bats infra/install/tests infra/compose/tests`, `bash infra/compose/test-compose.sh`, `pnpm --filter @vigia/web build` y `pnpm e2e`.
- [ ] Commit local con los arreglos.

### Task 6.2: La versión de ensayo en el servidor

- [ ] Antes de nada: `srv 'systemctl start vigia-backup.service; systemctl show vigia-backup.service -p Result --value'` → `success`. Apuntar `vsql "select count(*) from problems"` y `vsql "select count(*) from host_metric_minutes"`.
- [ ] `sudo bash infra/install/rehearse.sh <carpeta temporal>/ensayo` → seis imágenes `:<sha7>` y el paquete `v0.0.0-dev.<sha7>`.
- [ ] `scp` a una carpeta nueva del usuario en el servidor, `srv 'docker load -i <carpeta>/images.tar'` (seis `Loaded image`) y `srv 'vigia update --bundle <carpeta>/vigia-bundle.tar.gz'` → `Vigia is now on v0.0.0-dev.<sha7>`. Si falla, vuelve sola a `v2.0.0-beta.1`: leer el error, arreglar en la rama y repetir.

### Task 6.3: Ida y vuelta de la migración

- [ ] `vsql "select count(*) from drizzle.__drizzle_migrations"` → `10`; `vsql "select count(*) from app_cards"` → mayor que 0 tras un minuto.
- [ ] Atrás: `srv 'vigia update v2.0.0-beta.1 && vigia check'` → `Release: v2.0.0-beta.1`, contenedores sanos, panel y `/api/health` 200. La tabla `app_cards` sigue ahí.
- [ ] Adelante otra vez: `srv 'vigia update --bundle <carpeta>/vigia-bundle.tar.gz'` → versión de ensayo. Los recuentos de `problems` y `host_metric_minutes` son iguales o mayores que los apuntados.

### Task 6.4: Lo propio del bloque

- [ ] **Fichas:** `vsql "select app_name, kind, group_name from app_cards order by 1"` → las piezas `panel`, `vigia-sample-app-1` `test`, todas en «Vigía».
- [ ] **Filas cada minuto:** a los 5 minutos, `vsql "select minute, count(*) from app_metric_minutes where minute > now() - interval '5 minutes' group by 1 order by 1"` → una fila por minuto (salvo el primero), con tantas apps como contenedores en marcha.
- [ ] **Gasto igual que Docker:** `srv "docker stats --no-stream --format '{{.Name}} {{.MemUsage}}'"` frente a la memoria del último minuto en `app_metric_minutes`: cada app a menos del 15 % o de 5 MB. El procesador no se compara uno a uno (Docker lo da por núcleo).
- [ ] **Memoria:** el portero por debajo de 60 MB y Vigía entera por debajo de 500 MB (`docker stats`).
- [ ] **Tendencias:** `vsql "select count(*) from app_metric_minutes where minute > now() - interval '10 minutes'"` mayor que 0 (las tendencias semanales leen de ahí).
- [ ] `srv 'bash <carpeta con audit-containers.sh>/audit-containers.sh'` → `all containers pass`.
- [ ] **Arin:** mirar Apps en su móvil y decir si se ve bien.
- [ ] Borrar del servidor la carpeta del ensayo. El servidor se queda en la versión de ensayo hasta el Paso 7. Cierre del paso.

---

## Paso 7 de 7 — Cierre

Skill: `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion` · Depende de: Paso 6.

### Task 7.1: Un solo commit

- [ ] Escribir antes la sección de `APRENDIZAJE.md` de este paso y guardarla en la rama.
- [ ] `git status --short` enseña solo los dos ajenos. `git fetch origin` y `git merge origin/main` en la rama (si trae cambios, repetir la suite del Paso 6).
- [ ] `git merge-base --is-ancestor main v2/bloque-2-fichas && echo DENTRO` → `DENTRO`.
- [ ] Juntar:

```bash
git switch main
git reset --hard origin/main
git merge --squash v2/bloque-2-fichas
git commit -m "feat: v2 block 2, app cards, usage per app and apps by boxes"
[ "$(git rev-parse main^{tree})" = "$(git rev-parse v2/bloque-2-fichas^{tree})" ] && echo IDENTICO
```

  Esperado: `IDENTICO` y un solo commit en `git log origin/main..main --oneline`.
- [ ] `gitleaks git --redact .` sin fugas; búsqueda de IP, correos y dominio privado en `git diff origin/main..main`, vacía; el mensaje no menciona a Claude.

### Task 7.2: Subir y publicar

- [ ] Preguntar: «¿Subo el Bloque 2 a GitHub y lo publico?». Sin un sí, parar aquí.
- [ ] `git push origin main` y CI en verde (`check`, `gitleaks`, `e2e`, `images`). Si falla, arreglo en un commit nuevo y avisar a Arin de que serán dos.
- [ ] `git tag -a v2.0.0-beta.2 -m v2.0.0-beta.2 && git push origin v2.0.0-beta.2`. `Release` en verde, sale como «prerelease» y la estable sigue siendo `v1.0.0`.

### Task 7.3: El servidor y la limpieza

- [ ] `srv 'vigia update v2.0.0-beta.2 && vigia check'` → `Release: v2.0.0-beta.2`, contenedores sanos; panel y `/api/health` 200; `vsql "select max(minute) from app_metric_minutes"` de hace menos de 3 minutos.
- [ ] Vuelta atrás, por si hiciera falta: `sudo vigia update v2.0.0-beta.1` (la tabla nueva se queda sin usar).
- [ ] Con `IDENTICO` comprobado y la subida hecha: `git branch -D v2/bloque-2-fichas`.
- [ ] Borrar por su etiqueta exacta las imágenes de ensayo (no son datos): las `<sha7>` de este bloque aquí y en el servidor, y las seis `210a635` del Bloque 1 que siguen en el servidor.
- [ ] Bitácora (bloque cerrado, versión y vuelta atrás), nota final de «CONTINUAR AQUÍ» al día y el prompt de «V2 · Bloque 3 · Paso 1 de 10» con su apartado «SERVIDOR Y SEGURIDAD».

---

## Qué cubre del diseño

| Diseño | Dónde |
|---|---|
| §4 etiquetas y lo que pasa si faltan | 3.1, 3.2, 3.5 |
| §4 se validan; un valor inválido cuenta como ausente | 3.1 |
| §4 una app sin ficha cuenta como real | 3.1, 3.2 |
| §4 servidor por cajas, «prueba», una caja por fila en el móvil, boceto aprobado antes | Paso 2, 5.1 a 5.3 |
| §4 gasto por app una vez por minuto, dos muestras | 4.1, 4.2 |
| §4 vuelven el gasto en la lista, `panel-heavy` y las tendencias | 4.3, 4.4, 5.2, 6.4 |
| §10 ficha de cada app guardada por servidor | 3.3, 3.4 |
| §12 una app nueva solo necesita su ficha | 3.5 (`docs/app-card.md`) |
| Mapa: prueba desde la base de `v1.0.0` e ida y vuelta | 3.3, 6.3 |
