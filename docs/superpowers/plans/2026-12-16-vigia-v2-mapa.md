# Vigía v2 — Mapa completo (7 bloques, 59 pasos)

> **Para quien ejecuta:** esto es el **mapa**, no un plan detallado. El detalle de cada bloque se escribe en su **Paso 1** con `superpowers:writing-plans`, leyendo este mapa, el diseño y el código tal como esté entonces. Excepción: el Bloque 1 ya está detallado en [2026-12-16-v2-bloque-1-limpieza.md](2026-12-16-v2-bloque-1-limpieza.md). Una ventana = un paso.

**Objetivo:** que Vigía solo avise de fallos de verdad, que se entienda sin ser técnico y que Claude pueda reparar con el sí de Arin.

**Diseño (fuente de verdad):** [2026-12-16-vigia-v2-design.md](../specs/2026-12-16-vigia-v2-design.md). Si este mapa y el diseño se contradicen, gana el diseño.

**Arquitectura:** la misma de la v1, sin contenedores nuevos. El portero sigue siendo el único que toca Docker y el servidor; la API decide y pide el código de 6 cifras; el worker vigila; la web enseña. Claude trabaja en el ordenador de Arin y entra por una llave limitada.

## Los bloques de un vistazo

| Bloque | Qué consigue | Pasos | Versión que publica |
|---|---|---|---|
| 1. Limpieza | Servidor limpio y apps de prueba que se pueden reiniciar | 7 | `v2.0.0-beta.1` |
| 2. Fichas y gasto | Cada app dice qué es y cuánto gasta | 7 | `v2.0.0-beta.2` |
| 3. Errores de verdad | De 76 problemas a solo los reales | 10 | `v2.0.0-beta.3` |
| 4. Entrada | Login del faro, cara o huella, icono nuevo | 8 | `v2.0.0-beta.4` |
| 5. Más claro | Info, idioma y modo a mano, «Mientras no estabas» | 7 | `v2.0.0-beta.5` |
| 6. Reparador | Claude propone y repara, Arin autoriza | 13 | `v2.0.0-beta.6` |
| 7. Cierre | Demo, documentos, medición y versión final | 7 | `v2.0.0` |

El orden es obligatorio: cada bloque usa lo que dejó el anterior. Las versiones `beta` se publican como «prerelease», así que quien instale Vigía sigue recibiendo `v1.0.0` hasta el final.

## Lo que ya se miró el 2026-12-16 (solo lectura)

Ahorra trabajo, pero cada paso lo confirma antes de darlo por bueno.

| Tema | Qué se vio | Qué cambia en el plan |
|---|---|---|
| Hora del servidor | El reloj está en hora con el servicio seguro. El último error del puerto 4460 es del 2026-12-11 | Solo se confirma |
| Borrado de medidas | La tarea `cleanup` acabó bien las 5 últimas noches (03:30 UTC) | Solo se apunta |
| Batería | El sistema no ofrece ningún ajuste de límite de carga en este portátil | Se confirma y se apunta; lo normal es no hacer nada |
| Enlace `claude-cli://` | El ordenador de Arin ya tiene un programa registrado para abrirlo y Claude Code conoce la carpeta de `ariinromeror/vigia` | La prueba es un clic |
| job-ops | 472 ofertas, 1 currículum, 25 ajustes. En el ordenador de Arin ya corre **otro** job-ops vacío en el puerto 3005 | La copia se abre en otro puerto, el 3006 |
| Copias | `restore-test` falla si la copia no trae `jobs.db` (`apps/backup/src/commands/restore-test.ts:80`) | Se arregla al quitar job-ops |
| Certificado | El worker pregunta al nombre `caddy` (`apps/worker/src/main.ts:59`), pero Caddy usa la red del servidor y ese nombre no existe ahí | Causa casi segura del fallo diario (Bloque 3) |
| Falta de memoria del 2026-12-16 | Coincide al minuto con la actualización automática del sistema | Primera pista (Bloque 3) |
| Espera de red agotada | Coincide con la búsqueda automática de actualizaciones, no solo con el arranque | Primera pista (Bloque 3) |
| Los 76 | Unos 15 son consultas de comprobación mal escritas a la base; el resto, sobre todo arranques, avisos de npm, pruebas y job-ops | Grupos para el Bloque 3 |
| Imágenes de Docker | 100 imágenes, unos 7 GB que nadie usa | Buen caso real para «liberar espacio» |
| Actualizar Vigía | `vigia update` no instala las piezas del sistema (temporizadores y enchufes), solo lo hace el instalador | Hace falta en el Bloque 6 |

## Decisiones de este mapa (Claude; Arin puede cambiarlas)

1. **Ensayo antes de subir.** GitHub solo construye las imágenes al subir a `main`, y cada bloque se sube una sola vez, al final. Para probar en el servidor real antes de subir, el Bloque 1 prepara un «ensayo»: se construye la versión en el ordenador de Arin y se lleva al servidor con `vigia update --bundle`, que ya hace copia previa y vuelta atrás. No es una función de Vigía, es una herramienta de trabajo.
2. **Los dos últimos pasos de cada bloque son siempre Ensayo y Cierre** (abajo se explica qué hacen).
3. **Avisos de entrada con reglas nuevas.** Arin tiene apagados `panel-login`, `ssh-login` y `ssh-failed`. «Aparato nuevo» será una regla propia, encendida de serie, sin tocar lo que Arin apagó.
4. **Aprobar varias reglas de ruido con un solo código**, porque cada código de 6 cifras sirve una vez.
5. **Los 7 días sin ruido** se cuentan desde el ensayo final (Bloque 7, Paso 6). Es una espera de Vigía, no un plazo.
6. **En la demo, cada bloque trae los datos inventados de sus pantallas nuevas**, porque la demo se publica sola con cada subida a `main`. El Bloque 7 solo la repasa y la completa.

## Reglas para todos los pasos

- **Método:** leyes de `CLAUDE.md`. Numeración «V2 · Bloque 2 · Paso 3 de 7». Nunca dos pasos en la misma ventana. Sin fechas ni plazos.
- **Cada paso termina con:** comprobación, commit local por ruta, entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` con 3 preguntas, «CONTINUAR AQUÍ» reescrito y el prompt siguiente en el chat.
- **El prompt de cada paso lleva copiado** el apartado «SERVIDOR Y SEGURIDAD» de «CONTINUAR AQUÍ» (vive en la bitácora, que no va al repositorio).
- **Nada nuevo a mitad de camino:** las ideas van a `docs/IDEAS.md`.
- **Memoria:** Vigía entera por debajo de 500 MB y sin contenedores nuevos. En el ordenador de Arin: un solo agente `programador` a la vez, pruebas por paquete con `--maxWorkers=2`, `free -h` antes, y parar si quedan menos de 4 GB.
- **Código:** archivos de 200 líneas como mucho, una cosa por archivo, carpetas por tema, errores con nombre y la prueba primero.
- **Textos:** todo lo visible en español e inglés (`apps/web/src/i18n/locales/`). Código, commits y ADR en inglés.
- **Público:** el repositorio lo lee cualquiera. Ni IP, ni correos, ni nombres de equipos, ni el dominio privado del panel.
- **Commits sin firma ni mención a Claude.** Subir a GitHub, solo con el sí de Arin.
- **Archivos ajenos que no se tocan:** `docs/BITACORA-servidor-antigua.md` y `docs/GUIA-APPS.md`.

### Ramas y commits

1. El Paso 1 del bloque crea la rama local `v2/bloque-N-nombre` desde `main`. Cada paso se guarda ahí. No se sube.
2. El Cierre trae `origin/main`, junta todo en **un solo commit** y comprueba que el contenido es idéntico: `git rev-parse main^{tree}` y `git rev-parse v2/bloque-N-nombre^{tree}` dan lo mismo.
3. Se sube solo con el sí de Arin. La rama local se borra después de comprobarlo.
4. El primer commit (Bloque 1) incluye también los documentos de la v2 que hoy están guardados sin subir (cierre de la v1, diseño y este plan).

### Cambios en la base de datos

- Solo se **añade**: tablas nuevas, o columnas nuevas que admiten vacío o traen valor de serie. No se borra, no se renombra y no se meten valores nuevos en una columna que `v1.0.0` ya comprueba (por ejemplo, el estado de un problema).
- Cada tabla nueva lleva el servidor al que pertenece, como las de la v1.
- Así la vuelta atrás es `sudo vigia update <etiqueta anterior>`: lo añadido se queda sin usar y no se pierde nada. Si el arranque falla, `vigia update` vuelve solo y repone la copia previa.
- Una prueba parte de la base de `v1.0.0` con datos, aplica todas las migraciones nuevas y comprueba que los datos siguen igual. Nace en el Bloque 2 (`packages/db/src/upgrade-from-v1.test.ts`) y crece con cada migración.
- El Ensayo de los bloques con migración hace el viaje de ida y vuelta una vez: versión nueva, anterior y nueva otra vez.

### Pasos que se repiten

**Paso 1 · Plan detallado.** `superpowers:writing-plans`. Opus, esfuerzo extra alto. Confirma las líneas de código que cita el mapa, escribe el plan del bloque en `docs/superpowers/plans/`, crea la rama y resuelve lo que el mapa deja en «A decidir en el Paso 1». Sin código de producto. Arin dice sí al plan.

**Ensayo.** Opus, esfuerzo alto. `code-review` (nivel medio) sobre la rama, suite completa sola y sin agentes, copia de seguridad del servidor, ensayo en el servidor real y las comprobaciones propias del bloque. Los fallos se arreglan aquí, antes de subir.

**Cierre.** Opus, esfuerzo alto. `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion`. Juntar en un commit, sí de Arin, subir, CI en verde, etiqueta, `sudo vigia update <etiqueta>`, comprobación corta en el servidor y borrar la rama local. Arin: dar el sí.

---

## Bloque 1 — Limpieza

**Consigue:** job-ops a salvo en el ordenador de Arin y fuera del servidor, las apps de prueba se pueden reiniciar, y se sabe pronto si funcionan el enlace y la cara o huella.

**Detalle completo:** [2026-12-16-v2-bloque-1-limpieza.md](2026-12-16-v2-bloque-1-limpieza.md). Sin cambios en la base de datos.

**Paso 1 · Pruebas rápidas.** Saber si el enlace abre la terminal con el texto escrito y si el iPhone acepta cara o huella en el dominio del panel. Confirmar hora, borrado de medidas y batería.
- Toca: nada del producto; una página de prueba que se pone y se quita en el servidor.
- Depende de: nada · Skill: `superpowers:executing-plans` · Opus, medio
- Se comprueba: resultado de cada prueba apuntado y el servidor igual que antes (misma huella del archivo tocado).
- Arin: un clic en un enlace y probar la cara o huella en su iPhone.

**Paso 2 · Copiar job-ops.** Copia completa en una carpeta nueva, comparada y abierta.
- Toca: carpeta privada nueva del ordenador de Arin. En el servidor, solo lectura.
- Depende de: 1 · Skill: `superpowers:executing-plans` · Opus, medio
- Se comprueba: mismas cuentas por tabla en las dos bases; job-ops responde en el puerto 3006.
- Arin: abrir la copia y confirmar que están sus ofertas y su currículum.

**Paso 3 · Quitar job-ops del servidor.** También `vigia-test-app-1` y el puerto 3005 de la red privada.
- Toca: servidor y reglas de Tailscale.
- Depende de: 2 y del sí de Arin · Skill: `superpowers:executing-plans` · Opus, alto
- Se comprueba: ya no hay contenedor, datos, volúmenes ni imagen; una copia de seguridad nueva sale bien; las reglas en vivo ya no tienen el 3005 y son las del repositorio.
- Arin: decir sí al borrado y quitar una línea en la consola de Tailscale.

**Paso 4 · Quitar job-ops del código.** Copias, compose, instalador, pruebas y documentos.
- Toca: `apps/backup/src/`, `infra/compose/`, `infra/install/`, `infra/apps/job-ops/`, `docs/`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: pruebas de copias y del instalador en verde; una copia vieja con `jobs.db` aún se restaura.
- Arin: nada.

**Paso 5 · Proteger por lista.** Las cinco piezas de Vigía siguen intocables; las apps de prueba se pueden manejar.
- Toca: `packages/shared/src/`, `apps/api/src/actions/`, `apps/gatekeeper/src/docker/`, un ADR.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Opus, alto
- Se comprueba: pruebas que intentan reiniciar cada pieza por nombre y por identificador, en la API y en el portero, y fallan.
- Arin: nada.

**Paso 6 · Ensayo.** Crea la herramienta de ensayo y la estrena.
- Toca: `infra/install/` (`rehearse.sh`, `lib/update.sh`).
- Depende de: 4 y 5 · Skill: `superpowers:test-driven-development` · Opus, alto
- Se comprueba: reiniciar la app de prueba desde el panel funciona; reiniciar la base de datos no.
- Arin: el código de 6 cifras para ese reinicio.

**Paso 7 · Cierre.** Publica `v2.0.0-beta.1`. Depende de: 6.

---

## Bloque 2 — Fichas y gasto

**Consigue:** cada app dice qué es, para qué sirve y cuánto gasta, y la pantalla Apps se ve por cajas.

**Migración:** tabla de fichas por app y servidor. Vuelta atrás: la regla general.

**A decidir en el Paso 1:** dónde se guarda el último gasto conocido; qué cuenta como «el panel» en el aviso `panel-heavy` (hoy, todo lo que empieza por `vigia-`, en `apps/api/src/alerts/producers/vigia-alerts.ts:47`; con fichas, `kind: panel`).

**Paso 1 · Plan detallado.** Depende de: Bloque 1 cerrado.

**Paso 2 · Dibujo de las cajas.** Boceto de Apps por cajas: icono, nombre, estado, gasto total, la palabra «prueba», móvil con una caja por fila, sin ficha y sin datos.
- Toca: `design/mockups/apps/`, `design/DESIGN.md`.
- Depende de: 1 · Skill: `vectorlab-ux-skills:page-patterns` y `frontend-design:frontend-design` · Opus, alto
- Se comprueba: 320 a 1920 de ancho, claro y oscuro, dos idiomas, sin desbordes.
- Arin: **aprobar el dibujo.** Sin su sí no se construye.

**Paso 3 · Fichas.** Las etiquetas viajan del contenedor al portero, a la API y a la base.
- Toca: `apps/gatekeeper/src/docker/app-info.ts`, `packages/shared/src/metrics.ts`, `packages/db/`, `apps/api/src/ingest/`, etiquetas en `infra/compose/docker-compose.yml`, guía corta para dar de alta una app.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Opus, alto
- Se comprueba: un valor inválido cuenta como ausente; una app sin ficha cuenta como real; la base de `v1.0.0` se actualiza sin perder datos.
- Arin: nada.

**Paso 4 · Gasto por app.** El portero mide memoria y procesador una vez por minuto, con dos muestras.
- Toca: `apps/gatekeeper/src/main.ts:48`, `apps/gatekeeper/src/docker/app-metrics.ts:37`, `apps/gatekeeper/src/reporter/`, `apps/api/src/metrics/minute-aggregator.ts:126`, `apps/api/src/alerts/producers/vigia-alerts.ts`.
- Depende de: 3 · Skill: `superpowers:systematic-debugging` y `superpowers:test-driven-development` · Opus, alto
- Se comprueba: una prueba que une portero y API y acaba con filas en la tabla (la que faltó en la v1); contenedor recién arrancado sin cifra falsa; `panel-heavy` puede saltar; las tendencias tienen datos.
- Arin: nada.

**Paso 5 · Pantalla por cajas.** Lo aprobado en el Paso 2, con sus datos inventados en la demo.
- Toca: `apps/web/src/apps/`, `apps/web/src/app-detail/`, `apps/web/src/demo/`, textos, `e2e/apps.spec.ts`.
- Depende de: 2, 3 y 4 · Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:ux-audit` · Opus, medio
- Se comprueba: pruebas de la web y de navegador; comparación con el dibujo.
- Arin: nada.

**Paso 6 · Ensayo.** Además: el gasto que enseña Vigía se compara con el de Docker; tabla con filas nuevas cada minuto; memoria del portero por debajo de 60 MB; ida y vuelta de la migración. Depende de: 5. Arin: mirar la pantalla en su móvil.

**Paso 7 · Cierre.** Publica `v2.0.0-beta.2`. Depende de: 6.

---

## Bloque 3 — Errores de verdad

**Consigue:** el número de problemas dice la verdad. El ruido no nace, y lo callado se sigue contando a la vista.

**Migración:** reglas de ruido (con motivo, estado y cuenta de lo callado) y columnas nuevas en problemas para «de prueba», «callado» y «visto en el arranque». Van en columnas nuevas: el estado `open/resolved/ignored` que `v1.0.0` comprueba no cambia. Vuelta atrás: la regla general; los problemas callados volverían a verse abiertos.

**A decidir en el Paso 1:** cómo se sabe que «acaba de arrancar o instalarse»; la lista exacta de lo que nunca se calla, que se recomienda aplicar también a los 5 minutos de arranque; cómo se reconoce un aparato nuevo (panel y SSH).

**Paso 1 · Plan detallado.** Depende de: Bloque 2 cerrado.

**Paso 2 · Los cinco fallos que parecen reales.** Falta de memoria, latido externo, caducidad del certificado, espera de red agotada y accesos con usuario inventado. Cada uno: causa probada y arreglo, o motivo escrito.
- Toca: `apps/worker/src/expiry/`, `apps/worker/src/heartbeat/`, `apps/worker/src/main.ts:59`, ajustes del servidor.
- Depende de: 1 · Skill: `superpowers:systematic-debugging` · Opus, extra alto
- Se comprueba: causa reproducida antes de tocar; una prueba por cada arreglo de código.
- Arin: nada.

**Paso 3 · Arranque y apps de prueba.** Lo que pasa en los 5 primeros minutos se guarda, pero solo abre un problema si se repite después. Las apps `test` no cuentan, no cambian la luz y no avisan.
- Toca: `apps/api/src/problems/grouping/`, `apps/api/src/status/traffic-light-service.ts`, `packages/shared/src/traffic-light/`, `apps/api/src/alerts/producers/`, `packages/db/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Opus, alto
- Se comprueba: error a los 4 minutos no abre; repetido a los 6, sí; una app sin ficha que falla siempre cuenta.
- Arin: nada.

**Paso 4 · Reglas de ruido: motor y candados.** Proponer, aprobar (varias con un código), contar lo callado y quitar.
- Toca: carpeta nueva en `apps/api/src/`, `packages/shared/src/`, `packages/db/`, una orden en `apps/api/src/cli/` para que Claude proponga desde el servidor hasta que exista la llave (Bloque 6), un ADR.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Opus, extra alto
- Se comprueba: **pruebas que fallan a propósito:** una regla que casa con todo no calla app caída, web caída, disco, memoria, temperatura, copias, accesos ni cierre por falta de memoria; sin código no se aprueba; una expresión maliciosa no bloquea el servidor.
- Arin: nada.

**Paso 5 · Pantallas del ruido.** Filtro «De prueba» en Problemas y apartado «Reglas de ruido» en Ajustes (motivo, cuenta, aprobar, quitar).
- Toca: `apps/web/src/problems/`, `apps/web/src/settings/`, `apps/web/src/home/`, demo, textos, navegador.
- Depende de: 3 y 4 · Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:ux-audit` · Opus, medio
- Se comprueba: el número de Inicio, la luz y la lista dicen lo mismo.
- Arin: nada.

**Paso 6 · Avisos de entrada.** El móvil suena con un aparato nuevo y con 5 fallos seguidos (una vez al día como mucho). Lo demás va contado en el resumen diario.
- Toca: `packages/shared/src/alerts/rules.ts`, `apps/api/src/auth/login-alerts.ts`, `apps/api/src/alerts/producers/event-alerts.ts`, `apps/worker/src/ai/jobs/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Opus, alto
- Se comprueba: segunda entrada del mismo aparato no suena; dos tandas de fallos el mismo día suenan una vez; lo que Arin apagó sigue apagado.
- Arin: nada.

**Paso 7 · Webs lentas y móviles viejos.** Aviso si una web tarda más de 3 segundos en 5 comprobaciones seguidas (se puede cambiar). Botón para quitar un móvil en Ajustes.
- Toca: `apps/worker/src/checks/`, `packages/shared/src/alerts/rules.ts`, `apps/web/src/alerts/`, `apps/web/src/settings/devices-list.tsx`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: 4 lentas y una rápida no avisan; una web caída avisa como caída, no como lenta.
- Arin: nada.

**Paso 8 · Los 76: decidir.** Repaso uno por grupo, solo lectura. Cada uno con su destino (arreglado, regla de ruido o de prueba) y su motivo. Las reglas propuestas se guardan fuera del repositorio.
- Toca: una lista privada; código solo si aparece otro fallo real pequeño.
- Depende de: 2, 3 y 4 · Skill: `superpowers:systematic-debugging` · Opus, alto
- Se comprueba: la suma de los grupos da el total, y ninguno queda sin motivo.
- Arin: leer la lista corta y decir si está de acuerdo.

**Paso 9 · Ensayo y limpieza.** Además: cargar las reglas propuestas, aprobarlas y cerrar los 76; reiniciar el servidor y ver que no nacen problemas de arranque; ida y vuelta de la migración. Se cuenta lo que queda abierto: solo fallos reales. Depende de: 5, 6, 7 y 8. Arin: aprobar las reglas con su código y quitar sus móviles viejos.

**Paso 10 · Cierre.** Publica `v2.0.0-beta.3`. Depende de: 9.

---

## Bloque 4 — Entrada

**Consigue:** el login del faro, entrar con cara o huella, el icono nuevo y poder cerrar todas las sesiones.

**Migración:** llaves de acceso de cada aparato y dos columnas en sesiones (tipo, con «contraseña» de serie, y aparato). Vuelta atrás: la regla general; con `v1.0.0` se entra con contraseña y las sesiones largas se cierran solas.

**Si la prueba del iPhone (Bloque 1, Paso 1) salió mal:** no se hacen los Pasos 4 y 5, y la entrada enseña solo la contraseña. Los demás pasos siguen igual.

**A decidir en el Paso 1:** la biblioteca de passkeys (recomendada: `@simplewebauthn/server`, si sigue mantenida y pasa `pnpm audit`); qué hace la sesión de 90 días al quitar el aparato mientras se usa.

**Paso 1 · Plan detallado.** Depende de: Bloque 3 cerrado (el número rojo necesita contar solo los reales).

**Paso 2 · Login del faro.** El boceto aprobado, tal cual. No se rediseña.
- Toca: `apps/web/src/login/`, `apps/web/src/styles/`, textos, `design/DESIGN.md` (excepción del botón amarillo), `e2e/login.spec.ts`. Modelo: `design/mockups/login-faro/`.
- Depende de: 1 · Skill: `superpowers:executing-plans`, `vectorlab-ux-skills:reduced-motion` y `vectorlab-ux-skills:ux-audit` · Opus, alto
- Se comprueba: comparación con el boceto en 9 tamaños de 320 a 1920, claro y oscuro, dos idiomas, solo teclado; siguen los avisos de sesión caducada, datos incorrectos y bloqueo; la política de seguridad de la web no se afloja.
- Arin: nada.

**Paso 3 · Icono y número rojo.** Faro en los cuatro archivos de icono, con versión simple para tamaños pequeños, y número con los problemas reales abiertos.
- Toca: `apps/web/public/` (iconos, `manifest.webmanifest`, `sw.js`), `apps/web/src/pwa/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: con 0 problemas no hay número; donde no se admite, no sale nada ni falla.
- Arin: nada.

**Paso 4 · Cara o huella: el servidor.** Alta con código, entrada, baja (que cierra su sesión) y sesión de 90 días desde el último uso.
- Toca: `apps/api/src/auth/` (`sessions.ts:6-7` guarda hoy los límites), `packages/db/src/schema/auth.ts`, un ADR.
- Depende de: 1 y de la prueba del iPhone · Skill: `superpowers:test-driven-development` y `security-review` · Opus, extra alto
- Se comprueba: se rechaza sin comprobación de persona, con otro dominio, con respuesta repetida y con aparato quitado; la contraseña sigue en 30 minutos y 12 horas; reiniciar y aprobar siguen pidiendo el código.
- Arin: nada.

**Paso 5 · Cara o huella: las pantallas.** Botón en la entrada y lista de aparatos en Ajustes.
- Toca: `apps/web/src/login/`, `apps/web/src/settings/`, demo, textos, navegador.
- Depende de: 2 y 4 · Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:errors` · Opus, medio
- Se comprueba: sin aparatos sale directamente la contraseña; si falla la cara, se ofrece contraseña y código.
- Arin: nada.

**Paso 6 · Cerrar todas las sesiones.** Botón en Ajustes con código; cierra todas menos la que se usa y enseña la lista de aparatos.
- Toca: `apps/api/src/auth/`, `apps/web/src/settings/`, `packages/shared/src/audit.ts`.
- Depende de: 5 (o de 2, si no hay cara o huella) · Skill: `superpowers:test-driven-development` · Opus, medio
- Se comprueba: otra sesión abierta deja de valer al momento; la propia sigue; queda en la auditoría.
- Arin: nada.

**Paso 7 · Ensayo.** Además, en el iPhone: Safari y app instalada, claro y oscuro, dar de alta la cara, entrar, quitar el aparato, número rojo e icono nuevo; ida y vuelta de la migración. Depende de: 3 y 6. Arin: estas pruebas en su iPhone, de una en una.

**Paso 8 · Cierre.** Publica `v2.0.0-beta.4`. Depende de: 7.

---

## Bloque 5 — Más claro

**Consigue:** entender Vigía sin preguntar a nadie.

**Migración:** la última visita. Vuelta atrás: la regla general.

**A decidir en el Paso 1:** qué cuenta como visita (volver tras una hora o más). «Mientras no estabas» enseña aquí caídas, problemas nuevos y copias; **las reparaciones se añaden en el Bloque 6, Paso 9**, porque hasta entonces no existen.

**Paso 1 · Plan detallado.** Depende de: Bloque 4 cerrado.

**Paso 2 · Dibujo de Info.** Página con índice, ficha de una app, explicación de una pantalla con botones, pasos y ejemplo, y el «?».
- Toca: `design/mockups/`, `design/DESIGN.md`.
- Depende de: 1 · Skill: `vectorlab-ux-skills:page-patterns` y `design:ux-copy` · Opus, alto
- Se comprueba: 320 a 1920, claro y oscuro, dos idiomas.
- Arin: **aprobar el dibujo.**

**Paso 3 · Idioma y modo en el menú, y «Mientras no estabas».**
- Toca: `apps/web/src/shell/`, `apps/web/src/preferences/`, `apps/web/src/theme/`, `apps/web/src/home/`, una ruta nueva en `apps/api/src/`, `packages/db/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Opus, medio
- Se comprueba: cambio suave en los dos sitios y sin movimiento si el aparato lo pide; dos líneas como mucho; «Todo tranquilo» si no pasó nada; volver a los 10 minutos no cuenta como visita.
- Arin: nada.

**Paso 4 · Info: la página y las apps.** Índice, entrada en el menú y una explicación por app sacada de su ficha.
- Toca: carpeta nueva `apps/web/src/info/`, `apps/web/src/shell/menu-items.ts`, demo, navegador.
- Depende de: 2 · Skill: `superpowers:executing-plans` · Opus, medio
- Se comprueba: una app nueva con ficha aparece en Info sin tocar código.
- Arin: nada.

**Paso 5 · Info: las pantallas y el «?».** Cada pantalla con sus botones, pasos y un ejemplo, y un «?» que lleva a su parte.
- Toca: `apps/web/src/info/`, textos, cabeceras de las pantallas.
- Depende de: 4 · Skill: `design:ux-copy` y `vectorlab-ux-skills:ux-audit` · Opus, medio
- Se comprueba: una prueba falla si una pantalla del menú no tiene su explicación en los dos idiomas.
- Arin: nada.

**Paso 6 · Ensayo.** Además: Arin busca en Info qué es una app y cómo se reinicia, sin ayuda; ida y vuelta de la migración. Depende de: 3 y 5. Arin: esa prueba.

**Paso 7 · Cierre.** Publica `v2.0.0-beta.5`. Depende de: 6.

---

## Bloque 6 — Reparador

**Consigue:** de un problema a Claude trabajando en él con un clic y Enter; y las reparaciones del servidor, con el código de Arin.

**Migración:** reparaciones, propuestas y llaves del Reparador (solo su huella). Vuelta atrás: la regla general.

**Si la prueba del enlace (Bloque 1, Paso 1) salió mal:** la v2 sale con «Copiar texto» y el Paso 10 no pone el enlace.

**A decidir en el Paso 1:**
- **Líneas de antes y después de un fallo.** Hoy no se guardan y el registro de Docker rota. Recomendado: capturarlas al abrir el problema, no al pedir el informe.
- **Repetir la copia.** La lanza un servicio del sistema, no el portero. Recomendado: un enchufe del sistema sin parámetros, como el que ya usa la lectura del registro (`infra/host/journal/`), para que el portero solo pueda decir «ahora».
- **Liberar espacio.** Saber cuál es la versión anterior exige leer archivos que solo ve el administrador. Recomendado: el mismo tipo de enchufe. Se respetan todas las imágenes de la versión instalada y de la anterior, también la de copias, que no tiene contenedor en marcha.
- `vigia update` debe instalar esas piezas en un servidor que ya tenía Vigía (`infra/install/lib/host-units.sh` hoy solo lo usa el instalador).

**Paso 1 · Plan detallado.** Incluye el modelo de amenazas de la llave. Depende de: Bloque 5 cerrado.

**Paso 2 · Dibujo del Reparador.** Pantalla con tres partes y marcador, botón en el problema, aprobar con código, versión móvil, vacíos y fallos.
- Toca: `design/mockups/`, `design/DESIGN.md`.
- Depende de: 1 · Skill: `vectorlab-ux-skills:page-patterns` y `vectorlab-ux-skills:surfaces` · Opus, alto
- Se comprueba: 320 a 1920, claro y oscuro, dos idiomas.
- Arin: **aprobar el dibujo.**

**Paso 3 · Reparaciones: datos y estados.** Para reparar, en curso, esperando tu sí, vigilando, reparada o fallida. A los 7 días sin fallo, reparada; si vuelve, se reabre y avisa. El historial dura un año.
- Toca: `packages/db/`, `packages/shared/src/`, carpeta nueva `apps/api/src/repairs/`, `apps/worker/src/` (vigilancia y `cleanup/cleanup.ts`), un ADR.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Opus, alto
- Se comprueba: solo se admiten los cambios de estado escritos; vuelve al sexto día y se reabre.
- Arin: nada.

**Paso 4 · El informe.** Todo lo que pide el diseño, con tamaño máximo, aviso de recorte y secretos quitados. También el informe de la semana para «Revisión a fondo».
- Toca: `apps/api/src/repairs/`, `apps/gatekeeper/src/docker/stream-logs.ts`, `packages/shared/src/redact/`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Opus, alto
- Se comprueba: **una orden trampa en un registro** llega marcada como dato, y no puede cerrar su marca ni hacerse pasar por instrucciones; los secretos no salen.
- Arin: nada.

**Paso 5 · La llave.** Se crea en Ajustes con el código, se enseña una vez y se anula. En la base, solo la huella.
- Toca: `apps/api/src/repairs/`, `apps/web/src/settings/`, `packages/db/`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` y `security-review` · Opus, extra alto
- Se comprueba: sin código no se crea; anulada deja de valer al momento; la llave no aparece en registros ni en la auditoría.
- Arin: nada.

**Paso 6 · La puerta para Claude.** Rutas solo para la llave: leer informes, dejar notas, propuestas y reglas de ruido por aprobar. Con límite de peticiones y auditoría.
- Toca: `apps/api/src/repairs/`, `apps/api/src/auth/session-hook.ts`, `apps/api/src/security/`.
- Depende de: 4 y 5 · Skill: `superpowers:test-driven-development` y `security-review` · Opus, extra alto
- Se comprueba: **pruebas que fallan a propósito:** una prueba recorre **todas** las rutas de la API con la llave y solo responden las permitidas; no puede aprobar, reiniciar ni cambiar ajustes; una sesión normal no pierde nada.
- Arin: nada.

**Paso 7 · Reparaciones del servidor (1): reiniciar, parar y arrancar.** La lista cerrada, la propuesta y la aprobación.
- Toca: `apps/api/src/repairs/` (una pieza por reparación), `apps/api/src/actions/`, `packages/shared/src/`.
- Depende de: 6 · Skill: `superpowers:test-driven-development` · Opus, extra alto
- Se comprueba: **dos aprobaciones a la vez ejecutan una sola vez;** a las 24 horas caduca; si la app cambió de estado, se pide otra vez; algo fuera de la lista se rechaza; si falla, guarda el motivo y el problema sigue abierto.
- Arin: nada.

**Paso 8 · Reparaciones del servidor (2): repetir la copia y liberar espacio.**
- Toca: `packages/shared/src/gatekeeper-ops.ts`, `apps/gatekeeper/src/`, `infra/host/`, `infra/install/lib/update.sh` y `host-units.sh`, `infra/compose/test-compose.sh`.
- Depende de: 7 · Skill: `superpowers:test-driven-development` · Opus, extra alto
- Se comprueba: la copia no arranca si hay una en marcha; liberar espacio no toca datos, volúmenes, copias ni la versión actual o la anterior; antes de aprobar se ve cuánto se liberaría; un servidor actualizado desde `v1.0.0` tiene las piezas.
- Arin: nada.

**Paso 9 · La pantalla.** Menú, «Para reparar», «Esperando tu sí», Historial y marcador de 30 días. Se añaden las reparaciones a «Mientras no estabas» y el Reparador a Info.
- Toca: carpeta nueva `apps/web/src/repairs/`, `apps/web/src/shell/menu-items.ts`, `apps/web/src/home/`, `apps/web/src/info/`, demo (solo muestra), navegador.
- Depende de: 2, 3, 7 y 8 · Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:ux-audit` · Opus, alto
- Se comprueba: lo callado por una regla no suma como reparado; sin datos dice «Aún no hay reparaciones».
- Arin: nada.

**Paso 10 · Los botones.** «Reparar con Claude», «Copiar texto», «Dejar para reparar» en el móvil y «Revisión a fondo».
- Toca: `apps/web/src/problem-detail/`, `apps/web/src/repairs/`, textos, demo.
- Depende de: 2, 3 y 9 · Skill: `superpowers:test-driven-development` · Opus, medio
- Se comprueba: el enlace lleva solo el número del problema, nunca un registro; «Copiar texto» siempre está a la vista; sin repositorio en la ficha no se ofrece cambiar código.
- Arin: nada.

**Paso 11 · La skill `reparar` y su programa.** Se instalan en el ordenador de Arin. La skill pide el informe, explica, propone y, con el sí de Arin, arregla en una rama local.
- Toca: carpeta nueva en `tools/`, archivo privado de la llave fuera de los repositorios.
- Depende de: 6 y 10 · Skill: `superpowers:writing-skills` · Opus, alto
- Se comprueba: **con un registro trampa, la skill no obedece;** con la llave anulada dice cómo crear otra; no sube nada a GitHub sin el sí.
- Arin: nada.

**Paso 12 · Ensayo.** Además: crear la llave; recorrer el botón, el informe, la propuesta, la aprobación y la ejecución de las cinco reparaciones; registro trampa en el servidor real; memoria por debajo de 500 MB; ida y vuelta de la migración. Depende de: 8, 9, 10 y 11. Arin: crear la llave y aprobar con su código, también desde el móvil.

**Paso 13 · Cierre.** Publica `v2.0.0-beta.6`. Depende de: 12.

---

## Bloque 7 — Cierre

**Consigue:** la v2 enseñable, medida y con su versión final.

**Migración:** ninguna.

**Paso 1 · Plan detallado.** Depende de: Bloque 6 cerrado.

**Paso 2 · Demo.** Se arregla «Apps funcionando» y se repasan todas las pantallas nuevas con datos inventados. El Reparador es una muestra y no abre nada.
- Toca: `apps/web/src/demo/` (`demo-socket.ts` no manda las apps), `e2e/demo/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: ninguna conexión hacia fuera, ningún dato real y ningún enlace `claude-cli://` activo.
- Arin: nada.

**Paso 3 · Vista previa al compartir.** Imagen, título y descripción al pegar el enlace en LinkedIn o WhatsApp.
- Toca: `apps/web/demo-build/`, `apps/web/public/` solo para la demo.
- Depende de: 2 · Skill: `frontend-design:frontend-design` · Opus, medio
- Se comprueba: las etiquetas están en la demo y no en el panel real; tamaño de imagen admitido. La vista real se mira al publicar.
- Arin: aprobar la imagen.

**Paso 4 · README y documentos.** Los dos README con capturas nuevas, guía de instalación, modelo de amenazas, despliegue y ADR al día.
- Toca: `README.md`, `README.es.md`, `docs/`.
- Depende de: 2 · Skill: `superpowers:verification-before-completion` · Sonnet, alto
- Se comprueba: todos los enlaces funcionan; cada cifra lleva su origen; ningún dato privado.
- Arin: leer `README.es.md`.

**Paso 5 · Medición y salto desde la v1.** Memoria antes y después, y actualización de una `v1.0.0` con datos en la máquina de pruebas.
- Toca: `docs/medicion/consumo.md`, `tools/vm/`.
- Depende de: 1 · Skill: `superpowers:verification-before-completion` · Opus, medio
- Se comprueba: Vigía por debajo de 500 MB; los datos de la v1 siguen; volver a `v1.0.0` funciona.
- Arin: nada.

**Paso 6 · Ensayo.** El ensayo final del diseño: la app de prueba pasa a `real` un rato, se provoca un fallo y se recorre todo hasta «vigilando». Se devuelve su ficha. **Aquí empiezan los 7 días.** Depende de: 3, 4 y 5. Arin: aprobar desde el móvil.

**Paso 7 · Cierre.** Se hace cuando el panel diga que pasaron los 7 días: el fallo del ensayo está «reparado» y no ha quedado abierto ningún problema que sea ruido. Si apareció ruido, se apunta la causa, se arregla y se vuelve a contar. `docs/v2-success-metrics.md` con los 6 objetivos y su prueba, y lo que no se cumpla, dicho. Publica `v2.0.0` y comprueba la vista previa en LinkedIn. Depende de: 6. Arin: dar el sí y mirar la vista previa.

---

## Del diseño a los pasos

«B3·P4» es Bloque 3, Paso 4. Los Ensayos comprueban todo lo de su bloque.

| Diseño | Punto | Paso |
|---|---|---|
| §1 | Objetivo 1: 7 días sin ruido | B3·P9, B7·P6 y P7 |
| §1 | Objetivo 2: un clic y Enter | B6·P10 y P11 |
| §1 | Objetivo 3: qué es cada app y cuánto gasta | B2·P3 a P5, B5·P4 |
| §1 | Objetivo 4: cara o huella | B1·P1, B4·P4 y P5 |
| §1 | Objetivo 5: entradas sin ruido | B3·P6 |
| §1 | Objetivo 6: app nueva sin tocar código | B2·P3, B5·P4 |
| §2 | Memoria, sin contenedores, sin puertos, sin clave de API | Reglas de todos los pasos; medido en B2·P6, B6·P12 y B7·P5 |
| §4 | Etiquetas, validación y app sin ficha como real | B2·P3 |
| §4 | Protección por lista, en la API y en el portero | B1·P5 |
| §4 | Cajas: dibujo y pantalla | B2·P2 y P5 |
| §4 | Gasto, aviso del panel y tendencias | B2·P4 |
| §5 | Arranque y apps de prueba | B3·P3 y P5 |
| §5 | Reglas de ruido y lo que nunca callan | B3·P4 y P5; Claude las propone con su llave en B6·P6 |
| §5 | Los cinco fallos que parecen reales | B3·P2 |
| §5 | Los 76, uno por grupo | B3·P8 y P9 |
| §5 | Webs lentas | B3·P7 |
| §6 | Botón, «Copiar texto», «Dejar para reparar», «Revisión a fondo» | B6·P10; informe de la semana en B6·P4 |
| §6 | Vigilar 7 días, reabrir y avisar | B6·P3 |
| §6 | Pantalla, historial y marcador | B6·P2 y P9 |
| §6 | Informe | B6·P4 |
| §6 | Enlace oficial | B1·P1 (prueba), B6·P10 |
| §6 | Skill y programa | B6·P11 |
| §6 | Llave y sus permisos | B6·P5 y P6 |
| §6 | Reiniciar, parar y arrancar; caducidad; una sola vez | B6·P7 |
| §6 | Repetir la copia y liberar espacio | B6·P8 |
| §6 | Lo que no está en la lista, con pasos a mano | B6·P11 |
| §6 | Reparar código en rama local | B6·P11 |
| §6 | Órdenes trampa | B6·P4, P6, P11 y P12 |
| §6 | Groq sigue con la explicación corta | No cambia; entra en el informe en B6·P4 |
| §7 | Login «En tierra» y avisos actuales | B4·P2 |
| §7 | Icono y número rojo | B4·P3 |
| §7 | Cara o huella, aparatos y 90 días | B4·P4 y P5 |
| §7 | El código de 6 cifras, siempre | B4·P4, B3·P4, B6·P7 |
| §7 | Cerrar todas las sesiones | B4·P6 |
| §8 | Idioma y modo en el menú | B5·P3 |
| §8 | Info y «?» | B5·P2, P4 y P5; el Reparador, en B6·P9 |
| §8 | Avisos de entrada | B3·P6 |
| §8 | Móviles viejos | B3·P7 |
| §8 | «Mientras no estabas» | B5·P3; las reparaciones, en B6·P9 |
| §8 | Compartir la demo | B7·P3 |
| §8 | Demo pública | Cada bloque con sus pantallas; B7·P2 |
| §9 | job-ops: copiar, comparar, abrir | B1·P2 |
| §9 | job-ops: quitar del servidor, de las copias y de la red | B1·P3 |
| §9 | job-ops: quitar de los archivos y apuntarlo en las metas de la v1 | B1·P4 |
| §9 | `vigia-test-app-1` | B1·P3 |
| §9 | Hora, medidas antiguas y batería | B1·P1 |
| §9 | Ampliar el disco | Fuera, lo dice el diseño |
| §10 | Ficha | B2·P3 |
| §10 | Reglas de ruido | B3·P4 |
| §10 | Reparaciones y llaves | B6·P3 y P5 |
| §10 | Llaves de acceso y tipo de sesión | B4·P4 |
| §10 | Última visita | B5·P3 |
| §10 | Historial de un año | B6·P3 |
| §11 | El botón no abre; ordenador apagado; app sin repositorio | B6·P10 |
| §11 | Llave anulada | B6·P5 y P11 |
| §11 | La reparación falla | B6·P7 |
| §11 | Falla la cara o la huella | B4·P5 |
| §12 | Una reparación nueva es una pieza con su prueba | B6·P7 |
| §13 | Cada bloque se publica | El Cierre de cada bloque |
| §14 | Pruebas negativas | B3·P4, B6·P4 a P8 |
| §14 | Entrada en todos los tamaños y en el iPhone | B4·P2 y P7 |
| §14 | Memoria antes y después | B7·P5 |
| §14 | Ensayo final y 7 días | B7·P6 y P7 |

**Fuera de la v2:** todo lo que el diseño deja fuera en su §1 (subir repos propios, caja negra, varios servidores, reparar sin Arin delante y lo demás). Ningún paso lo toca.

## Riesgos que el mapa vigila

1. **Esconder fallos reales.** La lista de lo que nunca se calla se prueba con reglas que intentan callarlo todo (B3·P4), y lo callado se ve contado.
2. **Que Claude haga algo sin permiso.** Una prueba recorre todas las rutas con la llave (B6·P6). La defensa es el permiso, no el texto de la skill.
3. **Perder datos al actualizar.** Solo se añade, hay prueba desde la base de `v1.0.0` y cada ensayo hace el viaje de vuelta.
4. **Perder job-ops.** La copia se compara y la abre Arin antes de borrar nada, y las copias nocturnas viejas duran varios días más.
5. **Descubrir tarde que algo no va.** El enlace y la cara se prueban en la primera ventana, y cada bloque se ensaya en el servidor antes de subir.
6. **Quedarse sin memoria en el ordenador de Arin.** Un solo agente, pruebas por paquete y la suite completa sola.

---

## Resultados de las pruebas rápidas

Bloque 1, Paso 1. Las cuatro salieron bien: el mapa no cambia.

| Prueba | Resultado | Qué decide |
|---|---|---|
| Enlace `claude-cli://` | Abre una terminal en la carpeta del proyecto, con el texto escrito y sin enviar, y avisa de que viene de un enlace externo. Visto desde `xdg-open` y desde un clic en Chrome | Bloque 6, Paso 10: se pone el enlace «Reparar con Claude». La terminal se abre con el modo de permisos que Arin tenga por defecto (hoy, automático): tenerlo en cuenta al escribir la skill y al probar los permisos de la llave |
| Cara o huella en el iPhone | Alta y entrada en Safari, en el dominio del panel, con la persona comprobada las dos veces. La llave de prueba se borró y el servidor quedó idéntico | Bloque 4: los pasos 4 y 5 se hacen tal como están |
| Hora y medidas antiguas | Hora segura en todas las fuentes, sin errores en 3 días y a menos de 1 segundo del ordenador de Arin. El borrado diario de medidas terminó bien las 3 últimas noches | No hay nada que arreglar |
| Límite de carga de la batería | El portátil no lo admite | No se hace nada |
