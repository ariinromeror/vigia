# Vigía — Design system

The look and behaviour of every Vigía screen. Values live in [`tokens.css`](tokens.css) and the
web app imports that file as is: pages use token names, never raw values. A live sample of
every token and component is in [`preview.html`](preview.html).

## 1. Direction

**Calm technical panel.** The person reading it may have just been woken up by an alert on their
phone. So: neutral greys, one accent colour for actions, and green/amber/red used **only** for
status. No gradients, no glass, no glow, no illustrations. Hierarchy comes from size, spacing and
a 1 px border, not from colour or heavy shadows. Dense where data lives (tables), roomy where
decisions are made (the traffic light, confirmations).

The direction comes from the PRD (F14) and the visual-taste rules installed in Claude Code
(`vectorlab-ux-skills`). It was not benchmarked against reference sites.

## 2. Colour

Every colour has one job. Light and dark values are in `tokens.css`. Contrast was computed with
the WCAG 2 formula; minimums are 4.5:1 for text and 3:1 for control borders and the focus ring.

| Token | Role | Light | Dark | Contrast (light / dark) |
|---|---|---|---|---|
| `--color-bg` | Page canvas (L0), ~60 % of the screen | `#f5f6f8` | `#0f1215` | — |
| `--color-surface` | Cards, lists, tables, sidebar (L1) | `#ffffff` | `#171b1f` | — |
| `--color-surface-raised` | Menus, drawers, toasts, dialogs (L2–L3) | `#ffffff` | `#1e2328` | — |
| `--color-border` | Card edges, hairline dividers | `#e2e5e9` | `#2b3137` | decorative |
| `--color-border-strong` | Input, switch and segmented-control borders | `#7f8892` | `#6b7580` | 3.60 / 3.69 on surface |
| `--color-text` | Main text | `#161b21` | `#e5e8eb` | 17.31 / 14.08 on surface |
| `--color-text-muted` | Hints, timestamps, table headers | `#57616c` | `#9ba5af` | 6.30 / 6.92 on surface |
| `--color-accent` | Primary button, links, active nav, selected option | `#0b6479` | `#4fb3c8` | 6.75 / 7.10 on surface |
| `--color-accent-hover` | Hover of accent fills and links | `#09515f` | `#6fc4d6` | — |
| `--color-accent-contrast` | Text and icons on any filled colour (accent, danger) | `#ffffff` | `#0a1d22` | 6.75 / 7.11 on accent; 6.54 / 6.49 on bad |
| `--color-focus` | Keyboard focus ring (2 px, 2 px offset) | `#0b6479` | `#6fc4d6` | 6.75 / 8.69 on surface |
| `--color-ok` | Status: all good | `#15703c` | `#5cc286` | 6.15 / 7.85 on surface |
| `--color-warn` | Status: needs attention | `#8a4f00` | `#e3a541` | 6.56 / 8.02 on surface |
| `--color-bad` | Status: problem; destructive actions | `#b3261e` | `#f17c72` | 6.54 / 6.48 on surface |
| `--color-info` | Neutral notices, "updating" | `#2a5aa8` | `#82aaea` | 6.72 / 7.33 on surface |
| `--color-{ok,warn,bad,info}-soft` | Tinted background for that status | see `tokens.css` | | status on its soft: ok 5.42 / 6.91, warn 5.83 / 7.12, bad 5.66 / 6.04, info 5.86 / 6.65 |
| `--color-scrim` | Behind drawers and dialogs | 48 % ink | 60 % black | — |

Also checked: muted text on every soft background (≥ 5.46), accent on the active-nav tint
(5.61 / 5.83), muted text on the disabled and neutral-badge fill (5.37 / 5.70).

**60-30-10:** canvas ~60 %, surfaces (cards, sidebar, tables) ~30 %, accent ≤ 10 % (buttons,
active nav, links, focus). Accent never fills large areas. Status colours never mean "click here".

## 3. Traffic light (semáforo)

The first thing on Home. Readable without colour: each state has its own **shape, word and
colour**.

| State | Mark | ES | EN | Colours |
|---|---|---|---|---|
| `ok` | ✓ in a filled circle | Todo bien | All good | `--color-ok` on `--color-ok-soft` |
| `warn` | ! in a filled triangle | Atención | Needs attention | `--color-warn` on `--color-warn-soft` |
| `bad` | ✕ in a filled octagon | Problema | Problem | `--color-bad` on `--color-bad-soft` |

Anatomy: 40 px mark · word at `--text-2xl` 600 in the status colour · one plain sentence in
`--color-text` saying what is going on · "Checked 1 min ago" as meta. Padding `--space-5`,
`--radius-lg`, 1 px border at 35 % of the status colour. The glyph inside the mark is cut out in
the soft colour. Small version (top bar, tables) = status badge.

## 4. Typography

- **Families:** system fonts only, nothing is downloaded. `--font-sans` (San Francisco on iPhone,
  Ubuntu/Noto on Linux Mint, Segoe on Windows). `--font-mono` for numbers that are compared
  (CPU, RAM, sizes), timestamps in logs, codes and tokens, always with
  `font-variant-numeric: tabular-nums`.
- **Weights:** 400 regular, 500 medium (labels, buttons, nav), 600 semibold (headings, the
  traffic-light word). Nothing above 600.
- **Scale** (Major Second 1.125, base 16 px):

| Token | Size | Use | Line height |
|---|---|---|---|
| `--text-xs` | 12 px | Meta only: timestamps, helper text, legal. Never table content | 1.4 |
| `--text-sm` | 14 px | Secondary text, table cells, labels, nav items | 1.55 |
| `--text-md` | 16 px | Body, inputs (16 px stops iOS zoom), buttons | 1.55 |
| `--text-lg` | 18 px | Card titles, H3 | 1.25 |
| `--text-xl` | ~20 px | Section titles, H2 | 1.25 |
| `--text-2xl` | ~26 px | Page title H1, traffic-light word | 1.2 |

Prose is capped at `--prose-max` (70ch). Max 5 sizes on one screen.

## 5. Spacing and layout

- **Grid:** 8 px for layout, 4 px for small gaps. Tokens are steps, not multiples:
  `--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 ·
  `--space-6` 32 · `--space-7` 48 · `--space-8` 64.
- Inside a component 4–12 px; between components 16–24 px; between page sections 48 px.
- **Breakpoint:** one, at **768 px**. Below: top bar (56 px) + hamburger menu + single column,
  page padding 16 px. From 768 px: fixed sidebar (`--size-sidebar` 240 px), page padding 32 px.
  Content max width `--content-max` (1200 px).
- Mobile starts at **375 px** with no horizontal scroll. Tables hide low-priority columns below
  560 px instead of scrolling.
- **Touch targets:** at least `--size-control` (44 × 44 px) for anything tappable.

## 6. Shape and depth

- **Radius:** `--radius-sm` 4 px (badges, skeleton lines) · `--radius-md` 8 px (buttons, inputs,
  segmented control, toasts) · `--radius-lg` 12 px (cards, traffic light, shells).
  `--radius-full` only for the switch track and thumb. No pill shapes on static text.
- **Elevation:** border first, shadow second.

| Level | What | Surface | Border | Shadow |
|---|---|---|---|---|
| L0 | Page canvas | `--color-bg` | none | none |
| L1 | Cards, tables, sidebar | `--color-surface` | 1 px `--color-border` | `--shadow-1` |
| L2 | Dropdowns, toasts | `--color-surface-raised` | 1 px `--color-border` | `--shadow-2` |
| L3 | Drawer, dialogs (with scrim) | `--color-surface-raised` | 1 px `--color-border` | `--shadow-2` |

`--shadow-1`/`--shadow-2` stay below 0.08 alpha in light mode. In dark mode they become a
1 px top inner highlight (edge light), plus a diffuse shadow for L2–L3. No glow, no hard shadows.
- **Layers:** `--z-sticky` 10 · `--z-dropdown` 100 · `--z-drawer` 200 · `--z-modal` 300 ·
  `--z-toast` 400.

## 7. Icons

Line icons in the Lucide style: 24 × 24 grid, 2 px stroke, round caps, `currentColor`. Sizes
`--size-icon` (20 px) and `--size-icon-sm` (16 px). In the web app they come from `lucide-react`
(bundled at build time, no network). The three traffic-light marks are our own filled SVGs.
Icons always sit next to a text label, except icon-only buttons, which need an `aria-label`
(and a tooltip on desktop). No emoji as icons, no illustrations of people.

## 8. Motion

- `--duration-fast` 120 ms (hover, colour changes) · `--duration-base` 200 ms (drawer, switch,
  toast) · easing `--ease-standard`.
- Only `opacity`, `transform`, `background-color` and `border-color` animate.
- **Theme change (v2, block 5):** the 20 `--color-*` tokens are registered with `@property` and animate for 0.9 s
  (`ease-in-out`), only while `<html>` has the `theme-fade` class, so nothing moves when the page loads. Charts are drawn
  again when the fade ends. **Language change:** a text cannot fade colour by colour, so the panel appears again in
  200 ms (opacity 0.4 to 1, never `transform`: the fixed menu would move). With reduced motion both change at once.
- `prefers-reduced-motion: reduce` sets both durations to 0. The drawer and toasts then appear
  instantly (toasts only fade); skeletons stop pulsing; spinners slow down.

## 9. Components

All interactive components: visible focus ring (`--color-focus`, 2 px, 2 px offset), at least
44 px tall, disabled state with muted text on a light grey fill and `cursor: not-allowed`.

- **Button.** Height 44 px, padding 0 16 px, `--text-md` 500, `--radius-md`, icon 20 px with 8 px
  gap. Variants: *primary* (accent fill, one per screen), *secondary* (surface + strong border),
  *quiet* (no fill, accent text), *danger* (bad fill, for actions that stop or delete; always
  followed by a confirmation that names the thing). States: hover (accent-hover / 6 % ink tint),
  focus ring, disabled, working (16 px spinner + "Restarting…", `aria-busy`). Labels start with a
  verb ("Restart app", never "OK" or "Submit"). Icon-only button: 44 × 44 px with `aria-label`.
- **Text field.** Visible label above (`--text-sm` 500), input 44 px, `--text-md`, 1 px strong
  border, `--radius-md`. Optional hint below as meta. Error: border `--color-bad` +
  `aria-invalid`, message below in `--color-bad` with a 16 px warning icon, shown on blur and
  cleared as soon as the value is valid. Messages say what to do and never blame the user.
  No decorative icons inside inputs; allowed: show/hide password.
- **Switch.** For settings that apply instantly (no save button). `button role="switch"` with
  `aria-checked`. Track 44 × 24 px, thumb 16 px; off = surface + strong border + muted thumb;
  on = accent track + contrast thumb moved right (state readable by position, not only colour).
  Hit area extended to 44 px tall; the label text also toggles it. Rows are 56 px with hairlines.
- **Segmented control.** For one choice among 2–5 options that all fit: chart range
  (1 h / 24 h / 7 d / 30 d / 1 año), language (Español / English), theme (Claro / Oscuro).
  `role="radiogroup"` with `role="radio"` buttons, roving tab stop, arrow keys move and select.
  44 px tall, 1 px strong border, 1 px dividers, selected = accent fill + contrast text.
  Full-width variant on mobile when it is the main control.
- **Stepper.** For the first-run wizard. Numbered 32 px dots joined by 2 px lines: done = accent
  fill + check, current = accent ring + accent number (`aria-current="step"`), next = strong
  border + muted number. From 560 px each dot has its label below; narrower, labels are hidden
  visually and a line "Paso 2 de 4 · Código" sits under the dots. Back (secondary) + Next
  (primary) underneath; Back is disabled on step 1.
- **Menu (navigation).** Below 768 px: hamburger button (44 px, `aria-expanded`,
  `aria-controls`) in the top bar opens a left drawer (L3, max 280 px / 85 % width) over a scrim;
  it closes with its X button, a tap on the scrim, or Esc, and focus goes back to the hamburger.
  From 768 px: the same list as a fixed 240 px sidebar. Items: 44 px, icon + label, `--text-sm`
  500; active item (`aria-current="page"`) = 12 % accent tint + accent text and icon. Order:
  Inicio, Servidor, Apps, Problemas, Línea de tiempo, Alertas y reglas, Copias, Auditoría,
  Ajustes, Info (Info is last). The top bar shows the small traffic-light badge and, at the far
  right, the help button "?" (§16). The foot of the menu does not scroll and holds, in order:
  language (ES | EN) and mode (sun | moon) as two segmented controls, then the user name and
  "Salir". The mode buttons are icon-only; "Idioma" and "Tema" are names for screen readers.
- **Toast.** L2 surface, `--radius-md`, max 400 px, status icon + title (500) + one meta line +
  close button. Bottom-right on desktop, full width at the bottom on mobile. Success and info
  disappear after 6 s (`role="status"`); errors stay until closed (`role="alert"`).
- **Card.** L1: surface, 1 px border, `--radius-lg`, `--shadow-1`, padding 16 px (mobile) /
  24 px (desktop). Optional header row: title (`--text-lg` 600) + meta on the right, divided by
  a hairline.
- **Table / list.** Always inside a card (never bare on the canvas). Header row on a 3 % ink tint,
  `--text-sm` 500 muted. Cells `--text-sm`, main column `--text-md` 500, padding 12 × 16 px,
  rows ≥ 48 px with hairline dividers, 4 % ink tint on hover. Numbers right-aligned in mono.
  Below 560 px, columns marked optional are hidden.
- **Status badge.** Icon 16 px + word, `--text-sm` 500, padding 4 × 8 px, `--radius-sm`, status
  colour on its soft background. Variants: ok "Funciona", warn, bad "Caída", info "Actualizando",
  neutral "Parada" (muted on a light grey). Never colour alone.

## 10. Empty, loading and error states

A screen is never blank.

- **Empty:** 24 px muted icon, title saying what is (not) there, one sentence about when it will
  fill up, and one action button.
- **Loading:** nothing under 100 ms; inline spinner up to 1 s; beyond that, a skeleton shaped
  like the content (grey bars, gentle pulse, still with reduced motion). Space is reserved so
  nothing jumps when data arrives.
- **Error:** icon in `--color-bad`, a title saying what failed, a sentence saying what it means
  for the user (e.g. "your data was not touched") and a way out ("Retry").

## 11. Technical rules

- **No external resources.** The panel's Content Security Policy only allows `'self'`: no web
  fonts from CDNs, no icon fonts, no remote images or scripts. Fonts are the system stacks above;
  if a custom font is ever added it must be self-hosted (`@fontsource/*` bundled by Vite).
- No inline `<script>` or `style=""` in the app (the CSP would block them). `preview.html` and
  the mockups are design files opened from disk and may use them.
- Theme: `<html data-theme="light|dark">`, set by the app from the saved choice or, if none, the
  system preference. All colours switch through tokens; components never test the theme.
- Every visible text lives in the translation files (es, en). Dates and numbers use the
  locale's format (`1,24 GB` in Spanish, `1.24 GB` in English).

## 12. Added while drawing the mockups (batch 1, approved 2026-11-30)

Parts §9 names but did not draw, built only from existing tokens. Live versions in
[`mockups/`](mockups/index.html), styles in `mockups/styles/<topic>.css`.

- **Tabs** (Detail pages, 1–5 sections). 44 px tall, `--text-sm` 500, muted; selected = text
  colour + 2 px accent underline (`aria-selected`). A count sits beside the label (warn on soft).
- **KPI tile.** L1 card: label (`--text-sm` 500 muted), value (`--text-2xl` 600, proportional
  figures, not mono: standalone numbers), unit (`--text-md` muted), one meta line. Max 5 per row.
- **Line chart.** 2 px accent line; a second series is 1.5 px muted plus a legend. Gridlines are
  solid 1 px `--color-border`; dashed lines mean a limit only ("Total 3,8 GB", "Aviso a 80 °C").
  Axis labels `--text-xs` mono. Hover/tap shows a crosshair, a 10 px marker with a 2 px surface
  ring and an L2 tooltip. Every chart has a table with the same numbers.
- **Dialog.** L3 over the scrim, max 440 px, title + one sentence + field + actions on the right
  (full width under 560 px). Used to ask for the 6-digit code before any app action.
- **App actions.** Restart (primary) and Stop (danger) while running; Start takes Stop's place
  when the app is stopped. All three ask for the 6-digit code first.
- **Log viewer.** Mono `--text-sm`, time + level (word, plus icon for warning and error) +
  message; long lines wrap, newest at the bottom, a Pause button next to "En directo".
- **Narrow tables.** Below 560 px the most useful hidden value moves under the main cell as
  meta (e.g. "1,1 GB de memoria"), so the row keeps name + status only.
- **QR code.** Always dark on light, also in the dark theme (background `--color-text`, modules
  `--color-bg`), because many phone cameras cannot read an inverted code. It is the only component
  that follows the theme on purpose.

## 13. Added while drawing the mockups (batch 2, approved 2026-11-30)

Built only from existing tokens; batch 1 did not change (pixel-compared). Styles in
`mockups/styles/<topic>.css`.

- **Filter chips** (List pages). Under the toolbar: "Filtros activos:" + one chip per active value
  (key muted, value medium, X to remove; 32 px tall, 44 px hit area) + quiet "Quitar todos".
  All filters live behind the single Filtros button.
- **Filtered empty state.** Inside the table frame, header kept: what is (not) there, one sentence,
  secondary "Quitar los filtros" + one quiet action for the likely next step.
- **Day groups** (Línea de tiempo). A header row per day on the 3 % tint, newest first. Each event:
  time (sans, tabular figures), type icon in its colour + sentence + meta; the type also in words
  in its own column (hidden below 560 px).
- **Settings layout.** One section at a time (decided by Arin: no scrolling down one long page).
  The section nav switches the section in place, marks its item (`aria-current`) and keeps it in
  the address (`?section=…`). Nav: a stacked list on top below 1280 px (the viewports "wide" token,
  no new breakpoint), a sticky 200 px rail beside the section from 1280 px. Each section: title,
  one sentence, one card of 56 px rows divided by hairlines. Switches save at once; numbers are
  saved with the section's "Guardar cambios" (disabled until a number changes).
- **Rule row.** Switch row + its numbers below (label above, 44 px mono input, unit after it).
  A rule that is off hides its numbers.
- **AI explanation + note.** Segmented control "Explícamelo simple / Versión técnica" in the card
  head. The person's note sits beside it from 768 px (under it on the phone) in a card with no
  shadow, with the notice "Tu nota no se envía a la IA".
- **Log excerpt.** Mono `--text-sm` block on a 4 % tint with a hairline, wraps long lines.
- **Backup strip.** The uptime strip reused for nights: ok full height, warn and bad at 55 %,
  with a square legend.
- **Toast** drawn as §9 says: bottom, full width on the phone, 400 px bottom-right from 768 px.

## 14. Apps by boxes (v2, approved 2026-12-17)

The Apps screen keeps the **List** pattern; the rows are grouped into one card per box. It is the
contract for block 2 step 5. Mockup: [`mockups/apps.html`](mockups/apps.html), styles in
`mockups/styles/boxes.css`, built only from existing tokens.

- **Page:** heading, subtitle, "Añadir web", search. The search stays in every state and looks in
  name, container, image and box.
- **Box** (`card`): every box is as wide as the page, one under another. Header on the 3 % tint:
  icon, title (`--text-lg`), number of apps, total usage ("340 MB · 3 % CPU") and status badge at
  the far right; below 768 px the number and the usage drop to a second line. No app with data:
  "Sin datos de gasto". The webs box shows no usage at all. A box with `warn` or `bad` takes the
  35 % status border of §3.
- **Box status:** the worst of its apps (bad, warn, ok, asleep, stopped), so a stopped app never
  greys a box that has other apps. Words: "Problema", "Atención", "Todo bien", "Dormida",
  "Parada".
- **Row** (the whole row links to the app): name (`--text-md` 500, accent), "prueba" tag when it
  is a test app, container name (mono `--text-xs`, only if it differs from the name; address for
  webs), then status (icon + word) at the left and memory at the right, chevron. "—" when stopped
  or restarting, "midiendo…" until the first reading, nothing for webs.
- **Columns:** inside each box the apps are equal cells with hairlines: one column below 768 px,
  two from 768 px, three from 1280 px. Every cell keeps the container-name line, hidden when it
  repeats the name, so all cells have the same height.
- **Icons:** shield if any app of the box is a `panel` app; question mark for "Sin clasificar";
  globe for the webs; box for the rest.
- **Order:** boxes with `bad` first, then `warn`, then the rest by title; "Sin clasificar" and
  "Webs fuera del servidor" always last, in that order. Inside a box, apps with problems first,
  then by name.
- **States** (`?state=`): `default`, `nodata`, `error` ("Reintentar"), `empty` (search without
  results, clears the search). `?lang=es|en` translates the screen (the shared menu is not part of
  this mockup).

| Key | es | en |
|---|---|---|
| `apps.box.unclassified` | Sin clasificar | Unclassified |
| `apps.box.webs` | Webs fuera del servidor | Websites outside the server |
| `apps.box.count_one` | {{count}} app | {{count}} app |
| `apps.box.count_other` | {{count}} apps | {{count}} apps |
| `apps.box.spend` | {{memory}} · {{cpu}} % CPU | {{memory}} · {{cpu}} % CPU |
| `apps.box.noSpend` | Sin datos de gasto | No usage data yet |
| `apps.box.measuring` | midiendo… | measuring… |
| `apps.kind.test` | prueba | test |
| `apps.search.placeholder` | Nombre, imagen o caja | Name, image or box |
| `apps.empty.text` | Busca por el nombre, el contenedor, la imagen o la caja, por ejemplo «nube» o «Casa». | Search by name, container, image or box, for example “cloud” or “Casa”. |
| `apps.noData.title` | Aún no hay datos de las apps | No app data yet |
| `apps.noData.text` | Aparecerán aquí en cuanto el servidor mande su primer informe. | It will show up here as soon as the server sends its first report. |
| `appDetail.card.title` | Ficha | App card |
| `appDetail.card.about` | Para qué sirve | What it is for |
| `appDetail.card.noAbout` | Sin descripción | No description |
| `appDetail.card.group` | Caja | Box |
| `appDetail.card.kind` | Tipo | Type |
| `appDetail.card.kinds.real` / `test` / `panel` | Real / Prueba / Pieza de Vigía | Real / Test / Part of Vigía |
| `appDetail.card.repo` | Código | Code |

## 15. Login: the lighthouse (v2, block 4)

Source: `design/mockups/login-faro/` (approved). Code: `apps/web/src/login/` (form, `faro/` scene) and `apps/web/src/styles/faro-*.css`.

- **Own palette, only here.** The sign-in screen does not use the panel tokens. Its colours are `--faro-*` (dark by default, light under `data-theme='light'`) and fade over 0.9 s when the mode changes. They never touch another screen: the page background, `color-scheme` and the fade apply only while the `.faro` element is on the page (`:root:has(.faro)`).
- **The yellow button exists only on this screen.** `Entrar` is a yellow key-cap (`--faro-lamp` face, `--faro-lampedge` base) that sinks 6 px when pressed or busy. The rest of the panel keeps its single accent (§2).
- **The lamp is the theme switch.** A button drawn inside the SVG (`role="button"`, Enter and Space, `aria-label` names the mode it will switch to). It remembers the choice like the old selector did. The language is a plain text button that shows the other language. The hint "Tap the light to change the mode" fades after the first use.
- **Motion:** beam opens once (1.1 s), flicker (0.5 s) and beam turn (1 s) after a flip, colour fade 0.9 s, button sink 0.12 s. With `prefers-reduced-motion: reduce` all of it is off: the mode still changes, at once. Nothing says anything by movement alone.
- **Layout:** under 768 px the form stands on the headland below the lighthouse; from 768 px the scene is behind and the form grows the page, so a notice and three errors never cut it (the page scrolls). One column, 420 px at most.
- **Code field:** six drawn boxes (`aria-hidden`) and one real transparent field on top (`inputMode="numeric"`, `autocomplete="one-time-code"`, `maxLength=6`). The active box shows only with focus inside.
- **Notices** (expired session, wrong data, lock, too many attempts) sit between the title and the fields, on `--faro-field` with `--faro-text`; errors use `--faro-bad`.
- **Measured contrast** (WCAG, both modes): text on the hill 8.3:1 or more, on a field 15:1; error text on the hill 5.4:1 or more, on a field 10:1; field and box borders 3.5:1 or more on the hill; button text on the yellow 11:1.
- **Removed from the old login:** the tagline, the code hint and the "no access" help. Texts: `login.*` in `es.json` and `en.json`.

## 16. Info and help (v2, block 5)

Pattern: **Split Pane** (index and one topic). Mockup: [`mockups/info.html`](mockups/info.html),
styles `mockups/styles/info.css` and `away.css`, texts in `mockups/info/`.

- **Page:** heading "Info", one sentence, then the index and one topic. One topic at a time, never one long page.
- **Index** (two cards, 56 px rows with hairlines): "Pantallas" (the 9 menu screens, icon + name) and "Apps" (name and a one-line purpose). The open topic has the 12 % accent tint. No app data: the Apps card shows `apps.noData` and the screens stay.
- **From 1024 px:** index on the left (260 px, sticky), topic on the right (70 characters at most). With no topic chosen the right side says "Elige un tema".
- **Under 1024 px:** the index is the page; a topic replaces it and starts with "Volver al índice" (quiet button, 44 px).
- **Screen topic:** what it is for, what you see, what you can tap (button name in 500 weight plus one sentence), numbered steps and an example. Button names are the same words as the buttons (`Añadir web`, `Guardar web`, `Reiniciar`).
- **App topic:** name, what it is for, box and type, "Cómo reiniciarla" in 4 numbered steps, and "Abrir nube" (secondary button to the app).
- **Help button "?":** 44 px icon button at the far right of the top bar, name "Ayuda de esta pantalla", opens that screen's topic. It is not shown on Info itself.
- **Away summary (Home):** card under the traffic light, title "Mientras no estabas", two lines in `--text-sm`: incidents with a warn icon ("2 caídas · 1 corte · 3 problemas") and "1 copia hecha"; or "Todo tranquilo" with an ok icon. Each line fits one line from 320 px, so the word is "corte", not "corte de red".
- **States** (`?state=`): Info `default`, `screen`, `app`, `nodata`; Home `away`, `calm` (default shows no summary). `?lang=es|en` translates the shell, Info and the summary.

| Key | es | en |
|---|---|---|
| `info.title` | Info | Info |
| `info.subtitle` | Para qué sirve cada pantalla y cada app, en pocas palabras. | What each screen and each app is for, in a few words. |
| `info.screens` / `info.apps` | Pantallas / Apps | Screens / Apps |
| `info.back` | Volver al índice | Back to the index |
| `info.pick` | Elige un tema | Pick a topic |
| `info.sees` / `touch` / `steps` / `example` | Qué ves / Qué puedes tocar / Paso a paso / Un ejemplo | What you see / What you can tap / Step by step / An example |
| `info.restart` | Cómo reiniciarla | How to restart it |
| `shell.help` | Ayuda de esta pantalla | Help for this screen |
| `shell.language` / `shell.theme` | Idioma / Tema | Language / Theme |
| `away.title` | Mientras no estabas | While you were away |
| `away.calm` | Todo tranquilo | All quiet |
| `away.outages` | {{count}} caídas | {{count}} outages |
| `away.cut` | {{count}} corte | {{count}} cut |
| `away.problems` | {{count}} problemas | {{count}} problems |
| `away.backup` | {{count}} copia hecha | {{count}} backup done |

## 17. Repairer (v2, block 6)

Pattern: **List / Index**, with a one-card summary on top (the plan asks for it; it is one card with three figures, not a row of tiles).
Mockups: [`mockups/repairs.html`](mockups/repairs.html), the buttons in [`mockups/problem-detail.html`](mockups/problem-detail.html), the key in [`mockups/settings.html`](mockups/settings.html).
Styles `mockups/styles/repairs.css`, texts and data in `mockups/repairs/`. Menu entry "Reparador" (`wrench` icon, after Problemas, count "1 pendiente").

- **Page order:** heading and one sentence, "Revisión a fondo" (secondary) in the header; summary card "Últimos 30 días" (Encontrados, Reparados, Tiempo medio); "Esperando tu sí" first (it asks for action), then "Para reparar", then "Historial". From 1024 px the first two sit side by side; below, one column.
- **Summary:** three figures in one card, 12 px labels under 560 px. No repairs yet: 0, 0 and a dash, plus "Aún no hay reparaciones".
- **Waiting card:** one sentence of what Claude proposes ("Reiniciar nube"), "Caduca en 23 h" badge, "Para: <problem>" link, the reason (3 lines, "Ver más" opens the rest), for free-space the estimate ("Liberaría hasta 6,8 GB (41 imágenes)"), then "Aprobar" (primary) and "Descartar". "Aprobar" opens the code dialog like an app action: names the entity ("Aprobar «Reiniciar nube»"), the 6-digit field, "Cancelar" and "Aprobar y reiniciar nube". Dismissing needs no dialog (Claude can propose it again). Expired card: grey badge "Caducó hace 2 h", no "Aprobar".
- **To repair:** one framed list, 56 px rows with hairlines and a chevron; problem name in the link colour, "app · desde cuándo", badge "Para reparar" or "En curso" and Claude's last note if there is one.
- **History:** table in a framed card with search (visible "Buscar" label), pager always shown. Columns "Qué falló", "Qué se hizo", "Cuándo", "Resultado". Under 560 px the middle columns move under the name. Results: "Reparada" (ok), "Volvió" (warn), "Falló: <motivo>" (bad) and "Vigilando" (info, "Quedan 6 días": a repair in its 7-day watch must show somewhere). No Filters control yet: the history has one result column and a few rows.
- **States** (`?state=`): `default`, `empty`, `error` (header stays, one card with "Reintentar"), `approving`, `expired`.
- **Problem buttons:** a card under the header with "Reparar con Claude" (primary, `wrench`), "Copiar texto" and "Dejar para reparar", and one line of help. `touch` (phone): "Dejar para reparar" is primary and the help says Claude does not open from a phone. `queued`: "En Reparador: para reparar" with "Abrir Reparador". `norepo`: the buttons plus the notice "Esta app no tiene repositorio: Claude puede analizarla, pero no cambiar su código."
- **Key (Ajustes → "Reparador", `plug` icon):** no key: one sentence and "Crear llave" (opens the code dialog, then the same flow shows the key once in a code box, "Copiar", "No se volverá a enseñar." and "Ya la he copiado"). With key: "Llave activa", `vgr_AbCd…`, "creada el … · usada hace 2 h" and "Anular" (danger). Revoking asks with a named dialog ("Anular la llave vgr_AbCd?"), "Mantener llave" has the focus. States `key`, `nokey`, `create`, `created`, `revoke`. The sample key in the mockup is made up.
- **Checked** (Playwright, 320 to 1920 px, light and dark, es and en, all states): no sideways scroll, contrast 4.5 or more, 44 px targets in the new parts.

| Key | es | en |
|---|---|---|
| `repairs.title` | Reparador | Repairer |
| `repairs.subtitle` | Lo que Claude propone arreglar y lo que ya arregló. Nada cambia sin tu sí. | What Claude suggests fixing and what it already fixed. Nothing changes without your yes. |
| `repairs.deep` | Revisión a fondo | Deep review |
| `repairs.score` | Últimos 30 días | Last 30 days |
| `repairs.found` / `fixed` / `avg` | Encontrados / Reparados / Tiempo medio | Found / Repaired / Average time |
| `repairs.noneYet` | Aún no hay reparaciones | No repairs yet |
| `repairs.waiting` / `todo` / `history` | Esperando tu sí / Para reparar / Historial | Waiting for your yes / To repair / History |
| `repairs.approve` / `discard` | Aprobar / Descartar | Approve / Dismiss |
| `repairs.more` / `less` | Ver más / Ver menos | Show more / Show less |
| `repairs.expired` | Caducó hace 2 h | Expired 2 h ago |
| `repairs.status.todo` / `doing` | Para reparar / En curso | To repair / In progress |
| `repairs.result.fixed` / `back` / `failed` / `watching` | Reparada / Volvió / Falló / Vigilando | Repaired / Came back / Failed / Watching |
| `repairs.dialog.title` | Aprobar «Reiniciar nube» | Approve “Restart cloud” |
| `repairs.dialog.confirm` | Aprobar y reiniciar nube | Approve and restart cloud |
| `repairs.error.title` / `retry` | No se pudo cargar el Reparador / Reintentar | Could not load the Repairer / Try again |
| `problem.repair.fix` | Reparar con Claude | Repair with Claude |
| `problem.repair.copy` | Copiar texto | Copy text |
| `problem.repair.leave` | Dejar para reparar | Leave for repair |
| `problem.repair.queued` | En Reparador: para reparar | In Repairer: to repair |
| `problem.repair.noRepo` | Esta app no tiene repositorio: Claude puede analizarla, pero no cambiar su código. | This app has no repository: Claude can analyse it, but not change its code. |
| `settings.repairer.title` | Llave del Reparador | Repairer key |
| `settings.repairer.create` / `revoke` | Crear llave / Anular | Create key / Revoke |
| `settings.repairer.shownOnce` | No se volverá a enseñar. | It will not be shown again. |
| `settings.repairer.revokeTitle` | Anular la llave vgr_AbCd | Revoke the key vgr_AbCd |
