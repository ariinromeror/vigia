# V2 · Bloque 7 — Cierre: plan detallado

## En corto (para Arin)

- La demo pública queda bien: dice cuántas apps funcionan, en inglés sale todo en inglés y el Reparador cuenta una historia que cuadra.
- Al pegar el enlace en LinkedIn o WhatsApp sale una imagen con título y descripción.
- Los dos README y los documentos, al día con la versión 2.
- Se mide la memoria otra vez y se prueba el salto desde la versión 1 en una máquina de pruebas.
- Ensayo final y 7 días de espera. Si salen limpios, se publica la versión `v2.0.0`.
- Son 7 pasos. Te necesito en el 3 (el sí a la imagen), en el 4 (leer `README.es.md`), en el 6 (aprobar desde el móvil) y en el 7 (el sí para publicar y mirar la vista previa).

---

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 7» es **una ventana**. Al terminar: comprobación, commit local por ruta, `BITACORA.md`, `docs/aprendizaje/APRENDIZAJE.md` (3 preguntas), «CONTINUAR AQUÍ» con el prompt siguiente y cierre corto. Nunca dos pasos en la misma ventana.
>
> **Quién ejecuta:** Sonnet, esfuerzo alto, todos los pasos (decisión de Arin; manda sobre los modelos del mapa). El plan ya trae las decisiones: si algo no coincide, o una orden falla dos veces, **parar y avisar**; no improvisar.

**Goal:** dejar la v2 enseñable, medida, probada durante 7 días y publicada como `v2.0.0`.

**Architecture:** la demo es la misma web con una red simulada; sus textos inventados pasan a un solo archivo con los dos idiomas y se eligen al responder. La vista previa son etiquetas que solo añade la construcción de la demo. La medición usa el mismo guion que la v1. El salto desde `v1.0.0` se prueba en una máquina virtual con un Tailscale de mentira, sin tocar la red privada. El código del panel real no cambia en este bloque.

**Tech Stack:** TypeScript, React 19, i18next, Vite, Vitest, Playwright, bash, QEMU/KVM. Sin dependencias nuevas.

**Spec:** [2026-12-16-vigia-v2-design.md](../specs/2026-12-16-vigia-v2-design.md), §1 (objetivos), §8 (compartir la demo, demo pública), §13 y §14. Mapa: [2026-12-16-vigia-v2-mapa.md](2026-12-16-vigia-v2-mapa.md), «Bloque 7» y «Reglas para todos los pasos».

## Decisiones del Paso 1

1. **El panel real no cambia.** Solo cambian la demo, su construcción, pruebas, documentos y `tools/vm/`. Así, lo que pasa los 7 días en el servidor (`v2.0.0-beta.6`) es el mismo producto que se publica como `v2.0.0`. Se comprueba en el Paso 6; si un arreglo toca el producto, se ensaya antes de contar los días.
   **Actualización del Paso 2 (con el sí de Arin):** el panel sí cambió. Los avisos `problems-changed` y `timeline-changed` no llegaban a las pantallas y se arregló en `apps/web/src/live/live-client.ts`. En el Paso 6, la Task 6.2 toma el camino de «algo del producto cambió»: se instala la versión de ensayo antes de contar los 7 días, y eso es lo que se publica. La vuelta atrás sigue siendo `v2.0.0-beta.6`.
2. **«Apps funcionando»:** `DemoSocket` trata `apps` como `host`: un envío al momento y otro cada 5 s. Con los datos actuales, Inicio dirá 3 de 5.
3. **La demo habla el idioma de la página.** Hoy los títulos, motivos, resúmenes y grupos salen en español también en inglés. Todos los textos inventados van a `data/texts.ts`, con los dos idiomas. Las funciones de datos reciben `lang` como **último parámetro, `'es'` de serie**: las pruebas y los e2e del panel que ya las usan no cambian.
4. **Cambiar de idioma sin recargar.** Al cambiar, `DemoSocket` manda los mismos avisos que manda el servidor de verdad (`problems-changed`, `timeline-changed` y `apps`) y las pantallas vuelven a pedir sus datos. La auditoría no escucha avisos: cambia al volver a entrar en ella. La nota de un problema se queda en el idioma con el que se abrió la demo, porque la persona puede editarla.
5. **La historia del Reparador cuadra.** Hoy el marcador dice 3 reparados y el historial enseña uno; una reparada sigue abierta; la propuesta es sobre un problema ya resuelto. Se arregla con un problema más (el noveno, reparado hace 7 días) y una prueba que obliga a que cuadre.
6. **Aprobar en la demo sigue sin guardar nada** (decisión del Bloque 6).
7. **La imagen no va en `apps/web/public/`** (cambia lo que dice el mapa): el panel real copia esa carpeta entera. Va en `apps/web/demo-build/share.png` y la emite el complemento de la demo.
8. **Vista previa solo en español.** La demo es una página fija: no puede contestar etiquetas distintas según el enlace sin añadir un programa en Cloudflare. El público es España.
9. **El buscador de fugas deja pasar una sola dirección**, la pública de la demo (`vigia.mimbri.com`), porque las etiquetas necesitan la dirección completa. Cualquier otro nombre del dominio sigue parando la publicación.
10. **La imagen de compartir y la portada de `README.es.md` salen del mismo dibujo**: un sí de Arin para las dos. La portada actual enseña la entrada vieja.
11. **Medición con el mismo método que la v1** (`measure-usage.sh 600 30`, en reposo y con carga). Se deja en 10 minutos a propósito: con otra duración no se podría comparar.
12. **Salto desde la v1 sin Arin y sin la red privada:** la máquina de pruebas usa un `tailscale` de mentira (solo las tres órdenes que Vigía llama) y una llave SSH de usar y tirar. Se prueba con las versiones ya publicadas: `v1.0.0` → `v2.0.0-beta.6` → `v1.0.0` → `v2.0.0-beta.6`.
13. **Hueco encontrado:** quien salta directo de `v1.0.0` a la v2 usa el programa de actualizar viejo, que no instala los dos enchufes del Bloque 6; «repetir la copia» y «liberar espacio» no van hasta correr una orden una vez. Solo está en el ADR 0022. Se comprueba en la máquina y se escribe en `docs/install.md`. No se toca código.
14. **Qué es «sin ruido»:** al acabar los 7 días, ningún problema real abierto (`status = 'open'`, no es de prueba, ni de arranque, ni callado) cuya causa sea ruido. Se miran también los que se abrieron y cerraron en medio.
15. **Entrar por SSH sin llave cargada crea un problema de acceso fallido**, que por diseño nunca se calla. Desde el Paso 6, uno solo rompe la cuenta. Por eso la preparación comprueba la llave **antes** de conectar.
16. **El marcador de versión y el estado de los README** pasan a `v2.0.0` en este bloque; nada se sube hasta el Paso 7, así que no se ve antes de tiempo.

17. **Repaso de datos privados en todo el repositorio**, no solo en lo que cambia este bloque (Task 4.4). El detalle está en la bitácora.

**Fuera de este bloque** (en `docs/IDEAS.md`): un guion que regenere las capturas, vista previa en inglés, y que «Mientras no estabas» puede llegar a tres líneas cuando hay reparaciones (el diseño decía dos).

## Global Constraints

- Rama local `v2/bloque-7-cierre`. Un commit local por paso, sin subir. Un solo commit en `main` al cerrar (Paso 7).
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con el sí de Arin.
- El repositorio es público: ni IP, ni correos, ni nombres de equipos, ni el dominio privado del panel. La dirección de la demo sí es pública. Secretos nunca en el chat ni en el repositorio.
- No se tocan ni se añaden `docs/BITACORA-servidor-antigua.md`, `docs/GUIA-APPS.md` ni `especificaciones-tecnicas-servidor.txt`. Se guarda por ruta, nunca con `git add .`.
- Sin migraciones: `git diff main --stat -- packages/db/drizzle` vacío.
- `git diff main -- apps/api/src/security/headers.ts` vacío en todos los pasos.
- Todo texto visible en español e inglés, salvo la vista previa (decisión 8). Código, commits, ADR y `docs/` técnicos en inglés.
- Archivos de 200 líneas como mucho, una cosa por archivo, prueba junto a lo que prueba.
- Memoria: un solo agente, pruebas por paquete con `--maxWorkers=2`, `free -h` antes de lo pesado y parar si quedan menos de 4 GB. **Con la máquina virtual encendida no se corren pruebas.**
- Vigía entera por debajo de 500 MB.
- Nada nuevo a mitad de camino: las ideas, a `docs/IDEAS.md`.

## Review Focus

1. **Cambiar de idioma con una pantalla abierta:** los títulos cambian sin recargar. → Task 2.2, `demo-socket.test.ts` y `demo-language.spec.ts`.
2. **Pegar un enlace que no es la portada** (`/problems/…`, `?lang=en`): sale la misma vista previa. → Task 3.2, `demo-share.spec.ts`.
3. **Un dominio parecido al de la demo** (`x.vigia.…`, `my-vigia.…`, un correo) no se cuela por la excepción. → Task 3.2, `leak-patterns.test.ts`.
4. **Quien salta de `v1.0.0` a la v2** encuentra dos reparaciones que no van. → Task 5.3 y `docs/install.md`.
5. **Entrar al servidor con la llave SSH sin cargar** durante los 7 días abre un problema. → «Preparación de cada ventana» y Task 7.1.

## Preparación de cada ventana

```bash
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
git switch v2/bloque-7-cierre && git status --short   # solo los tres ajenos
```

Solo en los Pasos 5, 6 y 7 (servidor):

```bash
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"
ssh-add -l >/dev/null || { echo "SIN LLAVE: no conectar; pedir a Arin la orden de la nota final de CONTINUAR AQUÍ"; exit 1; }
VIGIA_SSH=…    # usuario@dirección: está en la nota final de «CONTINUAR AQUÍ»
VIGIA_SUDO=…   # archivo de la clave sudo: está en la misma nota
srv() { ssh -o BatchMode=yes "$VIGIA_SSH" "sudo -S -p '' bash -c $(printf %q "$1")" < "$VIGIA_SUDO"; }
vsql() { srv "docker exec -e PGOPTIONS='-c log_min_messages=panic -c log_min_error_statement=panic' vigia-db-1 psql -U vigia -d vigia -tAc $(printf %q "$1")"; }
```

Las funciones no duran entre llamadas: se definen en cada una.

## Plantilla del prompt de cada paso

```
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V2 · Bloque 7 · Paso N de 7: <nombre>.

Plan: docs/superpowers/plans/2026-12-22-v2-bloque-7-cierre.md. Lee desde «Decisiones del Paso 1» hasta «Cierre común» y el «Paso N de 7» entero. Nada más del plan.
Skill: <la del paso>. Rama v2/bloque-7-cierre.
<línea propia del paso>
Sigue el paso al pie de la letra. Si algo no coincide con el plan o una orden falla dos veces, para y avísame en una frase.

<apartado «SERVIDOR Y SEGURIDAD» copiado de «CONTINUAR AQUÍ»>

CIERRE
Commit local del paso, entrada en BITACORA.md, sección en APRENDIZAJE.md con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso N+1 (esta misma plantilla) y el mismo prompt en el chat. Háblame en español, muy corto y sin jerga. No hagas el paso siguiente. Cierra con: «abre un chat nuevo en esta carpeta y escribe /estado».
```

| Paso | Nombre | Skill | Línea propia |
|---|---|---|---|
| 2 | Demo | `superpowers:test-driven-development` | No hace falta el servidor. |
| 3 | Vista previa al compartir | `frontend-design:frontend-design` | No hace falta el servidor. Enséñame la imagen y espera mi sí antes de guardar. |
| 4 | README y documentos | `superpowers:verification-before-completion` | No hace falta el servidor. Al acabar, pídeme que lea README.es.md. |
| 5 | Medición y salto desde la v1 | `superpowers:verification-before-completion` | En el servidor solo se mide. El salto va en la máquina de pruebas. |
| 6 | Ensayo | `code-review` (medio) y `superpowers:verification-before-completion` | Aquí empiezan los 7 días. Te apruebo desde el móvil. |
| 7 | Cierre | `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion` | Antes de nada mira si han pasado los 7 días. Si no, dime cuánto falta y para. |

**Cómo deshacer un paso:** `git reset --hard <commit del paso anterior>` en la rama. **En el servidor** (solo Pasos 6 y 7): `sudo vigia update v2.0.0-beta.6`; no se pierde nada, porque no hay migraciones.

**Regla de parada (todos los pasos):** parar y avisar en una frase si una prueba que debía salir verde sigue roja tras dos intentos; si un archivo pasa de 200 líneas sin un corte con sentido; si hay que tocar código del panel real para que algo de la demo funcione; si el buscador de fugas encuentra algo; si hay que aflojar una cabecera de seguridad; si quedan menos de 4 GB libres; o si el servidor no vuelve en 3 minutos.

**Cierre común:** `pnpm typecheck`, `NODE_OPTIONS=--max-old-space-size=4096 pnpm lint`, las pruebas de los paquetes tocados (`pnpm --filter <paquete> test -- --maxWorkers=2`), `shellcheck` si se tocó bash y, si cambió la demo, `pnpm --filter @vigia/web build:demo && pnpm e2e:demo`. Si cambiaron datos que usan los e2e del panel, también `pnpm --filter @vigia/web build && pnpm e2e`. Todo en verde antes del commit. Lo que no comparte archivos ni puerto se puede lanzar a la vez (por ejemplo `typecheck` y `shellcheck`); los dos e2e y las pruebas, de uno en uno.

---

## Paso 1 de 7 — Plan detallado

Hecho: mapa, diseño, código de la demo, documentos, instalador y estado del servidor leídos. Sin código de producto.

- [x] Crear la rama `v2/bloque-7-cierre` desde `main` y guardar este plan.
- [ ] Arin dice sí al plan.
- [x] Bitácora, `APRENDIZAJE.md` con 3 preguntas, «CONTINUAR AQUÍ» con el prompt del Paso 2 y commit `docs: plan v2 block 7, closing`.

---

## Paso 2 de 7 — Demo

Skill: `superpowers:test-driven-development` · Depende de: Paso 1 · Arin: nada.

Todo vive en `apps/web/src/demo/` (rutas de abajo relativas a esa carpeta si no se dice otra cosa) y `e2e/demo/`.

### Task 2.1: «Apps funcionando»

**Files:** Modify `demo-socket.ts`, `demo-socket.test.ts`.

- El tema `apps` se comporta como `host`: `{ type: 'apps', data: demoApps(Date.now(), demoLanguage()) }` en el siguiente tic y cada 5 s (el segundo argumento llega con la Task 2.2; aquí, sin él). El temporizador del primer envío pasa de `firstStatusTimer` a `private readonly firstTimers = new Map<string, ReturnType<typeof setTimeout>>()`, uno por tema; `stopFeed` y `close` lo limpian.
- [x] Pruebas primero:
  ```ts
  it('apps sends the containers at once and then every 5 s', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'apps'));
    vi.advanceTimersByTime(5000);
    expect(messages.map((m) => m.type)).toEqual(['apps', 'apps']);
    const first = messages[0];
    expect(first?.type === 'apps' && first.data.apps.filter((a) => a.state === 'running')).toHaveLength(3);
  });
  it('unsubscribing from apps before the first send sends nothing', () => {
    const { socket, messages } = openSocket();
    socket.send(frame('subscribe', 'apps'));
    socket.send(frame('unsubscribe', 'apps'));
    vi.advanceTimersByTime(10_000);
    expect(messages).toEqual([]);
  });
  ```
- [x] La prueba «a topic that is not host or logs makes no messages» pasa a llamarse «a topic with no feed makes no messages» y su lista queda en `['traffic-light', 'problems', 'timeline']`.
- [x] Rojo, código y verde: `pnpm --filter @vigia/web test -- --maxWorkers=2 src/demo/demo-socket.test.ts`. Actualizar el comentario de la clase (hoy dice que calla para todo lo demás).

### Task 2.2: Un idioma por visita

**Files:** Create `data/lang.ts`, `data/texts.ts`, `data/texts.test.ts`, `demo-language.ts`, `demo-language.test.ts`, `routes/localize.ts`, `routes/localize.test.ts`. Modify `data/{ai,apps,audit,noise-rules,problems,repairs,timeline,all-outputs}.ts`, `demo-state.ts`, `demo-state-types.ts`, `main-demo.tsx`, `demo-socket.ts`, `routes/{apps,audit,noise,problems,problem-repair,repairs,timeline}-routes.ts`, `routes/test-support.ts` y las pruebas que toquen.

**Interfaces:**
```ts
// data/lang.ts  (data/ai.ts lo reexporta para no cambiar a quien ya lo importa)
export type DemoLang = 'es' | 'en';

// data/texts.ts: todos los textos inventados que se ven, y nada más
export interface DemoTexts {
  problemTitle: Record<string, string>;   // por id de problema, los 9 (Task 2.3)
  muteReason: string;
  proposedRuleReason: string;
  noteBody: string;
  proposalReason: string;
  restartSummary: (app: string) => string; // 'Reinicio de blog' / 'Restarted blog'
  wholeServer: string;                     // 'todo el servidor' / 'the whole server'
  groups: { home: string; network: string }; // 'Casa','Red' / 'Home','Network'
}
export const DEMO_TEXTS: Record<DemoLang, DemoTexts>;

// demo-language.ts
export const demoLanguage = (): DemoLang;                                  // i18n.resolvedLanguage; lo que no es 'en' es 'es'
export function onDemoLanguageChange(handler: () => void): () => void;     // i18n.on('languageChanged'); devuelve cómo dejar de escuchar

// demo-state-types.ts → DemoState gana:  lang: () => DemoLang;
// demo-state.ts → createDemoState(now, language = 'es', lang: () => DemoLang = () => language)
// main-demo.tsx → createDemoState(Date.now, demoLanguage(), demoLanguage)

// routes/localize.ts
export function localizeProblem(problem: ProblemDetail, lang: DemoLang): ProblemDetail; // título, y mutedReason solo si no es null
export function localizeRule(rule: NoiseRuleView, lang: DemoLang): NoiseRuleView;       // el motivo, por id de regla
```

- Los ids de problema pasan de `data/problems.ts` a `data/problem-ids.ts` si `texts.ts` los necesita (evita un círculo); `problems.ts` los reexporta.
- Firmas nuevas, todas con `lang: DemoLang = 'es'` al final: `demoProblems(now, lang)`, `demoProblemDetail(id, now, lang)`, `demoProblemNote(id, now, lang)`, `demoProposals(now, lang)`, `demoToRepair(now, lang)`, `demoRepairHistory(now, lang)`, `demoTimeline(now, lang)`, `demoAudit(now, lang)`, `demoNoiseRules(now, lang)`, `demoApps(now, lang)`.
- Las rutas pasan `state.lang()`. Las de problemas y reglas localizan lo que sale del estado; el filtro `q` busca en el título **ya localizado**.
- Se queda igual en los dos idiomas: nombres de apps, líneas de registro, `sample` y mensajes de los eventos (un registro no se traduce).
- Títulos en inglés, por orden de id: `High memory in nube` · `The system killed sample-app: out of memory` · `Failed SSH logins` · `The blog cannot send emails` · `The tienda-demo database is slow` · `Load test of sample-app: too many requests` · `A network service was slow to start` · `Missing thumbnails in the blog` · (9.º) `The blog ran out of database connections`. En español se quedan los de hoy, y el 9.º es `El blog se quedó sin conexiones con su base de datos`.
- Motivos: `Missing thumbnails are rebuilt on their own` · `Normal notice while the cache is cold`. Nota en español: `Pasó después de subir las fotos del viaje.\nReinicié nube y puse preview_concurrency_all en 2.` (la inglesa ya existe).
- `DemoSocket`: guarda los temas suscritos en un `Set`; al cambiar el idioma manda `apps`, `{ type: 'problems-changed' }` o `{ type: 'timeline-changed' }`, solo de los suscritos y solo si está abierto. `close()` deja de escuchar.
- [x] Pruebas primero:
  - `texts.test.ts`: los dos idiomas tienen los mismos ids de problema, que son exactamente `DEMO_PROBLEM_IDS`; ningún texto vacío; ningún título es igual en los dos idiomas.
  - `problems.test.ts`, `repairs`, `timeline.test.ts`, `audit.test.ts`: sin `lang` sale el texto de siempre; con `'en'`, el inglés.
  - `localize.test.ts`: un problema marcado como resuelto conserva su estado y cambia solo el título; `mutedReason: null` sigue `null`.
  - `problems-routes.test.ts`: con `lang` en inglés, `GET /api/problems?q=slow` encuentra 1 y `?q=lenta` encuentra 0.
  - `demo-socket.test.ts`: suscrito a `problems`, `applyLanguage('en')` manda un `problems-changed`; sin suscribirse, nada; después de `close()`, nada. Devolver el idioma a `es` en `afterEach`.
  - `all-outputs.ts` incluye las dos versiones de todo, para que `clean-strings`, `addresses` y `schemas` repasen también el inglés.
- [x] Rojo, código y verde con `pnpm --filter @vigia/web test -- --maxWorkers=2 src/demo`.

### Task 2.3: Una historia que cuadra

**Files:** Modify `data/problems.ts`, `data/repairs.ts`, `data/ai.ts`, `data/visit.ts`, `data/audit.ts`, `routes/problem-repair-routes.ts` y sus pruebas. Create `data/repairs-story.test.ts`. Modify `e2e/repairs.spec.ts` y `e2e/demo/demo-actions.spec.ts` (`sample-app` → `blog` al aprobar).

La historia:

| Problema | Estado | En el Reparador |
|---|---|---|
| 4.º, correos del blog | abierto | **Esperando tu sí:** reiniciar `blog` (`manageable`) |
| 5.º, base de datos de tienda-demo | abierto | **Para reparar** |
| 1.º, memoria en nube | abierto, reabierto hace 1 h | Historial: **Volvió.** Aplicado hace 150 h, cerrado hace 1 h |
| 2.º, sample-app sin memoria | resuelto hace 2,5 h | Historial: **Vigilando.** Aplicado hace 2,5 h |
| 9.º, conexiones del blog (nuevo) | resuelto | Historial: **Reparada.** Aplicado hace 7 días y 3 h, cerrado hace 3 h |

- Problema 9: id `…000000000009`, `app-error`, `apps: ['blog']`, `status: 'resolved'`, `count: 6`, `lastSeen` justo antes de aplicar, `firstSeen` 130 minutos antes de aplicar, `resolvedAt` al aplicar; `sample` `ERROR too many connections for role "blog"`; un evento, y su explicación en los dos idiomas en `ai.ts` (sencilla: «El blog abrió más conexiones con su base de datos de las que caben y dejó de responder.» / «The blog opened more connections to its database than fit and stopped answering.»).
- Problema 1: `resolvedAt` pasa de 200 a 150 h y su nota de 199 a 149 h.
- Marcador: `{ found: 6, repaired: 1, meanMs: 130 * 60_000 }` (6 problemas reales, 1 reparado).
- Motivo de la propuesta: es `El blog no consigue enviar correos desde hace 2 horas: perdió la conexión con el servidor de correo. Reiniciarlo la abre otra vez y no borra nada.` / en `The blog has not been able to send emails for 2 hours: it lost its connection to the mail server. Restarting it opens it again and deletes nothing.`
- `demoVisit`: `repaired: 1, cameBack: 1`. La línea «resuelto» de la auditoría pasa a hace 2,5 h y se reordena.
- `GET /api/problems/:id/repair` mira «para reparar» **y** la propuesta en espera: para el 4.º contesta una reparación en `waiting`. Se construye en `data/repairs.ts` con `demoWaitingRepair(now, lang): RepairView` (`id` igual al `repairId` de la propuesta).
- [x] `repairs-story.test.ts` primero, con estas comprobaciones: `scoreboard.repaired` = reparadas del historial; `scoreboard.found` = problemas con `scope: 'real'`; `meanMs` = aplicado − `firstSeen` de la reparada; la propuesta es de un problema abierto y su app es `manageable` en `demoApps`; lo que está en «para reparar» está abierto; una reparada o vigilada no se vio más de 2 minutos después de aplicarse; una «Volvió» se vio después de aplicarse y dentro de los 7 días; una reparada se cerró 7 días o más después de aplicarse; `demoVisit` cuenta las cerradas dentro de su hueco.
- [x] Ajustar solo lo que cambia por la historia: total de reales 5 → 6 en `problems-routes.test.ts`; `problem-repair-routes.test.ts` (5.º en `to-repair`, 4.º en `waiting`); «vistos en 24 h» vale para todos menos el 9.º. `problems open = 3` no cambia: si cambia, es un error.
- [x] `grep -rn "sample-app" e2e/repairs.spec.ts e2e/demo` para no dejar ninguno viejo.

### Task 2.4: Todas las pantallas, sin salir de la demo

**Files:** Create `e2e/demo/support/demo-paths.ts`, `e2e/demo/demo-language.spec.ts`. Modify `e2e/demo/demo-no-network.spec.ts`, `demo-screens.spec.ts`, `demo-actions.spec.ts`, `web-calls.ts`.

- `demo-paths.ts` exporta `DEMO_SCREENS: { name: string; path: string }[]` y lo usan los dos primeros: `/`, `/server`, `/apps`, `/apps/nube`, `/problems`, `/problems/00000000-0000-4000-8000-000000000001`, `/repairs`, `/timeline`, `/alerts`, `/backups`, `/audit`, `/settings`, `/info`, `/info/screen/apps`, `/info/app/nube`.
- [x] `demo-no-network`: en cada pantalla, además de lo de hoy, `expect(page.locator('a[href^="claude-cli:"]')).toHaveCount(0)`.
- [x] `demo-actions`: en `/problems/…0002` no hay botones de reparar (resuelto); en `/problems/…0001`, pulsar `problemDetail.repair.fix` deja la misma dirección, no abre ninguna página nueva (`context.pages()` = 1) y enseña el aviso de la demo (la clave la usa `demoOpen` en `repairs/use-command-copy.ts`).
- [x] `demo-actions`: en Inicio, la casilla `home.kpi.apps` enseña `3` y `home.kpi.appsOf` con total 5; `home.kpi.appsNone` no sale.
- [x] `demo-language.spec.ts`: (a) en los proyectos `-en`, el texto de `/problems`, `/repairs`, `/timeline`, `/audit`, `/apps`, `/settings` y `/problems/…0008` no contiene ningún texto de `DEMO_TEXTS.es`; en los `-es`, ninguno de `DEMO_TEXTS.en` (importados de `apps/web/src/demo/data/texts.ts`; se saltan `groups`, que son palabras sueltas); (b) en `desktop-es` y `desktop-en`, con `/problems` abierta, cambiar el idioma en el aviso de la demo cambia el primer título sin recargar.
- [x] `web-calls.ts`: añadir lo que falta y comprobarlo con `grep -rn "apiFetch(" apps/web/src` (sin `demo/` ni pruebas): `GET /api/noise-rules`, `POST /api/noise-rules/approve`, `POST /api/noise-rules/some-id/reject`, `DELETE /api/noise-rules/some-id`, `GET` y `POST /api/problems/<id>/repair`, `GET` y `POST /api/settings/repairer-keys`, `DELETE /api/settings/repairer-keys/some-id`. `demo-fetch-routes.test.ts` en verde.
- [x] Mirar con los ojos las capturas de `test-results/demo-screens/` en `mobile-es` y `desktop-en`, claro y oscuro: Inicio, Problemas, Reparador, Apps.
- [x] Cierre común, con los dos e2e (los datos los comparten). Commit `feat(demo): running apps, page language and a repairer story that adds up`.

---

## Paso 3 de 7 — Vista previa al compartir

Skill: `frontend-design:frontend-design` · Depende de: Paso 2 · Arin: **aprobar la imagen.**

### Task 3.1: El dibujo

**Files:** Create `design/mockups/share/{index.html,share.css,share.js}`, `apps/web/demo-build/share.png`. Modify `docs/img/portada.png`.

- Una página con `?format=share` (1200×630) y `?format=cover` (2560×1040, dibujada a 1280×520 con escala 2). Reutiliza el faro de noche de `design/mockups/login-faro/` y los colores de `design/tokens.css`; sin tipografías ni imágenes de fuera.
- Textos exactos: `Vigía` y `Cuida un servidor de casa sin abrir ni un puerto a internet`. En `share`, además, `Demo con datos inventados`. Nada más: ni direcciones, ni capturas, ni nombres.
- Lo importante, a 80 px o más de cada borde (las apps recortan). El texto más pequeño, de 32 px o más: en el móvil se ve a un tercio.
- [ ] Capturar con Playwright desde un guion en la carpeta temporal de la sesión, fuera del repositorio.
- [ ] Comprobar: `file apps/web/demo-build/share.png` dice 1200 x 630 y pesa 300 KB o menos; `docs/img/portada.png`, 2560 x 1040. Si pesa más, reducir colores; nunca el tamaño.
- [ ] Mirarla a tamaño real y a 400 px de ancho. **Enseñarla a Arin y esperar su sí.** Sin sí, no hay commit.

### Task 3.2: Las etiquetas

**Files:** Create `apps/web/demo-build/share-tags.ts`, `share-tags.test.ts`, `e2e/demo/demo-share.spec.ts`. Modify `apps/web/demo-build/{demo-plugin.ts,demo-plugin.test.ts,demo-real-build.test.ts,leak-patterns.ts,leak-patterns.test.ts,check-demo-build.test.ts}`, `docs/adr/0013-public-demo.md`.

**Interfaces:**
```ts
export const SHARE_IMAGE_FILE = 'share.png';
export const SHARE = {
  url: 'https://vigia.mimbri.com/',
  title: 'Vigía, un panel que cuida un servidor de casa',
  description: 'Vigila el servidor, explica sus errores con palabras sencillas y avisa al móvil. Demo con datos inventados.',
  imageAlt: 'Un faro de noche y el nombre Vigía',
} as const;
export function shareTags(): string; // las líneas <meta>, listas para poner antes de </head>
```

- Etiquetas: `description`; `og:type` `website`; `og:site_name` `Vigía`; `og:locale` `es_ES`; `og:url`; `og:title`; `og:description`; `og:image` = `https://vigia.mimbri.com/share.png`; `og:image:type` `image/png`; `og:image:width` `1200`; `og:image:height` `630`; `og:image:alt`; `twitter:card` `summary_large_image`. Las `og:*` con `property`, el resto con `name`.
- `demoBuildPlugin`: `transformIndexHtml` las mete antes de `</head>`; `generateBundle` emite `share.png` leyéndola de `demo-build/`. `DEMO_PUBLIC_FILES` no cambia (son los de `public/`).
- `leak-patterns.ts`, `mimbri-domain`: `/(?<!(?<![\w.@-])vigia\.)mimbri\.com/gi`, con una línea que diga por qué.
- [ ] Pruebas primero:
  - `leak-patterns.test.ts`, `mimbri-domain`: hits `['https://panel.mimbri.com/x', 'mimbri.com', 'x.vigia.mimbri.com', 'my-vigia.mimbri.com', 'a@vigia.mimbri.com']`; misses `['https://vigia.mimbri.com/share.png', 'vigia.mimbri.com', 'mimbri-fan.org', 'example.com']`.
  - `check-demo-build.test.ts`: el caso de `.webmanifest` usa `panel.mimbri.com` (nombre inventado).
  - `share-tags.test.ts`: cada etiqueta sale una sola vez, con su valor; `share.png` mide 1200×630 (leer ancho y alto de los bytes 16 a 23 del PNG) y pesa 300 KB o menos; título de 60 letras o menos y descripción de 160 o menos.
  - `demo-plugin.test.ts`: emite también `share.png`; `apps/web/index.html` (el del panel real) no contiene `og:` ni `twitter:`, y `apps/web/public/share.png` no existe.
  - `demo-real-build.test.ts`: el `index.html` construido trae `og:image` con la dirección completa, sin que Vite la cambie.
  - `demo-share.spec.ts` (solo `desktop-es`): pedir `/`, `/?lang=en` y `/problems/00000000-0000-4000-8000-000000000001` con `request.get` da 200 y el mismo `og:image` en los tres; `/share.png` da 200 y `image/png`.
- [ ] Rojo, código y verde: `pnpm --filter @vigia/web test -- --maxWorkers=2 demo-build`.
- [ ] Panel real sin rastro: `pnpm --filter @vigia/web build`, y `grep -c "og:" apps/web/dist/index.html` da 0 y `ls apps/web/dist/share.png` falla.
- [ ] Demo limpia: `pnpm --filter @vigia/web build:demo` → `DEMO_CHECK_OK`, y otra vez con los patrones privados: `node apps/web/demo-build/check-demo-build.ts apps/web/dist-demo --extra ~/privado/home_lab/demo-leak-extra.txt` → OK.
- [ ] ADR 0013: un punto nuevo en «Decisions» (link preview: tags and image added by the demo build only; Spanish only because the page is static; the leak check allows exactly the demo's own host).
- [ ] Cierre común. Commit `feat(demo): link preview with image, title and description`.

---

## Paso 4 de 7 — README y documentos

Skill: `superpowers:verification-before-completion` · Depende de: Pasos 2 y 3 · Arin: **leer `README.es.md`.**

### Task 4.1: Capturas

**Files:** Modify las 8 de `docs/img/readme/{es,en}-{home,problem}-{desktop-light,mobile-dark}.png`. Create `docs/img/readme/{es,en}-repairs-desktop-light.png`.

- [ ] De la demo construida aquí (`pnpm --filter @vigia/web preview:demo`, puerto 4174), con un guion en la carpeta temporal: 1280×800 claro y 375×812 oscuro, `?lang=` según el archivo, problema `…0001`, pantalla `/repairs`. Esperar a que «Apps funcionando» tenga número. Parar el servidor al acabar (solo el que se lanzó).
- [ ] Mirarlas una a una: idioma correcto, sin «sin datos» y sin nada cortado.

### Task 4.2: Los README

**Files:** Modify `README.md`, `README.es.md`. Los dos dicen lo mismo, con el mismo orden.

- [ ] Insignia de versión `v2.0.0` y párrafo de arriba con lo nuevo: Claude propone la reparación y el dueño la aprueba con su código. Decirlo tal cual es: **Claude no puede aprobar nada**.
- [ ] «Así se ve»: capturas nuevas y una fila con el Reparador.
- [ ] Un apartado corto «Reparar con Claude» / «Repair with Claude» tras el esquema: un clic abre Claude Code con el número del problema; el informe llega por una llave que solo lee y propone; hay cinco reparaciones cerradas (reiniciar, parar, arrancar, repetir la copia y liberar espacio); el dueño aprueba con su código; Vigía vigila 7 días. Enlaces a los ADR 0020, 0021 y 0022.
- [ ] Esquema: añadir Claude Code en el ordenador del dueño → Caddy, «llave que lee y propone».
- [ ] Tabla de decisiones: filas 0018 a 0022. Leer el título de cada ADR y resumirlo en una frase; no inventar.
- [ ] Entrada con cara o huella: una frase en el párrafo de seguridad o en la fila del ADR 0018.
- [ ] Cifras: la fila de pruebas pasa a **2.802** en 468 archivos y **153** del instalador, «hechas el 2026-12-22»; se repasa en el Paso 7. **Memoria y CPU no se tocan aquí** (Paso 5). Las de Lynis y las 34 comprobaciones no se han repetido: se quedan con su fecha.
- [ ] Carpetas: añadir `tools/reparar`.
- [ ] El párrafo «Estado» se queda para el Paso 7 (su documento aún no existe).

### Task 4.3: Los documentos

**Files:** Modify `docs/install.md`, `docs/DESPLIEGUE.md`, `docs/seguridad/modelo-amenazas.md`.

- [ ] `install.md`: en «Updating», un punto en «Coming from or going back to v1.0.0» con la orden de los enchufes (decisión 13), que el Paso 5 comprueba:
  > The `vigia update` of v1.0.0 (and of the betas before v2.0.0-beta.6) does not know the two host sockets that the repairs "repeat the backup" and "free space" use. After that first update, run once `sudo bash /opt/vigia/releases/<version>/host/repairs/install-repairs.sh`. Later updates do it by themselves.
- [ ] `install.md`: seguir la guía con los ojos de quien empieza y corregir lo que ya no sea así: el asistente, la entrada con cara o huella y la llave del Reparador (que existe, que es opcional y dónde se crea).
- [ ] `DESPLIEGUE.md`: los ejemplos de etiqueta con `v2.0.0`; lo que diga de `This server` se deja si sigue siendo verdad.
- [ ] `modelo-amenazas.md`: cabecera «Updated for v2.0.0»; «seven fixed operations» → **eleven**, contadas en `OpName` de `packages/shared/src/gatekeeper-ops.ts`; repasar **cada fila** de «Open points at a glance» contra lo hecho en los bloques 1 a 6; en «Public demo», una fila para la vista previa y la excepción del buscador. Cada fila nueva o cambiada, comprobada en el código antes de escribirla. Lo que solo se pueda comprobar en el servidor conserva su fecha.
- [ ] ADR 0001 a 0022: `grep -L "^## Decision" docs/adr/*.md` y leer los que un bloque posterior haya cambiado; solo se añade una línea «Updated by ADR 00NN» donde falte. No se reescriben.

### Task 4.4: Repaso de datos privados

**Files:** Modify los archivos con seguimiento que salgan en la búsqueda (la lista está en la bitácora, entrada del Paso 1 del Bloque 7).

- Los dos valores (dirección privada del servidor y nombre privado del panel) se leen de «CONTINUAR AQUÍ» en `BITACORA.md`, se guardan en variables y **no se escriben en el plan, en el commit ni en el chat**.
- [ ] Buscar: `git grep -lF -e "$IP_PRIVADA" -e "$PANEL_PRIVADO"`. En código, pruebas y guiones: `100.64.0.7` y `panel.mimbri.com`. En documentos: `<server-tailscale-ip>` y `<panel-domain>`.
- [ ] Leer cada cambio antes de guardarlo: en una orden de ejemplo tiene que seguir entendiéndose. Las pruebas que usan la dirección como cebo siguen probando lo mismo.
- [ ] La misma búsqueda da 0 archivos. `pnpm --filter @vigia/web test -- --maxWorkers=2 demo-build` y `shellcheck infra/compose/*.sh` en verde.

### Task 4.5: Comprobar

- [ ] Enlaces: guion en la carpeta temporal que lee `README.md`, `README.es.md` y `docs/**/*.md` (sin `superpowers/`, `aprendizaje/` ni los tres ajenos), y comprueba que existe cada archivo y ancla enlazados y que cada dirección `https://` contesta 200 (se saltan las de ejemplo). Cero rotos; los que fallen por bloqueo a robots se miran a mano y se apuntan.
- [ ] Cada cifra de los README tiene un enlace o una fecha al lado.
- [ ] Privado: `git diff main -- README.md README.es.md docs | grep "^+"` sin IP privadas o de Tailscale, `ts.net`, correos ni nada de `~/privado/home_lab/demo-leak-extra.txt` (`grep -nEf`; enseñar solo el número de coincidencias, nunca el texto). `gitleaks` sin fugas.
- [ ] Cierre común. Commit `docs: readmes, screenshots, install guide and threat model for v2`.
- [ ] Pedir a Arin en una frase que lea `README.es.md`. Lo que quiera cambiar se cambia aquí o al empezar el Paso 5; no frena el cierre.

---

## Paso 5 de 7 — Medición y salto desde la v1

Skill: `superpowers:verification-before-completion` · Depende de: Paso 1 (y del 4 por los README) · Arin: nada.

La medición (en el servidor) y la máquina de pruebas (en este ordenador) no se estorban: lanzar la medición en segundo plano y preparar la máquina mientras.

### Task 5.1: Memoria antes y después

**Files:** Modify `docs/medicion/consumo.md`, `README.md`, `README.es.md` (filas de memoria y CPU).

- [ ] Antes: contenedores sanos, nada corriendo a mano, y la copia de la noche lejos. `scp infra/compose/measure-usage.sh` a `~/vigia-compose/` si la del servidor es distinta (`sha256sum`).
- [ ] Reposo: `srv "bash /home/<usuario>/vigia-compose/measure-usage.sh 600 30"`.
- [ ] Con carga, al acabar la de reposo: el simulador a la vez que la medición.
  ```bash
  srv "docker compose --project-directory /opt/vigia -f /opt/vigia/docker-compose.yml --env-file /opt/vigia/.env --profile sim run --rm traffic-sim node tools/traffic-sim/src/main.ts normal --target http://sample-app:8080 --duration 660"
  ```
  Debe decir `failed=0`. Solo el escenario `normal`: los demás crean problemas.
- [ ] `consumo.md`: la tabla nueva primero, con fecha y `v2.0.0-beta.6`; la de la v1 se conserva debajo como «before». Una tabla corta «v1 → v2» (media y pico, reposo y carga) y una frase que diga por qué sube, solo si se ve en los contenedores.
- [ ] Pasar las cifras a los README. **Si el pico con carga llega a 500 MB: parar y avisar.**
- [ ] Mirar que la medición no dejó problemas nuevos (la consulta de la Task 6.3).

### Task 5.2: Un Tailscale de mentira

**Files:** Create `tools/vm/tailscale-stand-in.sh`. Modify `tools/vm/README.md`.

- Se instala en la máquina como `/usr/local/bin/tailscale`. Contesta solo lo que Vigía llama y nada más:

| Orden | Respuesta |
|---|---|
| `ip -4` | `100.64.0.10` |
| `status --json` | JSON con `BackendState: "Running"`, `CertDomains: ["panel.example.test"]`, `Self` y `Peer: {}` |
| `cert --cert-file A --key-file B DOMINIO` | certificado propio de `openssl` para ese dominio (`subjectAltName`), 30 días, en A y B |
| cualquier otra | `TS_STAND_IN_UNKNOWN: <orden>` por la salida de error y código 2 |

- `tailscale-stand-in.sh install` (como root) crea la interfaz `tailscale0` de tipo `dummy` con `100.64.0.10/32` por una unidad de systemd, para que siga tras reiniciar, y se copia a su sitio. Cabecera: solo para la máquina de pruebas, nunca en un servidor.
- [ ] `shellcheck tools/vm/*.sh` limpio. `README.md` de `tools/vm`: apartado «Without a tailnet» con las órdenes de la Task 5.3.

### Task 5.3: El salto

Todo en `~/.cache/vigia-vm-salto` (carpeta nueva; **no usar `--fresh` en `~/.cache/vigia-vm`**, que es la máquina de antes).

- [ ] Llave de usar y tirar y máquina nueva:
  ```bash
  export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-salto"; mkdir -p "$VIGIA_VM_DIR"
  cp -n "$HOME/.cache/vigia-vm/"*.img "$VIGIA_VM_DIR/"
  ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
  export VIGIA_VM_KEY="$VIGIA_VM_DIR/key.pub"
  export SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock"; ssh-agent -a "$SSH_AUTH_SOCK" >/dev/null; ssh-add -q "$VIGIA_VM_DIR/key"
  free -h && tools/vm/start-test-vm.sh
  ```
  `SSH_AUTH_SOCK` cambia: en esa misma terminal no se entra al servidor.
- [ ] Dentro: Docker con las órdenes de `docs/install.md` §1, el Tailscale de mentira (`install`) y comprobar `tailscale ip -4`.
- [ ] Instalar `v1.0.0` publicada, contestando sola la confirmación de la clave de copias (los últimos 4 caracteres). En un guion dentro de la máquina:
  ```bash
  curl -fsSLO https://github.com/ariinromeror/vigia/releases/download/v1.0.0/install.sh
  coproc INST { sudo VIGIA_TLS_MODE=tailscale bash install.sh --version v1.0.0 2>&1; }
  pid=$INST_PID; out=${INST[0]}; in=${INST[1]}
  while IFS= read -r -u "$out" line; do
    if [[ "$line" =~ AGE-SECRET-KEY-[A-Z0-9]+ ]]; then printf '%s\n' "${BASH_REMATCH[0]: -4}" >&"$in"; line='  (backup key hidden)'; fi
    printf '%s\n' "$line"
  done
  wait "$pid"
  ```
  Esperado: sale la dirección `https://panel.example.test` y el código de instalación.
- [ ] Crear el usuario con el asistente real: guion de Playwright en la carpeta temporal, con el recorrido de `git show v1.0.0:e2e/setup.spec.ts` (saltando IA, avisos y vigilante). Túnel `ssh -p 2222 -L 8443:100.64.0.10:443 tester@127.0.0.1`; Chromium con `--host-resolver-rules=MAP panel.example.test:443 127.0.0.1:8443` e `ignoreHTTPSErrors`. Guardar en la carpeta temporal el usuario, la contraseña inventada y el secreto del código.
- [ ] Datos de la v1: 5 llamadas a `/chaos/error` y 5 a `/chaos/db` desde el contenedor de la API (`fetch('http://sample-app:8080/…')`) para que haya problemas de verdad; esperar a que `host_metric_minutes` tenga 3 filas o más; y las filas de medidas y auditoría de `V1_DATA` (`packages/db/src/upgrade-from-v1.test.ts`), sin su usuario ni su sesión.
- [ ] Guardar T0 y la foto: recuento de `users`, `problems`, `error_events`, `host_metric_minutes`, `app_metric_minutes` y `audit_log`, y una huella de lo anterior a T0:
  ```sql
  select md5(string_agg(id::text || title || first_seen::text, ',' order by id)) from problems where first_seen < 'T0';
  select md5(string_agg(id::text || username || password_hash, ',' order by id)) from users;
  ```
- [ ] **Ida:** `sudo vigia update v2.0.0-beta.6` → `Vigia is now on v2.0.0-beta.6`; contenedores sanos; `/api/health` 200; 19 migraciones; huellas iguales; recuentos iguales o mayores; entrar con el usuario de la v1.
- [ ] **El hueco:** `systemctl is-active vigia-backup-now.socket vigia-images-in-use.socket` da `inactive`. Correr la orden de `install.md` → `active` los dos. Si ya estaban activos o la orden falla, corregir `install.md` con lo que pase de verdad.
- [ ] **Vuelta:** `sudo vigia update v1.0.0` → sana, huellas iguales, se entra con el mismo usuario.
- [ ] **Ida otra vez:** `sudo vigia update v2.0.0-beta.6` → lo mismo.
- [ ] `docs/medicion/consumo.md` no lleva esto; se apunta en `docs/install.md`, junto a lo de `v1.0.0`: «Tested on 2026-…: v1.0.0 → v2.0.0-beta.6 → v1.0.0 → v2.0.0-beta.6 on a clean Ubuntu 26.04 machine, data kept».
- [ ] Apagar (`tools/vm/start-test-vm.sh stop`), parar el agente de llaves de esa carpeta y borrar `~/.cache/vigia-vm-salto` (la creó este paso). `~/.cache/vigia-vm` no se toca.
- [ ] Cierre común. Commit `docs: v2 memory figures and tested jump from v1.0.0`.

---

## Paso 6 de 7 — Ensayo

Skill: `code-review` (nivel medio) y `superpowers:verification-before-completion` · Depende de: Pasos 3, 4 y 5 · Arin: **aprobar desde el móvil.**

### Task 6.1: Revisar y probar todo

- [ ] `code-review` medio sobre `main..v2/bloque-7-cierre`. Lo importante se arregla con prueba primero; lo demás, a `docs/IDEAS.md` con su motivo.
- [ ] Sin agentes ni máquina virtual y con `free -h` ≥ 4 GB: `pnpm typecheck`, lint, suite completa con cobertura, `bats infra/install/tests infra/compose/tests`, `infra/compose/test-compose.sh`, `shellcheck` como en CI, `pnpm e2e`, `pnpm e2e:demo`, `pnpm audit --audit-level high`. Apuntar los números de pruebas: los usa el Paso 7.

### Task 6.2: ¿Es el mismo producto que ya corre?

- [ ] `git diff --stat v2.0.0-beta.6 -- apps packages infra ':!apps/web/src/demo' ':!apps/web/demo-build'` → vacío. Construir la web real en la rama y en `v2.0.0-beta.6` (un `git worktree` en la carpeta temporal, con `pnpm install --frozen-lockfile --offline`, que se quita al acabar) y comparar `sha256sum` de `apps/web/dist` → iguales.
- [ ] **Si es igual:** no se instala nada; el servidor sigue en `v2.0.0-beta.6`.
- [ ] **Si algo del producto cambió:** copia de seguridad del servidor (`systemctl start vigia-backup.service`, resultado `success`), ensayo con `rehearse.sh` y `vigia update --bundle` (`docs/DESPLIEGUE.md`), vuelta a `v2.0.0-beta.6` y otra vez la de ensayo, con los recuentos iguales. Y se repite la Task 5.3 si cambió algo de `infra/install` o `packages/db`.

### Task 6.3: Empezar de cero

- [ ] Lista de problemas reales abiertos:
  ```sql
  select id, kind, apps, count, first_seen, last_seen, left(title, 80) from problems
  where status = 'open' and not is_test and not startup_only and muted_by is null order by last_seen desc;
  ```
  El 2026-12-22 había 3, los tres restos de ensayos (detalle en la bitácora). Buscar la causa de cada uno. Los que estén arreglados o sean de un ensayo se **resuelven** (no se borran) con la orden de consola, con su motivo: `docker exec -i vigia-api-1 node apps/api/src/cli/problems-cli.ts close-problems` y el JSON `{ "close": [{ "id", "as": "resolved", "reason" }] }` por la entrada estándar. **Uno con causa viva se arregla primero**; si pide cambiar el producto, parar y avisar.
- [ ] La consulta da 0 filas y el panel enseña 0 problemas.

### Task 6.4: El recorrido

- [ ] Copia de seguridad del servidor en `success`. Anotar recuentos.
- [ ] La app de prueba pasa a `real` con un archivo aparte, sin tocar el compose instalado. Se quita antes de crearla para que no queden fichas con nombres temporales:
  ```bash
  printf 'services:\n  sample-app:\n    labels:\n      vigia.kind: real\n' > /tmp/vigia-ensayo-real.yml     # en el servidor
  DC="docker compose --project-directory /opt/vigia -f /opt/vigia/docker-compose.yml --env-file /opt/vigia/.env"
  $DC rm -sf sample-app && $DC -f /tmp/vigia-ensayo-real.yml up -d --no-deps sample-app
  ```
  Comprobar en `app_cards` que `vigia-sample-app-1` está en `real`.
- [ ] Provocar el fallo: 3 llamadas a `http://sample-app:8080/chaos/error` desde `vigia-api-1`. Sale un problema real en el panel. **Desde aquí, ninguna llamada más a `/chaos/*`:** el mismo texto otra vez contaría como «volvió».
- [ ] Skill `reparar`: `/reparar problema <id>` (con `xdg-open` y el enlace del botón, o Arin con un clic y Enter) → informe → propuesta «reiniciar».
- [ ] **Arin aprueba desde el móvil con su código.** Pedírselo en una frase.
- [ ] La reparación queda en `watching` con `applied_at`. Si el problema sigue abierto, marcarlo como resuelto: ya está arreglado.
- [ ] Devolver la ficha: `$DC rm -sf sample-app && $DC up -d --no-deps sample-app`; `vigia-sample-app-1` en `test`; borrar `/tmp/vigia-ensayo-real.yml`.
- [ ] Esperar 15 minutos y repetir la consulta de la Task 6.3: 0 filas.

### Task 6.5: La cuenta

- [ ] Apuntar en la bitácora y en «CONTINUAR AQUÍ»: id de la reparación, `applied_at`, y **el día y la hora en que se cumplen los 7 días** (`applied_at` + 7 días, en hora de España).
- [ ] Reglas de esos 7 días, también en «CONTINUAR AQUÍ»: no actualizar Vigía, no llamar a `/chaos/*`, no entrar por SSH sin comprobar antes la llave, no hacer otros ensayos en el servidor. Usar el panel con normalidad.
- [ ] Cierre común. Commit de los arreglos `fix: …` si los hubo y `docs: block 7 rehearsal notes`. A Arin: qué día puede abrir el Paso 7.

---

## Paso 7 de 7 — Cierre

Skill: `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion` · Depende de: Paso 6 y de los 7 días · Arin: **dar el sí para publicar y mirar la vista previa.**

### Task 7.1: ¿Han pasado los 7 días, y limpios?

- [ ] Primero la llave SSH (preparación). Después:
  ```sql
  select state, fail_reason, applied_at, closed_at from repairs where id = '<la del Paso 6>';
  select id, kind, status, count, first_seen, last_seen, reopened_at, resolved_at, left(title, 80) from problems
  where not is_test and not startup_only and muted_by is null
    and (status = 'open' or greatest(first_seen, last_seen, coalesce(reopened_at, first_seen)) > '<applied_at>')
  order by last_seen desc;
  ```
- [ ] `watching` y aún no toca: decir cuánto falta y **parar**. No se hace nada más en la ventana.
- [ ] `repaired` y sin ruido abierto → seguir.
- [ ] Hay ruido abierto, o la reparación está en `failed`: apuntar la causa, arreglarla (regla de ruido propuesta por `/reparar`, que Arin aprueba; o código con su prueba, y entonces Task 6.2), cerrar el problema y **volver a contar 7 días** desde ese momento. Rehacer «CONTINUAR AQUÍ» y parar.
- [ ] Un problema real que no es ruido no rompe la cuenta: se cuenta en el documento de abajo como lo que es.

### Task 7.2: Los 6 objetivos

**Files:** Create `docs/v2-success-metrics.md` (inglés, con la forma de `docs/v1-success-metrics.md`). Modify `README.md`, `README.es.md`.

| Objetivo (diseño §1) | Prueba |
|---|---|
| 1. 7 días sin ningún problema abierto que sea ruido | La consulta de la Task 7.1, con las fechas y cuántos problemas hubo y por qué |
| 2. Del problema a Claude: un clic y Enter | `repair-actions.test.tsx` y el recorrido del Paso 6 |
| 3. Saber qué es cada app y cuánto gasta | Fichas con texto de todas las apps reales y gasto por app, leídos del panel |
| 4. Entrar desde el móvil con la cara o la huella | Fila de `passkeys` con uso posterior al alta (solo la fecha) |
| 5. Entradas normales sin sonar; fallidas, una vez al día como mucho | Reglas `login-failed` y `ssh-failed` con 1440 minutos, y avisos mandados en los 7 días. Decir las que Arin tiene apagadas |
| 6. App nueva sin tocar código | Etiquetas de Docker: `docs/app-card.md` y sus pruebas |

- [ ] Leer cada prueba del servidor **el mismo día**; sin IP, usuarios ni nombres de aparatos. Columna «Met?» con `Yes`, `Partly` o `No`. **Lo que no se cumpla se dice**, y lo que siga pendiente de la v1 (cuatro semanas, guía probada por otra persona, video, escaneo de fuera), también.
- [ ] README: párrafo «Estado» → `v2.0.0`, con enlace a este documento, y la fila de pruebas con los números del Paso 6. Repetir la comprobación de enlaces de la Task 4.5 y la de datos privados.
- [ ] Commit `docs: v2 success metrics`.

### Task 7.3: Publicar

- [ ] `git fetch origin && git switch main && git merge --ff-only origin/main`. Si `main` tiene su commit local de aprendizaje y `origin/main` avanzó, `git rebase origin/main` en `main` y después en la rama; parar si hay choque.
- [ ] `git merge --squash v2/bloque-7-cierre` y commit `feat: v2 block 7, demo, link preview, docs and success metrics` (sin mención a Claude).
- [ ] `git rev-parse main^{tree}` igual a `git rev-parse v2/bloque-7-cierre^{tree}` → `IDENTICO`.
- [ ] `gitleaks` sin fugas; `git diff origin/main` sin IP, correos, nombres de equipos ni el dominio privado.
- [ ] **Pedir a Arin el sí en una frase:** subir a GitHub, publicar `v2.0.0`, actualizar la demo y el servidor.
- [ ] Con el sí: `git push`. CI en verde (`check`, `e2e`, `gitleaks`, `images`) y `Demo` en verde. Si algo sale rojo, se arregla antes de la etiqueta.
- [ ] `git tag -a v2.0.0 -m v2.0.0 && git push origin v2.0.0`. `Release` en verde; `gh release view v2.0.0 --json isPrerelease,isDraft` da `false` los dos, y `gh release list` la marca `Latest`.
- [ ] Servidor: copia en `success`, `sudo vigia update v2.0.0`, `Vigia is now on v2.0.0`, contenedores sanos, `/api/health` 200, los dos enchufes activos, recuentos iguales, `whoami` del Reparador responde. Vuelta atrás: `sudo vigia update v2.0.0-beta.6`.

### Task 7.4: La vista previa de verdad

- [ ] La demo publicada: `DEMO_URL=https://vigia.mimbri.com pnpm e2e:demo` en verde.
- [ ] Como un robot: `curl -s -A 'LinkedInBot/1.0' https://vigia.mimbri.com/` trae `og:image`, y lo mismo con `-A 'WhatsApp/2'`; `curl -sI https://vigia.mimbri.com/share.png` da 200 e `image/png`. Si Cloudflare contesta 403, parar y avisar: es un ajuste de su panel.
- [ ] Arin, de una en una: pegar el enlace en un chat suyo de WhatsApp y decir si sale la imagen; y pegarlo en una publicación nueva de LinkedIn **sin publicarla**. Si LinkedIn enseña la vista vieja, usar su «Post Inspector» para que la lea otra vez.

### Task 7.5: Recoger

- [ ] Preguntar a Arin, en una frase, si se borran los restos del servidor: carpetas `v0.0.0-dev.*` de `/opt/vigia/releases` y las fichas sobrantes de nombres temporales en `app_cards`. Mirar antes qué hay dentro. Sin sí, se quedan. Recordarle que `~/privado/home_lab/llave_reparador` es una llave anulada que puede borrar.
- [ ] Borrar la rama local `v2/bloque-7-cierre` (con el árbol ya comprobado).
- [ ] Bitácora, `APRENDIZAJE.md` y «CONTINUAR AQUÍ»: v2 cerrada, versión instalada, vuelta atrás y lo que queda pendiente de Arin (video, guía probada por otra persona, escaneo desde otra red). `docs/IDEAS.md` es el siguiente sitio donde mirar.
- [ ] Commit local `docs: block 7 closing notes`. Cierre con la frase de siempre.
