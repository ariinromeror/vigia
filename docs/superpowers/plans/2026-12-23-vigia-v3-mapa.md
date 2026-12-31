# Vigía v3 — Mapa completo (7 bloques, 71 pasos)

> **Para quien ejecuta:** esto es el **mapa**, no un plan detallado. El detalle de cada bloque se escribe en su **Paso 1** con `superpowers:writing-plans`, leyendo este mapa, el diseño y el código tal como esté entonces. Excepción: el Bloque 1 ya está detallado en [2026-12-23-v3-bloque-1-cimientos.md](2026-12-23-v3-bloque-1-cimientos.md). Una ventana = un paso.

**Objetivo:** elegir un repositorio de Arin, pulsar un botón y que quede funcionando, encerrado y vigilado en su servidor.

**Diseño (fuente de verdad):** [2026-12-22-vigia-v3-instalar-programas-design.md](../specs/2026-12-22-vigia-v3-instalar-programas-design.md). Si este mapa y el diseño se contradicen, gana el diseño, salvo en las «Diferencias con el diseño» de abajo, aprobadas por Arin el 2026-12-23.

**Arquitectura:** GitHub construye y firma una «entrega» por repositorio. En el servidor, un instalador que solo vive durante el trabajo comprueba su propio código, el dueño y la firma, y monta el programa en una jaula: redes propias, cortafuegos propio, disco aparte y sin permisos. Dos puertas separadas, pública y privada, llevan las visitas. El panel pide; nunca manda una orden, una imagen ni un archivo de Docker.

## Los bloques de un vistazo

| Bloque | Qué consigue | Pasos | Versión que publica |
|---|---|---|---|
| 1. Cimientos | Lo dudoso probado, servidor preparado e instalador que solo comprueba | 12 | `v3.0.0-beta.1` |
| 2. Receta y entrega | GitHub construye, firma y publica; HorecaSO sale como entrega | 9 | `v3.0.0-beta.2` |
| 3. Instalar y quitar | Un programa se instala, se deshace, se quita y se recupera, sin pantallas | 10 | `v3.0.0-beta.3` |
| 4. Puertas | Privada, pública con un programa de prueba, vigilancia y cierre | 9 | `v3.0.0-beta.4` |
| 5. Pantallas | Elegir, instalar, ver el avance y manejar el programa desde el panel | 12 | `v3.0.0-beta.5` |
| 6. Vida del programa | Versión nueva, actualizar, volver atrás, copias y datos de ejemplo | 10 | `v3.0.0-beta.6` |
| 7. Cierre | Segundo repositorio, demo, documentos, medición y HorecaSO público | 9 | `v3.0.0` |

El orden es obligatorio. Las `beta` salen como «prerelease»: quien instale Vigía sigue recibiendo `v2.0.1` hasta el final.

## Lo que ya se miró el 2026-12-23

En el servidor solo se miró. Lo demás se probó en el ordenador de Arin y en una máquina de ensayo que ya se borró. Cada paso lo confirma antes de darlo por bueno.

| Tema | Qué se vio | Qué cambia en el plan |
|---|---|---|
| Firma de GitHub | Desde el ordenador de Arin, sin cuenta: se bajó la firma de una imagen pública desde el registro, se comprobó entera y una copia manipulada se rechazó. La firma trae dueño (por número), rama, flujo, tipo de máquina y qué la disparó | La regla 2 del diseño se puede cumplir. Falta verlo desde el servidor (B1·P1) |
| Dónde está la firma | El registro no admite la consulta moderna; la firma está en una etiqueta con la huella (`sha256-…`). La otra vía, la API de GitHub, admite 60 consultas por hora | El instalador usa el registro |
| Cortafuegos y Tailscale | Las reglas de Tailscale van **antes** que las de Docker y dejan pasar todo lo que sale hacia su red. Un corte en el bloque de Docker no hizo nada: probado | Diferencia 1 |
| Tabla propia | Una tabla aparte del cortafuegos cortó todo lo previsto y aguantó recargar `ufw` y reiniciar Docker | B1·P5 |
| gVisor | Respeta el tope de memoria, da sus registros y llega a la base. Hay que darlo de alta en la configuración de Docker y recargar, sin cortar nada; llamado sin ese alta, los registros salen vacíos. Unos 20 MB más por parte. En una respuesta mínima tardó 2,7 veces más (0,68 y 1,82 ms) | Se mide con páginas reales de HorecaSO (B1·P2) |
| gVisor y los nombres | Dentro de gVisor no funciona el servidor de nombres de Docker; una lista fija de nombres sí | El instalador da direcciones fijas (B3·P2) |
| Redes aisladas | Con la red más cerrada de Docker, ni el propio servidor llega al programa | La salud se prueba desde dentro (B3·P4) y la puerta privada tiene red de entrada propia (B4·P2) |
| Docker | 29.10.1, con 29.10.2 pendiente. No se actualiza solo | B1·P3 |
| Disco | 120 GB sin repartir en el grupo `ubuntu-vg` | B1·P4 |
| Memoria | 2.250 MB disponibles | Igual que en el diseño |
| HorecaSO | Los arreglos de su auditoría están en una rama, sin guardar en su `main` | Hacen falta antes de B2·P6 |

## Diferencias con el diseño (aprobadas por Arin el 2026-12-23)

1. **El corte del cortafuegos va en una tabla propia, no en el bloque de Docker** (diseño §6, «en el mismo bloque del cortafuegos»). Donde dice el diseño no frena la red de Tailscale. El resultado que pide el diseño no cambia: un programa no llega a Vigía, a la casa, a Tailscale, al router ni al servidor.
2. **Una comprobación más en la firma:** qué la disparó. Solo valen una subida, la reconstrucción semanal o un arranque a mano. Sin ella, una propuesta de un extraño podría llegar firmada como si fuera de `main` con un tipo de disparo concreto de GitHub. Es más estricto, no menos.

## Decisiones de este mapa (Claude; Arin puede cambiarlas)

1. **El flujo de GitHub lleva su propia versión,** con etiquetas `delivery-v1.0.0`, aparte de las de Vigía. Así un repositorio no cambia su archivo con cada versión de Vigía, y el instalador solo acepta firmas de esas etiquetas.
2. **Programa de prueba propio:** un repositorio público pequeño, `vigia-prueba`, que se porta mal a propósito (llena base, registros y memoria, e intenta salir). Se usa en los Bloques 2 a 6. Crearlo necesita el sí de Arin (B2·P4).
3. **Sin panel, el código se escribe en una ventana del ordenador de Arin,** no en el chat ni en la terminal (B1·P9). Es la misma ventana del alta, y sirve hasta que existan las pantallas.
4. **El instalador no recibe el enchufe de Docker hasta el Bloque 3,** cuando de verdad lo necesita.
5. **Los arreglos de GitHub que hay que probar en GitHub** (B2·P4) se suben antes del Cierre como etiqueta de prueba, con el sí de Arin. Es la única excepción a «una sola subida por bloque».

## Reglas para todos los pasos

- **Método:** leyes de `CLAUDE.md`. Numeración «V3 · Bloque 2 · Paso 3 de 9». Nunca dos pasos en la misma ventana. Sin fechas ni plazos.
- **Quién ejecuta:** Sonnet con esfuerzo alto. Opus con esfuerzo extra alto en el Paso 1 (plan) y en el Ataque de cada bloque.
- **Cada paso lleva su prompt completo** en el plan detallado: modelo, qué leer, qué hacer, archivos y líneas, pruebas primero, órdenes con su resultado, qué hace Arin, cómo deshacer, regla de parada, «SERVIDOR Y SEGURIDAD» entero y el cierre.
- **Cada paso termina con:** comprobación, commit local por ruta, entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` con 3 preguntas, «CONTINUAR AQUÍ» reescrito y el prompt siguiente en el chat.
- **Regla de parada:** si algo no coincide con el plan o falla dos veces, parar y avisar a Arin en una frase.
- **Cortafuegos, Docker y discos del servidor:** ensayo antes en la máquina virtual (`tools/vm`), copia de lo que se cambia, enseñar el cambio, sí de Arin y vuelta atrás automática.
- **Cada regla del instalador** tiene su prueba que intenta saltársela y debe fallar.
- **Nada se abre a internet hasta el Bloque 4,** y allí solo el programa de prueba. HorecaSO es público en B7·P8, con la lista «Antes de abrir el primer programa público» completa.
- **Nada nuevo a mitad de camino:** las ideas van a `docs/IDEAS.md`.
- **Memoria:** Vigía y las piezas nuevas por debajo de 500 MB en reposo. En el ordenador de Arin: un solo agente, pruebas por paquete con `--maxWorkers=2`, `free -h` antes, y parar si quedan menos de 4 GB.
- **Código:** archivos de 200 líneas como mucho, una cosa por archivo, carpetas por tema, errores con nombre y la prueba primero.
- **Textos:** todo lo visible en español e inglés. Código, commits y ADR en inglés.
- **Público:** ni IP, ni correos, ni nombres de equipos, ni dominios reales. Los programas usan `tudominio.com` en los documentos.
- **Commits sin firma ni mención a Claude.** Subir a GitHub, solo con el sí de Arin.
- **Archivos ajenos que no se tocan:** `docs/BITACORA-servidor-antigua.md`, `docs/GUIA-APPS.md` y `especificaciones-tecnicas-servidor.txt`.

### Ramas y commits

1. El primer paso del bloque crea la rama local `v3/bloque-N-nombre` desde `main`. Cada paso se guarda ahí. No se sube.
2. El Cierre trae `origin/main`, junta todo en **un solo commit** y comprueba que el contenido es idéntico: `git rev-parse main^{tree}` y `git rev-parse v3/bloque-N-nombre^{tree}` dan lo mismo.
3. Se sube solo con el sí de Arin. La rama local se borra después de comprobarlo.
4. El primer commit (Bloque 1) incluye los documentos de la v3 guardados sin subir.

### Cambios en la base de datos de Vigía

- Solo se **añade**: tablas nuevas, o columnas nuevas que admiten vacío o traen valor de serie. Cada tabla nueva lleva el servidor al que pertenece.
- La vuelta atrás es `sudo vigia update <etiqueta anterior>`. Lo añadido se queda sin usar.
- La prueba `packages/db/src/upgrade-from-v1.test.ts` crece con cada migración, y el Ensayo hace una vez el viaje de ida y vuelta.
- Volver a una versión de Vigía sin instalador **no para** los programas instalados: siguen en su jaula. El Ensayo de los Bloques 3 a 6 lo comprueba.

### Pasos que se repiten

**Paso 1 · Plan detallado.** `superpowers:writing-plans`. Opus, esfuerzo extra alto. Confirma lo que cita el mapa, escribe el plan del bloque con el prompt completo de cada paso, crea la rama y resuelve lo que el mapa deja en «A decidir en el Paso 1». Sin código de producto. Arin dice sí al plan.

**Ataque.** `security-review` de la rama y las pruebas de la sección 16 del diseño que tocan al bloque. Opus, esfuerzo extra alto. Se intenta romper lo construido, en la máquina virtual. Cada fallo real se arregla aquí con su prueba. Se pone al día `docs/seguridad/modelo-amenazas.md` con lo del bloque.

**Ensayo.** Sonnet, esfuerzo alto. Suite completa sola y sin agentes, copia de seguridad del servidor, ensayo en el servidor real, las comprobaciones propias del bloque y la memoria medida.

**Cierre.** Sonnet, esfuerzo alto. `superpowers:finishing-a-development-branch` y `superpowers:verification-before-completion`. Un commit, sí de Arin, subir, CI en verde, etiqueta, `sudo vigia update <etiqueta>`, comprobación corta y borrar la rama local.

---

## Bloque 1 — Cimientos

**Consigue:** saber que la firma y gVisor sirven, el servidor preparado (Docker al día, disco aparte, cortafuegos de los programas) y un instalador que comprueba y todavía no instala.

**Detalle completo:** [2026-12-23-v3-bloque-1-cimientos.md](2026-12-23-v3-bloque-1-cimientos.md). Sin cambios en la base de datos. Está detallado, así que el Paso 1 ya es de trabajo.

**Paso 1 · La firma, desde el servidor.** Si no se puede comprobar sin cuenta, se para el proyecto y se decide con Arin.
- Toca: nada fijo. Un contenedor de un solo uso en el servidor.
- Depende de: nada · Skill: `superpowers:executing-plans` · Sonnet, alto
- Se comprueba: firma buena aceptada, copia manipulada rechazada, imagen sin firma detectada, y ninguna cuenta en el servidor.
- Arin: nada.

**Paso 2 · gVisor con HorecaSO.** Sus pruebas, su memoria y su velocidad, con y sin gVisor.
- Toca: el paquete `runsc` y su alta en la configuración de Docker del servidor. Red, base y contenedores de prueba que se borran.
- Depende de: 1 · Skill: `superpowers:executing-plans` · Sonnet, alto
- Se comprueba: mismas pruebas en verde, tope de memoria respetado y menos del doble de tiempo.
- Arin: el sí para ponerlo. Decidir si alguna cifra no cumple.

**Paso 3 · Docker al día y solo.** Actualización automática de madrugada con vuelta atrás, y el usuario fuera del grupo `lxd`.
- Toca: `infra/host/programs/`, `infra/install/`, `tools/vm/`, `infra/blindaje/`; Docker del servidor.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: en la máquina virtual sube de versión y vuelve atrás si algo no arranca; en el servidor, versión nueva y Vigía sana.
- Arin: el sí. El panel se corta alrededor de un minuto.

**Paso 4 · Disco aparte.** 40 GB para las bases de los programas.
- Toca: `infra/host/programs/disk.sh`, `tools/vm/`; discos del servidor.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: lleno a propósito en la máquina virtual, el disco de Vigía no se mueve; y arranca aunque ese disco falte.
- Arin: el sí.

**Paso 5 · Redes y cortafuegos.** La tabla propia, su arranque y su comprobación.
- Toca: `infra/host/programs/`, `tools/vm/`, un ADR; cortafuegos del servidor.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: desde un contenedor de prueba no se llega a Vigía, al servidor, al router, a la casa ni a Tailscale.
- Arin: el sí.

**Paso 6 · Instalador (1): la petición y el código.** Lista cerrada de siete trabajos y su propio código de 6 cifras.
- Toca: `apps/installer/` (nuevo), `packages/shared/src/totp/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: petición grande, con campos de más o con saltos de línea, rechazada; código malo, repetido o ausente, rechazado; al quinto fallo, bloqueo que sobrevive a un reinicio.
- Arin: nada.

**Paso 7 · Instalador (2): dueño y firma.** Reglas 1, 2 y 3 del diseño.
- Toca: `apps/installer/src/attestation/`, `apps/installer/src/registry/`.
- Depende de: 1 y 6 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: con firmas reales guardadas, cada dato cambiado (dueño, flujo, rama, máquina, disparo, huella) se rechaza con su nombre.
- Arin: nada.

**Paso 8 · Instalador (3): el enchufe y el contenedor.** Arranca solo al pedírselo, uno cada vez, y viaja en el paquete de Vigía.
- Toca: `infra/host/programs/`, `infra/compose/`, `infra/install/`, `.github/workflows/`.
- Depende de: 4, 5 y 7 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: en la máquina virtual, todas las negativas por el enchufe real; sin las reglas del cortafuegos no sigue.
- Arin: nada.

**Paso 9 · El alta de «Vigía instalar».** La ventana que enseña la imagen y pide el código.
- Toca: `apps/installer/src/enroll/`, `infra/host/programs/`, `tools/installer-code/` (nuevo).
- Depende de: 8 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: la clave no sale en pantalla, registros ni disco del ordenador; sin confirmar, no vale.
- Arin: nada todavía (la escanea en el Paso 11).

**Paso 10 · Ataque.** Depende de: 9. Arin: nada.

**Paso 11 · Ensayo.** Además: Arin da de alta «Vigía instalar»; un código bueno pasa y repetirlo falla; reinicio del servidor y todo sigue en su sitio; ida y vuelta a `v2.0.1`. Depende de: 10. Arin: escanear la imagen, escribir dos códigos en la ventana y el sí al reinicio.

**Paso 12 · Cierre.** Publica `v3.0.0-beta.1`. Depende de: 11. Arin: el sí para subir y hacer público el paquete nuevo del instalador en GitHub (un clic).

---

## Bloque 2 — Receta y entrega

**Consigue:** cada subida a `main` de un repositorio preparado deja una entrega firmada, y el instalador la acepta entera. HorecaSO es la primera.

**Antes de empezar el Paso 6:** los arreglos de la auditoría de HorecaSO, en su `main`.

**A decidir en el Paso 1:** formato de la entrega en el registro; si el paquete se llama como el repositorio; qué permisos mínimos da GitHub a un flujo compartido; servidor web de las pantallas de HorecaSO; cómo se protegen las etiquetas `delivery-v*`.

**Paso 1 · Plan detallado.** Depende de: Bloque 1 cerrado.

**Paso 2 · El esquema de la receta.** `vigia.app.json`, lista cerrada, el mismo en GitHub y en el instalador.
- Toca: `packages/shared/src/recipe/` (nuevo), un ADR.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: un campo de más, una carpeta, un puerto publicado, una red o un nombre de ajuste prohibido se rechazan; sin `allowPublic` ni `internet` escritos, valen «no».
- Arin: nada.

**Paso 3 · El flujo de GitHub (1): validar y construir.** Sin permiso para firmar ni publicar. Trivy corta si hay un fallo grave con arreglo.
- Toca: `.github/workflows/program-delivery.yml`, `tools/delivery/` (nuevo).
- Depende de: 2 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: receta mala o fallo grave, no hay entrega; el trabajo que construye no tiene permisos de escritura (una prueba lee el flujo).
- Arin: nada.

**Paso 4 · El flujo de GitHub (2): entrega, firma y publicación.** Trabajo aparte, solo desde `main`, y reconstrucción semanal. Crea `vigia-prueba`.
- Toca: el mismo flujo, repositorio nuevo `vigia-prueba`, etiqueta `delivery-v0.1.0`.
- Depende de: 3 · Skill: `superpowers:executing-plans` · Sonnet, alto
- Se comprueba: entrega con receta, huellas, commit, fecha y resumen; una propuesta de cambio no firma; un solo paquete, con un solo clic para hacerlo público.
- Arin: el sí para crear el repositorio y subir la etiqueta, y un clic para hacer público el paquete.

**Paso 5 · El instalador lee la entrega.** De la huella a la receta comprobada.
- Toca: `apps/installer/src/delivery/`.
- Depende de: 4 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: con entregas reales de `vigia-prueba`: buena, aceptada; de otra rama, de otro flujo, sin firma y con la huella cambiada, rechazadas.
- Arin: nada.

**Paso 6 · HorecaSO preparado.** Receta, Dockerfile de las pantallas con los botones de demo, imagen de tarea y archivo de GitHub.
- Toca: el repositorio de HorecaSO, en su rama.
- Depende de: 4 y de sus arreglos en `main` · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: sus pruebas pasan con PostgreSQL 18; ninguna imagen arranca como administrador ni lleva claves; la tarea prepara una base vacía; memoria medida y topes ajustados.
- Arin: el sí para subir a HorecaSO, y un clic para hacer público su paquete.

**Paso 7 · Ataque.** Otro dueño, sin firma, otro flujo u otra rama, huella cambiada, receta con campos de más, y una dependencia que intenta leer el permiso de firma. Depende de: 5 y 6.

**Paso 8 · Ensayo.** Además: el instalador del servidor acepta las entregas reales de `vigia-prueba` y HorecaSO y rechaza las trampas. Depende de: 7. Arin: escribir un código en la ventana por cada prueba buena.

**Paso 9 · Cierre.** Publica `v3.0.0-beta.2` y `delivery-v1.0.0`. Depende de: 8.

---

## Bloque 3 — Instalar y quitar

**Consigue:** `vigia-prueba` se instala, falla, se deshace, se quita y se recupera desde el servidor, encerrado y sin puerta. Todavía no hay pantallas.

**A decidir en el Paso 1:** forma del estado en `/var/lib/vigia/programs/<id>/`; cómo se prueba la salud desde dentro de la red; cómo se le da el enchufe de Docker solo al instalador.

**Paso 1 · Plan detallado.** Depende de: Bloque 2 cerrado.

**Paso 2 · La jaula.** Una función pura que, de una receta comprobada, saca la configuración de cada contenedor y red. Igual para todos.
- Toca: `apps/installer/src/jail/`, `apps/installer/src/docker/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: sin permisos, solo lectura, topes, sin intercambio, sin puertos ni carpetas, redes del rango, sin IPv6, direcciones fijas y nombres públicos solo con `internet` (la red cerrada se crea `--internal` y la abierta lleva fijados 1.1.1.1 y 9.9.9.9: sin eso Docker pregunta los nombres desde el propio servidor y el cortafuegos no lo ve; visto en B1·P10); una imagen que arranca como root se rechaza; Vigía con prioridad de procesador.
- Arin: nada.

**Paso 3 · Base y secretos.** Una base por programa en el disco aparte, usuario sin mando y archivo de secretos solo para root.
- Toca: `apps/installer/src/database/`, `apps/installer/src/secrets/`.
- Depende de: 2 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: el usuario del programa no puede ejecutar órdenes ni crear usuarios; la base no arranca como root; ningún secreto sale en registros, estado ni respuesta.
- Arin: nada.

**Paso 4 · Instalar y deshacer.** Los pasos en orden, el avance escrito, y marcha atrás completa si algo falla.
- Toca: `apps/installer/src/jobs/install/`, `apps/installer/src/state/`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: `id` repetido o de Vigía, sin memoria (las dos cuentas), sin disco, ajuste con nombre prohibido: rechazados; un fallo en cada paso no deja nada; dos a la vez, uno espera fuera.
- Arin: nada.

**Paso 5 · Quitar, recuperar y limpieza.** Copia de 30 días antes de apartar, y la tarea del servidor que borra lo caducado.
- Toca: `apps/installer/src/jobs/remove/`, `apps/installer/src/jobs/restore/`, `infra/host/programs/`.
- Depende de: 4 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: quitar y recuperar devuelve los mismos datos; ningún trabajo del panel puede borrar una copia; a los 30 días se va, y no antes.
- Arin: nada.

**Paso 6 · Se va la luz.** Al arrancar se vuelve al último estado bueno.
- Toca: `apps/installer/src/recover/`, `infra/host/programs/`, `tools/vm/`.
- Depende de: 5 · Skill: `superpowers:systematic-debugging` · Sonnet, alto
- Se comprueba: apagar de golpe la máquina virtual en cada paso de instalar, quitar y recuperar.
- Arin: nada.

**Paso 7 · Vigía lo reconoce.** Etiquetas puestas por el instalador; la base no se maneja suelta; el portero lee el estado.
- Toca: `apps/gatekeeper/src/`, `packages/shared/src/`, `apps/api/src/`.
- Depende de: 4 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: el programa sale en Apps como una caja; una etiqueta puesta en la imagen no manda; la base no se puede parar por separado.
- Arin: nada.

**Paso 8 · Ataque.** Las negativas del instalador que faltan, el recorrido de red desde dentro de `vigia-prueba` y llenar base, registros y memoria con Vigía respondiendo. Depende de: 6 y 7.

**Paso 9 · Ensayo.** Además: instalar, quitar y recuperar `vigia-prueba` y HorecaSO en el servidor, sin dirección; volver a la versión anterior de Vigía con un programa instalado. Depende de: 8. Arin: códigos en la ventana.

**Paso 10 · Cierre.** Publica `v3.0.0-beta.3`. Depende de: 9.

---

## Bloque 4 — Puertas

**Consigue:** lo privado se abre por Tailscale y lo público por el túnel. Si la jaula falla, se cierra solo.

**A decidir en el Paso 1:** tamaño y tiempos de las puertas; cómo se renueva el certificado de `*.privado`; qué servidores de nombres usa el túnel sin salirse de su jaula; qué parte de Cloudflare hace Arin en el navegador; cómo se cierra lo público desde el servidor sin pasar por el enchufe del instalador, que se puede acaparar (B1·P10).

**Paso 1 · Plan detallado.** Depende de: Bloque 3 cerrado.

**Paso 2 · La puerta privada.** El Caddy de Vigía atiende `*.privado.tudominio.com` por Tailscale y lo pasa a una puerta aparte.
- Toca: `infra/compose/`, `infra/doors/` (nuevo), `infra/host/programs/programs.nft`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: las dos cabeceras de dirección se borran y se escriben; 12 MB de tope; solo entra Caddy; un programa no la usa para llegar a otro; instalar no cambia el Caddy de Vigía.
- Arin: nada.

**Paso 3 · Cloudflare con Arin.** Túnel, registros `*` y `*.privado`, llave limitada, HTTPS obligatorio y protecciones gratis. Todo queda cerrado.
- Toca: la cuenta de Cloudflare y un secreto del servidor.
- Depende de: 2 · Skill: `superpowers:executing-plans` · Sonnet, alto
- Se comprueba: los registros que ya existían siguen igual; el permiso que creó el túnel ya no existe; la llave del servidor no puede crear túneles; el túnel está apagado.
- Arin: los clics en Cloudflare, de uno en uno.

**Paso 4 · La puerta pública y el túnel en su jaula.** El túnel solo alcanza la puerta y Cloudflare por el puerto 7844.
- Toca: `infra/doors/`, `infra/compose/`, `infra/host/programs/programs.nft`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: nombre desconocido y nombre privado, 404; sin programas públicos, los dos apagados; desde el túnel no se llega a nada más.
- Arin: nada.

**Paso 5 · Hacer público, y cerrar.** `configure` y `close-public`. Lo público usa gVisor si se aprobó, y gVisor se pone al día con el reloj de Docker. Su alta en Docker pasa a ser una pieza del proyecto, y `infra/blindaje/09-docker.sh` deja de borrarla.
- Toca: `apps/installer/src/jobs/configure/`, `apps/installer/src/jobs/close-public/`, `infra/host/programs/`, `infra/blindaje/09-docker.sh`.
- Depende de: 4 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: sin `allowPublic` en la receta firmada no se abre, aunque lo pida el panel; cerrar no pide código y funciona aunque falten el cortafuegos o el disco.
- Arin: nada.

**Paso 6 · La vigilancia de la jaula.** Reglas cada 15 minutos, contenedor de prueba al publicar y cada noche, y el túnel que solo abre ella al encender.
- Toca: `infra/host/programs/`, `apps/installer/src/watch/`, `packages/shared/src/alerts/`.
- Depende de: 5 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: quitar una regla cierra el túnel solo y avisa; no se vuelve a abrir sin prueba en verde y código.
- Arin: nada.

**Paso 7 · Ataque.** Regla quitada, escapada desde el túnel, también añadiendo una ruta en Cloudflare, los nombres del panel, inventados y privados desde fuera, y el recorrido de red desde dentro. Depende de: 6. Arin: un clic en Cloudflare para la ruta trampa.

**Paso 8 · Ensayo.** Además: `vigia-prueba` público un rato, visto desde un móvil sin Tailscale; el escaneo desde otra red, pendiente desde la v1; «Cerrar lo público» y todo apagado al acabar. Depende de: 7. Arin: abrir el enlace con datos del móvil, el código y prestar la otra red para el escaneo.

**Paso 9 · Cierre.** Publica `v3.0.0-beta.4`, sin nada público abierto. Depende de: 8.

---

## Bloque 5 — Pantallas

**Consigue:** todo lo anterior desde el panel, sin terminal ni ventana aparte.

**Migración:** programas, trabajos y entregas vistas. Vuelta atrás: la regla general.

**A decidir en el Paso 1:** forma de las tablas y rutas; cómo se lee la lista de repositorios sin cuenta y sin pasarse de consultas; qué se enseña si la base y el instalador no coinciden (manda el instalador).

**Paso 1 · Plan detallado.** Depende de: Bloque 4 cerrado.

**Paso 2 · Boceto.** Apps, elegir, instalar, avance, página del programa, quitados y cerrar lo público, con vacíos y fallos.
- Toca: `design/mockups/`, `design/DESIGN.md`.
- Depende de: 1 · Skill: `vectorlab-ux-skills:page-patterns` y `frontend-design:frontend-design` · Sonnet, alto
- Se comprueba: 320 a 1920 de ancho, claro y oscuro, dos idiomas.
- Arin: **aprobar el boceto.** Sin su sí no se construye.

**Paso 3 · Del panel al instalador.** Tablas, rutas, auditoría antes de empezar, avisos callados mientras dura y el portero que pasa la petición.
- Toca: `packages/db/`, `packages/shared/src/`, `apps/api/src/programs/` (nuevo), `apps/gatekeeper/src/host/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` y `security-review` · Sonnet, alto
- Se comprueba: ningún secreto ni código se guarda en base, registros o auditoría; si el panel se reinicia, el trabajo sigue y el avance vuelve; manda el estado del instalador.
- Arin: nada.

**Paso 4 · Los repositorios de Arin.** Lista pública con su estado: listo, falta prepararlo, construyendo, falló o instalado.
- Toca: `apps/api/src/programs/`, `apps/worker/src/`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: un repositorio de otro dueño no sale; GitHub caído se dice y no rompe la pantalla.
- Arin: nada.

**Paso 5 · Reiniciar, parar y arrancar entero.** En orden, con el código de siempre. Lo parado por Arin no abre problemas.
- Toca: `apps/api/src/actions/`, `apps/gatekeeper/src/docker/`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: la base se para la última y arranca la primera; ninguna parte se maneja suelta.
- Arin: nada.

**Paso 6 · Elegir e instalar.** Buscador, formulario corto, dirección calculada al escribir y memoria antes de pulsar.
- Toca: `apps/web/src/programs/` (nuevo), textos, demo, navegador.
- Depende de: 2 y 4 · Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:ux-audit` · Sonnet, alto
- Se comprueba: solo salen los ajustes que se preguntan; empieza en privado; «Público» apagado con su motivo; si no cabe, dice cuánto falta y quién ocupa.
- Arin: nada.

**Paso 7 · El avance.** Los pasos con su estado, cerrar y volver, el fallo explicado y la dirección al acabar.
- Toca: `apps/web/src/programs/`, `apps/api/src/live/`.
- Depende de: 6 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: recargar a mitad no pierde nada; el texto de un fallo sale sin secretos y como texto.
- Arin: nada.

**Paso 8 · Página del programa y Apps.** Una sola cosa por programa, sus partes debajo, «Quitados» y «Cerrar lo público».
- Toca: `apps/web/src/programs/`, `apps/web/src/apps/`, `apps/web/src/info/`.
- Depende de: 5 y 7 · Skill: `superpowers:executing-plans` y `vectorlab-ux-skills:surfaces` · Sonnet, alto
- Se comprueba: quitar pide el nombre; cambiar a público avisa del cambio de dirección; cerrar no pide código; lo que se pierde se dice antes.
- Arin: nada.

**Paso 9 · Lo que escriben los extraños.** Tope de problemas y avisos, nota en el informe del Reparador y comprobación web sin seguir a otra dirección.
- Toca: `apps/api/src/problems/`, `apps/api/src/repairs/`, `apps/worker/src/checks/run-check.ts:21`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: 200 errores distintos en una hora dan 10 problemas y un aviso; una redirección a la red interna no se sigue; un registro trampa llega marcado como dato.
- Arin: nada.

**Paso 10 · Ataque.** La API como si estuviera asaltada: saltarse el código, pedir otro dueño, publicar sin permiso, leer secretos. Ningún secreto en registros, auditoría, estado ni respuestas. Depende de: 8 y 9.

**Paso 11 · Ensayo.** Además: Arin instala `vigia-prueba` en privado desde el móvil; ida y vuelta de la migración. Depende de: 10. Arin: esa instalación, sin ayuda.

**Paso 12 · Cierre.** Publica `v3.0.0-beta.5`. Depende de: 11.

---

## Bloque 6 — Vida del programa

**Consigue:** actualizar sin miedo, volver atrás, copias cada noche y demos que se limpian solas.

**Migración:** la que pida la versión nueva, si no cabe en lo del Bloque 5. Vuelta atrás: la regla general.

**A decidir en el Paso 1:** dónde viven las copias de antes de actualizar; a qué hora va cada tarea de la noche para que no choquen con la copia de Vigía (04:00) y Docker (04:40).

**Paso 1 · Plan detallado.** Depende de: Bloque 5 cerrado.

**Paso 2 · Versión nueva.** El worker mira cada 30 minutos; un aviso por versión, que se puede apagar.
- Toca: `apps/worker/src/programs/`, `packages/shared/src/alerts/`, `apps/web/src/programs/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: la misma versión no avisa dos veces; el resumen de cambios sale como texto.
- Arin: nada.

**Paso 3 · Actualizar.** Bajar, parar, copiar, cambiar, arrancar y probar. Si falla, la anterior con su copia.
- Toca: `apps/installer/src/jobs/update/`, `apps/web/src/programs/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: una entrega más antigua se rechaza; una versión rota deja la anterior con sus datos; apagar de golpe en cada paso.
- Arin: nada.

**Paso 4 · Volver atrás y base de fuera.** Solo a la anterior, y diciendo qué se pierde y desde cuándo.
- Toca: `apps/installer/src/jobs/rollback/`, `apps/web/src/programs/`.
- Depende de: 3 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: sin cambio de base, los datos siguen; con cambio, pide confirmar la fecha y guarda copia; una base de fuera no se toca nunca.
- Arin: nada.

**Paso 5 · Copias de cada noche.** Volcado, cifrado, 14 días y fuera de casa, con la pieza de copias que ya existe.
- Toca: `apps/backup/src/`, `infra/host/`, guion para recuperar una noche.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: se recupera una noche en la máquina virtual; el volcado sin cifrar no queda; la base de fuera se dice que no se copia.
- Arin: nada.

**Paso 6 · Datos de ejemplo y tope de la base.** Vuelta nocturna si la receta lo permite, y programa parado si su base se pasa.
- Toca: `apps/installer/src/nightly/`, `infra/host/programs/`.
- Depende de: 5 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: la primera vuelta guarda copia; con base de fuera no se puede activar; al pasar de `databaseMb` se para y abre un problema.
- Arin: nada.

**Paso 7 · Liberar espacio.** Protege las imágenes instaladas y las anteriores de cada programa.
- Toca: `infra/host/repairs/images-in-use.sh`, `apps/gatekeeper/src/docker/`.
- Depende de: 4 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: tras liberar, volver atrás sigue funcionando sin descargar nada.
- Arin: nada.

**Paso 8 · Ataque.** Versión más antigua, HorecaSO roto a propósito, corte de luz al actualizar, base llena y una copia que el panel intenta borrar. Depende de: 2, 6 y 7.

**Paso 9 · Ensayo.** Además: actualizar y volver atrás HorecaSO en el servidor, una noche completa de tareas y recuperar una copia. Depende de: 8. Arin: actualizar desde el panel.

**Paso 10 · Cierre.** Publica `v3.0.0-beta.6`. Depende de: 9.

---

## Bloque 7 — Cierre

**Consigue:** un segundo programa sin tocar Vigía, HorecaSO público con nombre propio y la v3 terminada.

**A decidir en el Paso 1:** cuál es el segundo repositorio (lo elige Arin).

**Paso 1 · Plan detallado.** Depende de: Bloque 6 cerrado.

**Paso 2 · «Preparar con Claude».** El botón y la skill `preparar-programa`.
- Toca: `apps/web/src/programs/`, `tools/preparar-programa/` (nuevo).
- Depende de: 1 · Skill: `superpowers:writing-skills` · Sonnet, alto
- Se comprueba: el enlace solo lleva el nombre del repositorio; la skill no sube nada sin el sí; un archivo trampa del repositorio no la manda; en el móvil dice que se hace desde el ordenador.
- Arin: nada.

**Paso 3 · El segundo repositorio.** Preparado, publicado e instalado sin cambiar código de Vigía.
- Toca: ese repositorio.
- Depende de: 2 · Skill: la nueva `preparar-programa` · Sonnet, alto
- Se comprueba: `git diff` de Vigía vacío.
- Arin: elegirlo, el sí para subir y un clic para hacer público su paquete.

**Paso 4 · Demo.** Las pantallas nuevas con datos inventados, sin instalar nada.
- Toca: `apps/web/src/demo/`, `e2e/demo/`.
- Depende de: 1 · Skill: `superpowers:test-driven-development` · Sonnet, alto
- Se comprueba: ninguna conexión hacia fuera, ningún dato real y ningún enlace a Claude activo.
- Arin: nada.

**Paso 5 · Documentos.** Los dos README, instalación, preparación de otro servidor, modelo de amenazas con la tabla del diseño, emergencia y ADR.
- Toca: `README.md`, `README.es.md`, `docs/`.
- Depende de: 3 · Skill: `superpowers:verification-before-completion` · Sonnet, alto
- Se comprueba: enlaces que funcionan, cada cifra con su origen, ningún dato privado.
- Arin: leer `README.es.md`.

**Paso 6 · Medición.** Memoria antes y después con el método de la v2, tiempo de instalar HorecaSO y cuánto aguanta Vigía con un programa bajo carga.
- Toca: `docs/medicion/consumo.md`.
- Depende de: 3 · Skill: `superpowers:verification-before-completion` · Sonnet, alto
- Se comprueba: por debajo de 500 MB en reposo y de 5 minutos al instalar. Lo que no se cumpla, se dice.
- Arin: nada.

**Paso 7 · Ataque final.** Toda la sección 16 del diseño de una vez, sobre la versión final, y la lista «Antes de abrir el primer programa público» punto por punto. Depende de: 4, 5 y 6. Arin: nada.

**Paso 8 · Ensayo final: HorecaSO público.** Solo si la lista está completa. Arin lo instala desde el panel sin ayuda, lo hace público y lo abre desde un móvil sin Tailscale. Depende de: 7. Arin: todo eso, y ensayar «Cerrar lo público» desde el móvil.

**Paso 9 · Cierre.** Publica `v3.0.0` y `docs/v3-success-metrics.md` con los 6 objetivos y su prueba. README y portafolio enlazan la dirección nueva. El enlace antiguo redirige; Render, Neon y el aviso cada 10 minutos se apagan. Depende de: 8. Arin: el sí para subir, y otro sí para cada cosa que se apaga.

---

## Del diseño a los pasos

«B3·P4» es Bloque 3, Paso 4. Los Ensayos y los Ataques comprueban además todo lo de su bloque.

### Sección 6: el instalador

| Regla | Paso |
|---|---|
| Contenedor de un solo uso, socket propio y un trabajo cada vez | B1·P8 |
| JSON de 16 KB como mucho, con esquema cerrado | B1·P6 y P8 |
| Siete trabajos y nada más; nunca una orden, una imagen ni un archivo de Docker | B1·P6 |
| Habla con Docker con datos, no con texto | B3·P2 |
| Cuatro tareas del servidor que el panel no puede pedir | Copia: B6·P5. Datos de ejemplo: B6·P6. Borrado a los 30 días: B3·P5. Vigilancia: B4·P6 |
| Código propio que la API no ve | B1·P6; alta en B1·P9 y P11 |
| `close-public` sin código | B1·P6 y B4·P5 |
| Cada código una vez; 5 fallos, 15 minutos, y sobrevive a un reinicio | B1·P6 y P8 |
| Alta con imagen temporal, fuera del panel y del chat | B1·P9 y P11 |
| Reiniciar, parar y arrancar con el código de siempre | B5·P5 |
| Regla 1: dueño por su número | B1·P7 |
| Regla 2: firma de ese repositorio, flujo de Vigía, `main`, máquinas de GitHub | B1·P1 y P7; con entregas reales, B2·P5 |
| Regla 3: imágenes por huella | B1·P7 y B2·P5 |
| Regla 4: `id` que no choca | B3·P4 |
| Regla 5: cabe en la memoria | B3·P4 |
| Regla 6: público solo con `allowPublic` firmado | B4·P5 |
| Regla 7: nunca una entrega más antigua; volver, solo a la anterior | B6·P3 y P4 |
| Regla 8: copia de 30 días antes de vaciar, sustituir o apartar | Quitar: B3·P5. Volver atrás: B6·P4. Datos de ejemplo: B6·P6 |
| Regla 9: sin cortafuegos no arranca nada | B1·P5 y P8 |
| Regla 10: ajustes sin saltos de línea y nombres permitidos | Valores: B1·P6. Nombres: B2·P2 y B3·P4 |
| Regla 11: más de 10 GB libres | B1·P6 y P8 |
| Jaula: permisos, solo lectura, `/tmp`, usuario, topes | B3·P2 |
| Jaula: dos redes propias sin IPv6 | B1·P5 y B3·P2 |
| Jaula: sin internet salvo que la receta lo pida | B1·P5, B2·P2 y B3·P2 |
| Jaula: ni puertos ni carpetas; solo la base tiene volumen | B2·P2 y B3·P2 |
| Jaula: usuario de la base sin mando; base sin root | B3·P3 |
| Jaula: disco aparte de 40 GB | B1·P4 |
| Jaula: parar al pasar de `databaseMb` | B6·P6 |
| Jaula: prioridad de procesador y sin intercambio | B3·P2 |
| Jaula: rango fijo; ni Vigía, ni casa, ni Tailscale, ni servidor; salida solo por 80, 443 y 5432 | B1·P5 |
| Jaula: nombres públicos y sin llegar al router | B1·P5 y B3·P2 |
| Jaula: etiquetas puestas por el instalador; base no manejable | B3·P7 |
| gVisor | Prueba: B1·P2. Uso: B4·P5 |
| Vigilancia: reglas cada 15 minutos | B4·P6 |
| Vigilancia: contenedor de prueba al publicar y cada noche | B4·P6 |
| Vigilancia: cierre solo y aviso; abrir con prueba y código | B4·P6 |
| Vigilancia: al encender, el túnel no arranca con los demás | B4·P6 |
| Estado sin secretos; el trabajo sigue si el panel se reinicia | B3·P4 y B5·P3 |
| Se va la luz: vuelve al último estado bueno | B3·P6 y B6·P3 |
| Secretos en archivo de root; se cambian, no se leen | B3·P3, B5·P3 y P8 |
| Lo que escribe un programa al fallar pasa por el filtro | B3·P4 y B5·P7 |

### Sección 7: direcciones y puertas

| Regla | Paso |
|---|---|
| Dominio distinto del de Vigía; el panel no pregunta | B4·P3 y B5·P6 |
| Nombre desconocido y `*.privado` por la pública: 404 | B4·P4 |
| Sin programas públicos, puerta y túnel apagados | B4·P4 |
| El túnel solo alcanza la puerta y Cloudflare por 7844, por cortafuegos | B4·P4 |
| El túnel se actualiza con Vigía, no solo | B4·P4 |
| «Cerrar lo público» sin código | B4·P5 y B5·P8 |
| Puerta privada por Tailscale; Caddy de Vigía sin cambios al instalar | B4·P2 |
| Cada puerta solo acepta su entrada | B4·P2 y P4 |
| Cabeceras de dirección borradas y escritas | B4·P2 y P4 |
| 12 MB y tiempos cortos | B4·P2 y P4 |
| Cambiar de privado a público avisa del cambio de dirección | B5·P8 |
| Cloudflare: túnel, permiso borrado, registros, llave limitada, HTTPS y protecciones | B4·P3 |

### Sección 12: peligros

| Peligro | Paso que lo frena | Paso que lo prueba |
|---|---|---|
| Puerta en la dirección de casa | B4·P4 (el túnel sale de dentro) | B4·P8 (escaneo) |
| Asaltan un programa público | B1·P2 y P5, B3·P2 | B3·P8, B4·P7 |
| Un programa intenta llegar a Vigía | B1·P5, B4·P6 | B1·P5, B3·P8, B4·P7 |
| Asaltan la API | B1·P6 y P7, B3·P5, B6·P3 | B5·P10 |
| Roban el GitHub de Arin | Nada se instala solo: B6·P2 y P3; jaula: B3·P2 | B6·P8 |
| Dependencia envenenada | B2·P3 y P4 | B2·P7 |
| Roban la cuenta de Cloudflare | B4·P4 | B4·P7 |
| Roban la llave de Cloudflare | B4·P3 | B4·P3 |
| Muchas visitas | B4·P3, B3·P2 | B7·P6 |
| Llenan la base de una demo | B1·P4, B6·P6 | B3·P8, B6·P8 |
| Un programa agota la memoria | B3·P2 | B3·P8 |
| Se cae GitHub o Cloudflare | B5·P4 y B4·P2 | B7·P7 |
| El instalador equivale a root: pequeño, sin red de escucha, solo durante el trabajo | B1·P8 | B1·P10 |
| Modelo de amenazas al día | Cada Ataque | B7·P5 |

### Sección 12: antes de abrir el primer programa público

| Punto | Paso que lo hace | Se confirma en |
|---|---|---|
| 1. Arreglos de la sección A de la auditoría de HorecaSO | B2·P6 (A2 y A3, en B3·P2 y B1·P5) | B7·P7 |
| 2. Docker al día y automático | B1·P3 | B7·P7 |
| 3. Jaula en verde y gVisor decidido | B1·P2, B4·P6 | B7·P7 |
| 4. Usuario fuera de `lxd` | B1·P3 | B7·P7 |
| 5. Escaneo desde otra red | B4·P8 | B7·P7 |
| 6. Ensayo de «Cerrar lo público», también desde el móvil | B4·P8 y B5·P11 | B7·P8, antes de abrir |

El programa de prueba se abre en B4·P8 con los puntos 2 a 6 hechos hasta donde existan; el 1 es solo de HorecaSO.

### Sección 16: comprobaciones

| Comprobación | Paso |
|---|---|
| Otro dueño | B1·P7, B2·P7 |
| Sin firma | B1·P7, B2·P7 |
| Firma de otro flujo u otra rama | B1·P7, B2·P7 |
| Huella cambiada | B1·P7, B2·P7 |
| Receta con campos de más | B2·P2 y P7 |
| Imagen root | B3·P2 |
| No cabe | B3·P4 |
| Público sin permiso | B4·P5 |
| `id` repetido | B3·P4 |
| Dos trabajos a la vez | B1·P8, B3·P4 |
| Versión más antigua | B6·P3 |
| Cortafuegos sin sus reglas | B1·P8 |
| Código malo, repetido o ausente | B1·P6 y P8 |
| Ajuste con saltos de línea | B1·P6 |
| Regla quitada a propósito: el túnel se cierra y avisa | B4·P7 |
| Escapada desde `cloudflared`, también con una ruta en la cuenta | B4·P7 |
| Llenar base, registros y memoria con Vigía respondiendo | B3·P8 |
| Desde dentro: API, base, portero, panel, otro programa, otra puerta, router y casa | B1·P5, B3·P8, B4·P7 |
| Desde fuera: nombre del panel, inventado y privado | B4·P7 y P8 |
| Cortar la luz en cada paso | Instalar: B3·P6. Actualizar: B6·P3 y P8 |
| HorecaSO roto a propósito | B6·P8 |
| Ningún secreto en registros, auditoría, estado ni respuestas | B1·P10, B3·P3, B5·P10 |
| Memoria antes y después | B7·P6 |
| Ensayo en la máquina virtual antes del servidor | B1·P3 a P9 y cada Ataque |
| Final: Arin instala HorecaSO sin ayuda y lo abre sin Tailscale | B7·P8 |

### Lo demás del diseño

| Diseño | Paso |
|---|---|
| §1 Objetivos 1 a 6 | 1: B7·P6 y P8. 2: B6·P3. 3: B4·P5 y B5·P8. 4: B3·P8 y B4·P7. 5: B7·P6. 6: B7·P3 |
| §2 Apagado en otras instalaciones hasta su preparación | B1·P8; Cloudflare, en B4·P3; oculto en el panel, B5·P6 |
| §5 Receta | B2·P2 |
| §5 Entrega, un paquete, Trivy, permisos separados y reconstrucción semanal | B2·P3 y P4 |
| §5 «Preparar con Claude» | B7·P2 |
| §8 Instalar | B3·P4; comprobación web y auditoría, B5·P3 |
| §8 Versión nueva, actualizar, volver atrás y base de fuera | B6·P2, P3 y P4 |
| §8 Reiniciar, parar y arrancar | B5·P5 |
| §8 Quitar y recuperar | B3·P5; pantalla, B5·P8 |
| §8 Datos de ejemplo | B6·P6 |
| §8 Liberar espacio | B6·P7 |
| §8 Lo que escriben los extraños | B5·P9 |
| §9 Memoria | B3·P4; en pantalla, B5·P6; medida, B7·P6 |
| §10 Pantallas y demo | B5·P2, P6, P7 y P8; B7·P4 |
| §11 Copias | B6·P5; antes de actualizar, B6·P3 |
| §13 Datos nuevos | B5·P3; entregas vistas, B6·P2 |
| §14 HorecaSO | B2·P6; mudanza final, B7·P9 |

## Riesgos que el mapa vigila

1. **Que la firma no se pueda comprobar en el servidor.** Es la primera ventana. Si falla, se para.
2. **Que el servidor se quede sin acceso.** Las reglas nuevas solo tocan el rango de los programas, y todo cambio lleva vuelta atrás.
3. **Que Docker cambie de cortafuegos o Tailscale cambie de orden.** La tabla es propia y su comprobación compara lo puesto con lo escrito.
4. **Que gVisor sea lento con HorecaSO.** Se sabe en la segunda ventana, y con cifras decide Arin.
5. **Que HorecaSO no esté listo.** Los Bloques 1 y 2 avanzan con `vigia-prueba`; solo B2·P6 espera.
6. **Quedarse sin memoria en el ordenador de Arin.** La máquina virtual gasta 2 GB: con ella encendida no se corren pruebas pesadas.

---

## Resultados de las pruebas del Bloque 1

Se rellena en B1·P1 y B1·P2.

| Prueba | Resultado | Qué decide |
|---|---|---|
| Firma desde el servidor, sin cuenta | **Pasa** (B1·P1, 2026-12-23): firma buena en 2,9 s (contenedor de 128 MB, sin cuenta); copia manipulada rechazada (`TLOG_BODY_ERROR`); sin firma, 404; sin red, falla | Se sigue con la v3 |
| gVisor con HorecaSO | **Pasa** (B1·P2, 2026-12-23): 319 pruebas en verde con y sin. Respuesta, p50 y p95 entre 1,47 y 1,75 veces (entrada de demo 5,6 → 9,3 ms; panel 14,7 → 21,7; mesas 8,4 → 13,7; reservas 7,6 → 13,0; productos 11,0 → 16,6). Memoria en reposo 81 → 107 MB; tras la medida 81 → 117 MB. Tope de 64 MB respetado (`exit=137 oom=true`) y con registros | Lo público usa gVisor. Queda puesto en el servidor |
| HorecaSO con PostgreSQL 18 | **Pasa** (B1·P2, 2026-12-23): 319 pruebas en verde en 18.7. La imagen de pruebas necesita además `Dockerfile` y `.dockerignore` (4 pruebas los leen) | Nada que arreglar en B2·P6 por la base |
