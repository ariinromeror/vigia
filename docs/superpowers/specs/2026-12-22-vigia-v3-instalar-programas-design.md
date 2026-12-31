# Vigía v3: instalar programas desde el panel

Fecha: 2026-12-22 · Pedido por: Arin · Estado: **APROBADO por Arin el 2026-12-22**

«Decidido» es lo que Arin eligió o aceptó en la conversación. «Decisión mía» es de Claude, y Arin puede cambiarla.
En este documento el dominio de los programas se escribe `tudominio.com`. El real es un ajuste del servidor.

## 1. Qué se quiere y por qué

Hoy, poner un programa propio en el servidor exige la terminal, y Arin no la usa. Sus proyectos viven en servicios
gratuitos que se duermen y se reparten entre tres webs distintas.

La v3 busca esto: **elegir un repositorio, rellenar lo mínimo, pulsar un botón y que quede funcionando y vigilado.**
Sirve para enseñar los proyectos de Arin desde su propio servidor y con su nombre en la dirección.

Primer caso real: HorecaSO (pantallas, programa y base de datos), con datos ficticios y modo demo.

### Objetivos

1. Instalar HorecaSO desde el panel sin abrir la terminal, en menos de 5 minutos desde que se pulsa el botón.
2. Actualizar con un botón y, si la versión nueva falla, seguir con la anterior sin hacer nada.
3. Elegir por cada programa privado (solo Tailscale) o público (cualquiera con el enlace), y poder cambiarlo.
4. Que nadie que entre en un programa público pueda llegar a Vigía, a otro programa ni a los aparatos de la casa.
5. Vigía y las piezas nuevas siguen por debajo de 500 MB en reposo.
6. Un segundo repositorio se instala sin tocar el código de Vigía.

### Fuera de esta versión

- Repositorios de otras personas (decidido) y repositorios privados de Arin (aceptado: necesitan una llave más).
- Actualizarse solo con cada subida (decidido: avisa y Arin pulsa).
- Consola web y editar archivos del servidor (descartados para siempre).
- Bases que no sean PostgreSQL, archivos subidos por usuarios que haya que conservar, tareas programadas propias,
  varias copias de un mismo programa, y varios servidores.
- Mover la demo pública de Vigía al dominio nuevo (apuntado en `docs/IDEAS.md`).

### Lo que sería un fracaso

- Que el panel, si alguien lo asalta, pueda ejecutar cualquier cosa en el servidor.
- Que un programa deje sin memoria a Vigía o a los demás.
- Que instalar sea «un botón» pero antes haya que rellenar 20 casillas.
- Que quitar o actualizar un programa pierda datos sin avisar.

## 2. Límites

- 3,3 GB de memoria útil, unos 2,2 GB libres (2026-12-22). Procesador modesto de 4 hilos. 82 GB libres de disco.
- No se abre ningún puerto a internet ni en el router.
- Vigía es siempre privado y su dominio es otro que el de los programas.
- Repositorio público: sin IP, correos, nombres de equipos ni dominios reales.
- Reglas de `CLAUDE.md`: archivos de 200 líneas como mucho, una ventana por paso, un solo agente, commits sin firma.
- Todo texto visible en español y en inglés.
- HorecaSO no se instala hasta que los arreglos de su auditoría estén en su `main`. Hechos y probados el 2026-12-22, sin
  subir todavía.
- La función nace para el servidor de Arin. En otra instalación de Vigía está apagada y no se ve hasta correr su
  preparación, que exige Cloudflare y comprueba que las reglas del cortafuegos están puestas (decisión mía).

## 3. Enfoques considerados

### Quién instala

| Enfoque | A favor | En contra |
|---|---|---|
| **GitHub construye y Vigía baja lo ya hecho (elegido)** | El servidor casi no trabaja. Se comprueba el origen. Volver atrás no obliga a construir. Vigía ya publica sus imágenes así y firma su paquete (ADR 0014) | Cada repositorio se prepara una vez. Sin GitHub no se instala nada nuevo |
| Vigía baja el código y lo construye en el servidor | Lo más parecido a Render | Construir unas pantallas web pide mucha memoria y ahoga el servidor. El código ajeno (dependencias) se ejecuta en casa antes de estar encerrado |
| Una herramienta libre (Coolify, Dokploy) | Ya existe y hace mucho más | Otro panel con su entrada. Las comparativas le dan de 300 MB a 1 GB fijos. Mando total sobre el servidor; Coolify tuvo en 2026 varios fallos graves de ejecución de órdenes |

### Quién tiene el permiso de instalar

| Enfoque | A favor | En contra |
|---|---|---|
| **Un instalador aparte que arranca solo cuando hace falta (elegido, decisión mía)** | 0 MB en reposo. El portero no crece. Mismo patrón que las reparaciones del servidor (ADR 0022) | Una pieza más que publicar |
| Añadirlo al portero | Ninguna pieza nueva | La pieza más delicada crece y necesitaría salir a internet |
| Dárselo a la API | Lo más corto | Un fallo en la API sería el control total del servidor |

### Dónde va la base de datos

| Enfoque | A favor | En contra |
|---|---|---|
| **Una por programa (elegido, decisión mía)** | Aislada. Quitar, copiar o recuperar una no toca las demás | Unos 40–60 MB por programa (estimado) |
| Una compartida | Ahorra memoria con muchos programas | Un programa puede dejar sin conexiones a todos |
| Fuera (Neon) | No gasta memoria | Otra cuenta que configurar. Queda como opción (decidido) |

## 4. Cómo funciona, de un vistazo

```
 repositorio de Arin en GitHub
   subida a main → pruebas → construye → firma → publica la «entrega»
                                                      │
 Vigía  (red privada)                                 │ baja y comprueba
   web → API → portero → instalador (arranca, trabaja, se apaga)
                                                      │
 programas (cada uno en su jaula)  ◄──────────────────┘
   público:  visitante → Cloudflare → túnel → puerta pública  → programa
   privado:  Arin → Tailscale → Caddy de Vigía → puerta privada → programa
```

## 5. La receta y la entrega

### Receta: `vigia.app.json` en el repositorio

Dice qué partes tiene el programa y qué necesita. Es una lista cerrada, validada con el mismo esquema en GitHub y en
el instalador. Lo que no esté en el esquema se rechaza.

| Campo | Qué dice |
|---|---|
| `id`, `name`, `about` (es, en) | Identificador, nombre y frase para la ficha |
| `parts[]` | Cada parte: nombre, Dockerfile, puerto, ruta que atiende (`/`, `/api`), dirección de salud, memoria máxima |
| `task` | Imagen aparte, solo para preparar o cambiar la base. No se queda en marcha |
| `database` | `none` o `postgres`; y si admite una de fuera |
| `settings[]` | Cada ajuste: clave, texto (es, en), si es secreto, si es obligatorio y su origen |
| `databaseVersion` | Un número que sube solo cuando cambia la forma de la base |
| `commands` | `setup` (base vacía) y `upgrade` (solo si cambia `databaseVersion`), dentro de `task` |
| `demo` | Si se puede volver cada noche a los datos de ejemplo |
| `allowPublic` | Si el programa puede hacerse público. Por defecto, no |
| `internet` | Si necesita salir a internet. Por defecto, no |
| `databaseMb` | Tamaño máximo de su base. Por defecto, 1.024 |

Origen de un ajuste: `fixed` (valor escrito en la receta), `generated` (lo crea el instalador), `address` (la dirección
final), `database` (la cadena de conexión) o `ask` (se pregunta a Arin). Solo los `ask` salen en el formulario.

Los valores que hacen falta al construir (no secretos) van en el Dockerfile del repositorio, no en la receta.

Una receta **no puede pedir** carpetas del servidor, puertos, permisos especiales, otras redes ni el enchufe de Docker:
no hay campo para ello.

### Entrega

El trabajo de GitHub vive en el repositorio de Vigía como flujo reutilizable, y cada repositorio lo llama con un
archivo corto fijado a una versión exacta. En cada subida a `main`, si pasan las pruebas del repositorio:

1. Valida la receta, construye una imagen por parte y busca fallos conocidos (Trivy). Con uno grave que ya tenga arreglo,
   no se publica.
2. Escribe la **entrega**: receta, huella exacta (digest) de cada imagen, commit, fecha y resumen de cambios.
3. La firma con la atestación de GitHub, como el paquete de Vigía. Comprobarla en el servidor es nuevo: hoy el
   instalador de Vigía solo mira `SHA256SUMS`.
4. La publica en el registro de GitHub, todo en un solo paquete por repositorio.

Construir y firmar son trabajos separados: el que ejecuta código del repositorio y sus dependencias no tiene permiso para
firmar ni publicar. Solo se firma lo que está en `main`; una propuesta de cambio de un extraño nunca llega a firmarse.
Cada semana se reconstruye sola, aunque no haya cambios, para recoger arreglos de seguridad: sale como versión nueva.

Decisión mía: un solo paquete, porque GitHub los crea privados y hay que hacerlos públicos a mano una vez. Así es un
clic por repositorio. El plan debe confirmarlo con el primer paquete.

### Preparar un repositorio

Botón «Preparar con Claude»: abre la terminal del ordenador de Arin con el mismo mecanismo que «Reparar con Claude»
(`claude-cli://open`) y una skill nueva, `preparar-programa`. Claude escribe la receta, los Dockerfile que falten y el
archivo de GitHub, lo prueba y pide el sí de Arin antes de subir. En el móvil dice que se hace desde el ordenador.

## 6. El instalador

Es un contenedor de un solo uso con el enchufe de Docker. Lo arranca un socket de systemd del servidor
(`/run/vigia/installer.sock`, un trabajo cada vez), como las reparaciones del ADR 0022. La diferencia es que este sí lee
lo que le piden: un JSON de 16 KB como mucho, con esquema cerrado.

**Hace siete trabajos y nada más:** `install`, `update`, `rollback`, `configure` (privado o público, ajustes, vuelta
nocturna a los datos de ejemplo), `remove`, `restore` (recuperar un programa quitado) y `close-public` (cerrar lo
público). El panel solo le pasa el repositorio, la huella de la entrega, los valores de los ajustes y las opciones.
Nunca una orden, una imagen ni un archivo de Docker. Habla con Docker con datos estructurados y nunca compone una orden
de texto: varios de los fallos graves de Coolify vinieron de ahí.

Aparte, cuatro tareas del propio servidor, que el panel no puede pedir: copia nocturna de las bases, vuelta nocturna a
los datos de ejemplo, borrado de lo quitado hace más de 30 días y la vigilancia de la jaula (más abajo).

### El código lo comprueba el instalador

Hoy el código de 6 cifras lo comprueba la API, así que quien la asalte se lo salta. Para instalar no basta. El instalador
tiene **su propio código**, con una clave que solo puede leer root y que la API nunca ve. En la app de códigos de Arin
será una segunda entrada, «Vigía instalar». (Decisión mía.)

- Lo piden los siete trabajos menos `close-public`, porque cerrar siempre debe ser fácil.
- Cada código vale una vez. Tras 5 fallos se bloquea 15 minutos, y el bloqueo sobrevive a un reinicio.
- La clave se da de alta una vez, con una imagen temporal en el ordenador de Arin que se borra al escanearla. No pasa por
  el panel ni por el chat.
- Reiniciar, parar y arrancar siguen con el código de siempre.

### Reglas que el instalador comprueba por su cuenta

No se fía de la API. Están en su código o en `/etc/vigia/programs.conf`, que solo cambia root desde el servidor:

1. El repositorio es del dueño autorizado: el usuario de GitHub de Arin, por su número fijo y no solo por el nombre.
2. La entrega tiene una atestación válida de ese repositorio, hecha por el flujo de Vigía, desde `main` y en máquinas de
   GitHub. Sin atestación no se instala. No hay forma de saltárselo.
3. Las imágenes se bajan por huella exacta, nunca por etiqueta.
4. El `id` no choca con Vigía ni con otro programa.
5. Cabe en la memoria (sección 9).
6. Hacerlo público exige `allowPublic` en la receta firmada. Así, quien controle el panel no puede publicar un programa
   que Arin nunca marcó como publicable.
7. `update` nunca pone una entrega más antigua que la instalada. Para eso está `rollback`, y solo a la anterior.
8. Antes de vaciar, sustituir o apartar una base guarda una copia 30 días. Vale para quitar, volver atrás y la primera
   vuelta a los datos de ejemplo. Solo la tarea de limpieza del servidor borra esas copias.
9. Las reglas del cortafuegos de los programas están puestas. Si no, no arranca nada.
10. Los valores de los ajustes no llevan saltos de línea ni caracteres de control, y sus nombres salen de la receta
    firmada, con una lista de nombres prohibidos.
11. Quedan más de 10 GB libres en el disco antes de bajar nada.

### La jaula de cada programa

La configuración la escribe el instalador, igual para todos:

- Sin permisos especiales, sin poder ganar otros, archivos de solo lectura, `/tmp` en memoria, usuario sin privilegios
  (una imagen que arranque como root se rechaza), y topes de memoria, procesador y número de procesos.
- Dos redes propias, sin IPv6: una para las partes y otra entre el programa y su base.
- **Sin salida a internet**, salvo que la receta firmada la pida. Quien entre en un programa así no puede bajar
  herramientas, atacar a otros desde la casa ni sacar datos por su cuenta. HorecaSO no la necesita.
- Ningún puerto publicado. Ninguna carpeta del servidor. Solo la base tiene un volumen.
- El programa entra en su base con un usuario sin mando sobre ella: el administrador de PostgreSQL puede ejecutar
  órdenes, y ese usuario no. La base arranca directamente sin ser root.
- Las bases viven en un disco aparte, de 40 GB, sacado del espacio sin repartir del servidor (120 GB). Si un extraño
  llena la base de una demo, no llena el disco de Vigía. Al pasar de `databaseMb`, el programa se para y abre un problema.
- Vigía tiene prioridad de procesador sobre los programas, y ningún programa usa la memoria de intercambio.
- Las redes de programas salen de un rango fijo, y el cortafuegos les aplica siempre lo mismo: no llegan a la red de
  Vigía, a la casa, a la red de Tailscale ni al propio servidor. Los que piden internet salen solo por 80, 443 y 5432 (la
  última, para bases de fuera). Hoy la regla de la casa ya existe; la de Tailscale se añade.
- Los que piden internet usan servidores de nombres públicos. Hoy los contenedores pueden preguntar nombres al router;
  las reglas de los programas van antes que esa excepción y en el mismo bloque del cortafuegos, para que ellos no
  lleguen ni a eso.
- Las etiquetas de la ficha las pone el instalador, no el repositorio: `real`, caja con el nombre del programa,
  repositorio y manejable. La base nunca es manejable por separado.

**Una pared más para lo público (gVisor).** Todos los contenedores comparten el núcleo de Linux con Vigía: un fallo del
núcleo rompe cualquier jaula. gVisor pone un núcleo intermedio entre el programa y el de verdad. Gasta memoria (medidas
ajenas: de 15 a 46 MB por parte) y puede ir más lento. El bloque 1 lo prueba en este servidor. Se usa en las partes de
los programas públicos si HorecaSO pasa sus pruebas, los topes de memoria se respetan y responde en menos del doble de
tiempo. Si no, se le dice a Arin con las cifras y decide antes de abrir nada.

### La vigilancia de la jaula

Una regla puesta un día puede desaparecer con una actualización. Por eso se comprueba siempre:

- Cada 15 minutos se mira que las reglas del cortafuegos siguen ahí.
- Al hacer público un programa, y cada noche, un contenedor de prueba dentro de su red intenta llegar a Vigía, al
  servidor, al router, a la casa y a Tailscale. Tiene que fallar todo.
- Si algo no cuadra, **el túnel se cierra solo** y el móvil avisa. No se abre hasta que la prueba pase y Arin ponga su
  código.
- Al encender el servidor, el túnel no arranca con los demás: lo abre esta vigilancia después de comprobar.

### Estado y secretos

- El avance y el estado se escriben en `/var/lib/vigia/programs/<id>/`, sin secretos. El portero lo lee y la API lo
  enseña. Si el panel se reinicia a mitad, el trabajo sigue y el avance no se pierde.
- Si se va la luz a mitad, al arrancar se deshace lo que quedó a medias y se vuelve al último estado bueno.
- Los secretos van a un archivo por programa, solo legible por root. La API los recibe al rellenar el formulario, los
  pasa y no los guarda ni los escribe en registros o auditoría. En el panel un secreto se puede cambiar, no leer.
- Lo que un programa escribe al fallar pasa por el filtro de secretos antes de guardarse, y se enseña como texto.

## 7. Direcciones y puertas

Decidido: todos los programas usan el dominio del portafolio de Arin, distinto del de Vigía. El panel no pregunta.

| | Dirección | Quién entra |
|---|---|---|
| Público | `horecaso.tudominio.com` | Cualquiera |
| Privado | `horecaso.privado.tudominio.com` | Solo por Tailscale |

### Pública

Dos contenedores: `cloudflared`, que abre el túnel hacia fuera, y una puerta (Caddy) que reparte por nombre. La puerta
solo está en las redes de los programas públicos. Nombre que no conoce: 404. Los nombres `*.privado.*` también son 404.
Si no hay ningún programa público, los dos están apagados y el túnel no está conectado.

**El túnel también va en una jaula.** Quien controle la cuenta de Cloudflare puede pedirle al túnel que lleve a
cualquier dirección que `cloudflared` alcance, sin tocar el servidor. Por eso `cloudflared` solo alcanza dos cosas: la
puerta pública y las direcciones de Cloudflare por el puerto 7844. Lo impone el cortafuegos, no su configuración. Con la
cuenta robada se llega a lo que ya es público y a nada más. Se actualiza con las versiones de Vigía, no solo.

**Botón «Cerrar lo público»**, en Apps y sin código: corta el túnel al momento. Volver a abrir pide el código.

### Privada

El Caddy de Vigía atiende `*.privado.tudominio.com` en la dirección de Tailscale y lo pasa a otra puerta, que solo está
en las redes de los programas privados. El Caddy de Vigía se configura una vez y no cambia al instalar.

### Las dos

- Cada puerta solo acepta conexiones de su entrada (túnel o Caddy), para que un programa no la use para llegar a otro.
- La puerta borra las cabeceras de dirección que mande el visitante (`X-Forwarded-For` y `CF-Connecting-IP`) y escribe
  las dos con la real. Así un programa puede fiarse de cualquiera, también en privado. HorecaSO la usa para sus límites.
- Tamaño máximo de petición de 12 MB (la foto más grande de HorecaSO pide 11,5) y tiempos de espera cortos.
- Cambiar de privado a público cambia la dirección. El panel lo avisa antes.

### Preparación única en Cloudflare

Un paso guiado con Arin: crear el túnel (y borrar después el permiso con el que se creó), un registro `*` hacia el
túnel, un registro `*.privado` hacia la dirección de Tailscale y una llave limitada a ese dominio para los certificados.
Los registros que ya existen (portafolio, correo) mandan sobre el `*` y no se tocan. Con los comodines, instalar no
necesita hablar con Cloudflare, y Vigía no guarda ninguna llave que pueda crear túneles. Se activan también HTTPS
obligatorio y las protecciones gratuitas de Cloudflare (reglas contra ataques comunes y límite de visitas).

## 8. Lo que pasa en cada acción

Todas piden un código de 6 cifras (sección 6), quedan en la auditoría antes de empezar y silencian los avisos de ese
programa mientras duran.

**Instalar:** comprobar → bajar → crear base → preparar datos (`setup`) → arrancar → probar la salud → abrir la puerta →
crear la comprobación web. Si algo falla, se deshace entero y dice en qué paso y por qué.

**Avisar de versión nueva:** el worker mira cada 30 minutos si hay entrega nueva. Sale en Apps y en la página del
programa con el resumen de cambios. El móvil suena una vez por versión y se puede apagar en Ajustes.

**Actualizar:** bajar primero → parar → copia de la base → `upgrade` si cambia `databaseVersion` → arrancar → probar. Si
cambia y no hay `upgrade`, solo se admite en programas de demostración: se vuelve a los datos de ejemplo y el panel lo
avisa antes. Si algo falla, vuelve la versión
anterior con su copia de la base. El programa se corta unos segundos; no se tienen las dos versiones a la vez porque
no hay memoria para ello.

**Volver atrás:** solo a la versión inmediatamente anterior. Si la actualización no tocó la base, los datos se quedan
como están. Si la tocó, se recupera la copia de antes y se pierde lo escrito después: el panel lo dice con la fecha y
pide confirmarlo. Cómo se sabe: compara `databaseVersion` de las dos entregas.

**Con una base de fuera:** Vigía no la prepara, no la copia y no la cambia. Si una versión nueva cambia `databaseVersion`,
«Actualizar» queda parado hasta que Arin confirme que ya la cambió allí. Volver atrás tampoco toca esa base.

**Reiniciar, parar y arrancar:** actúan sobre el programa entero, en orden (la base se para la última y arranca la
primera). Un programa parado por Arin no abre problemas.

**Quitar:** pide escribir el nombre. Para y borra los contenedores, y guarda 30 días la base, los ajustes y la entrega.
En «Quitados» se puede recuperar.

**Volver a los datos de ejemplo:** solo si la receta lo permite, la base es la del servidor y Arin lo activa. Cada
noche, después de la copia, vacía la base y repite `setup`.

**Liberar espacio** (reparación que ya existe): debe proteger también las imágenes instaladas y las anteriores de cada
programa. Hoy borraría las anteriores.

### Lo que escriben los extraños

Con un programa público, cualquiera puede provocar errores y escribir texto en sus registros. Eso llega a Vigía, a Groq
y a Claude, así que:

- Como mucho 10 problemas nuevos por hora y un aviso al móvil por hora y programa. El resto se cuenta en uno solo.
- El informe del Reparador avisa de que ese texto lo pudo escribir un extraño. Siguen las defensas de la v2: va marcado
  como dato y Claude no puede aprobar nada.
- La comprobación web de un programa no sigue redirecciones a otra dirección. Hoy sigue hasta 3: un programa asaltado
  podría mandar a Vigía a mirar dentro de su propia red.

## 9. Memoria

- Cada parte tiene un tope. La base, 160 MB. El tope del programa es la suma y se ve antes de instalar.
- Decisión mía: se instala solo si se cumplen las dos cosas. La memoria disponible ahora menos el tope del programa deja
  400 MB libres. Y la suma de topes de todos los programas no pasa de 1.800 MB (ajuste del servidor). Los programas
  parados cuentan, porque se pueden volver a arrancar.
- Si no cabe, dice cuánto falta y qué programas ocupan sitio.
- Piezas nuevas en reposo (estimado, se mide): túnel 40 MB y dos puertas de 15 MB. Vigía usa hoy unos 310 MB, así que
  quedaría cerca de 380. El instalador, 128 MB como mucho y solo mientras trabaja.
- HorecaSO: tope previsto de 576 MB (programa 384, según su auditoría; base 160; pantallas 32). En reposo gastará
  bastante menos. Se mide al prepararlo y se ajusta.

## 10. Pantallas

Con `design/DESIGN.md`. **Antes de construirlas se hace un boceto y Arin lo aprueba.**

**Apps** (existe, tipo lista). Cada programa es una caja que lleva a su página. Gana el botón «Instalar programa», la
marca «Versión nueva», el enlace «Quitados» y, si hay algo público, «Cerrar lo público».

**Elegir repositorio** (nueva, tipo lista). Repositorios públicos de Arin con buscador:

| Estado | Botón |
|---|---|
| Listo para instalar | Elegir |
| Falta prepararlo | Preparar con Claude |
| GitHub lo está construyendo, o falló | Ver en GitHub |
| Ya instalado | Abrir su página |

**Instalar** (nueva, tipo formulario). Nombre, quién entra, los ajustes `ask` y la memoria. La dirección se ve ya
calculada mientras se escribe.

```
Instalar HorecaSO

Nombre       [ horecaso ]
Quién entra  (•) Privado: solo tú, por Tailscale
             ( ) Público: cualquiera con el enlace
Dirección    horecaso.privado.tudominio.com

Memoria: usará hasta 576 MB. Quedan 2,2 GB. Cabe.

[Instalar HorecaSO]
```

- Siempre empieza en privado. Si la receta no lo permite, «Público» sale apagado con el motivo.
- «Usar una base de datos de fuera» queda plegado, porque casi nunca hace falta.
- Después del código, la misma página enseña los pasos con su estado. Se puede cerrar y volver.
- Al acabar: dirección con «Abrir» y «Copiar enlace».

**Página del programa** (nueva, tipo detalle). Un programa es una sola cosa, aunque dentro tenga varios contenedores:
abrir, quién entra, versión y resumen de cambios, reiniciar, parar, arrancar, actualizar, volver a la anterior, ajustes y
quitar. Debajo, sus partes con estado y gasto; cada una lleva a la página de contenedor que ya existe (registros y
medidas), sin botones de parar. En las acciones que afectan a datos se dice qué se pierde.

La demo pública de Vigía enseña estas pantallas con datos inventados y no instala nada.

## 11. Copias

- Cada noche, antes de la copia de Vigía, el instalador vuelca la base de cada programa. La pieza de copias que ya existe
  las cifra, las guarda 14 días y las sube fuera. El volcado sin cifrar se borra al acabar.
- Las copias de antes de actualizar se guardan mientras exista la versión anterior.
- Una base de fuera no la copia Vigía, y el panel lo dice.
- Recuperar una noche concreta se hace a mano con un guion del repositorio, no desde el panel.

## 12. Qué puede salir mal y qué lo frena

| Peligro | Qué lo frena | Qué queda |
|---|---|---|
| Alguien busca una puerta en la dirección de casa | No hay ninguna. El túnel sale de dentro hacia fuera y la dirección de casa no se publica | Lo que ya cubre el modelo de amenazas |
| Asaltan un programa público | Jaula sin internet, redes separadas, cortafuegos, sin permisos, gVisor si pasa la prueba | Pueden leer y cambiar los datos de ese programa y lo que enseña su web. Para salir harían falta fallos desconocidos en gVisor o en el núcleo |
| Un programa público intenta llegar a Vigía | Otra red, otro dominio, otra puerta. Se prueba cada noche y, si falla, se cierra solo | Sus registros sí llegan a Vigía, como texto y con tope |
| Asaltan la API de Vigía | El instalador comprueba su propio código, solo admite programas de Arin firmados, no pone versiones viejas y guarda copia antes de tocar una base | Podrían ver el panel, cerrar lo público y reiniciar o parar. Si Arin teclea un código en ese momento, podrían gastarlo en otro trabajo de la lista |
| Roban el GitHub de Arin | Nada se instala sin que Arin pulse. La jaula limita el daño | Si Arin pulsa «Actualizar», entra lo del ladrón. El resumen de cambios ayuda a verlo |
| Una dependencia envenenada en un programa | Trivy, construcción sin permiso de firma, jaula sin internet | Una que nadie haya denunciado entra en ese programa, no en el servidor |
| Roban la cuenta de Cloudflare | El túnel solo alcanza la puerta pública | Podrían desviar el portafolio y ver lo que pasa por lo público. No llegan al servidor |
| Roban la llave de Cloudflare del servidor | Solo cambia nombres de ese dominio | Lo mismo, menos ver el tráfico del túnel |
| Muchas visitas o un ataque | Cloudflare delante, topes de memoria y procesador, prioridad para Vigía | El programa puede ir lento o caer |
| Llenan la base de una demo | Disco aparte, tope por base, vuelta a los datos de ejemplo | El programa se para hasta que se limpie |
| Un programa agota la memoria | Tope por parte: se reinicia solo ese | Vigía abre un problema |
| Se cae GitHub o Cloudflare | Lo instalado sigue. Lo privado no pasa por Cloudflare | Lo público no se ve hasta que vuelva |

Ningún sistema abierto a internet tiene riesgo cero. Lo que busca este diseño es que hagan falta varios fallos seguidos, y
que el primero se note.

El asalto al instalador equivale a root, igual que el portero. Por eso es pequeño, no escucha en red y solo vive durante
el trabajo. `docs/seguridad/modelo-amenazas.md` se actualiza con esta tabla.

### Antes de abrir el primer programa público

Todo tiene que estar hecho y comprobado. Si falta algo, no se abre:

1. Los arreglos de la sección A de la auditoría de HorecaSO, en la versión que se instala.
2. Docker al día y con sus actualizaciones de seguridad automáticas. Hoy no lo son, y hay una pendiente (2026-12-22). Es
   la pieza que sostiene la jaula. Reinicia los contenedores, así que va en la ventana de las 04:30.
3. La prueba de la jaula en verde y gVisor decidido.
4. El usuario del servidor fuera del grupo `lxd`, que no se usa y equivaldría a root.
5. El escaneo desde otra red, pendiente desde la v1, sin puertas abiertas.
6. Un ensayo de «Cerrar lo público», también desde el móvil.

## 13. Datos nuevos

| Qué se guarda en la base de Vigía | Para qué |
|---|---|
| Programas: repositorio, versión, anterior, quién entra, dirección, topes, estado | Pantallas y avisos |
| Trabajos: tipo, pasos, resultado, quién lo pidió | Avance e historial (un año) |
| Entregas vistas por repositorio | «Versión nueva» y no avisar dos veces |

Manda lo que hay en el servidor. Si la base de Vigía y el estado del instalador no coinciden, el panel enseña el del
instalador. Todo lleva el servidor al que pertenece, como hasta ahora.

## 14. HorecaSO, el primer caso

- **Partes:** `web` (pantallas, ruta `/`) y `api` (FastAPI, ruta `/api`, un solo proceso). Las pantallas ya llaman a
  `/api` en su misma dirección si no se les dice otra cosa.
- **Botones de demo:** solo salen si las pantallas se construyen con `VITE_DEMO_MODE=true`, y sin ellos no se puede
  entrar. El Dockerfile nuevo de las pantallas lo lleva puesto.
- **Preparar la base (`task`):** `neon_apply.py` y después `seed_demo_datos.py`. Va en su propia imagen con `scripts` y
  `sql`, porque la auditoría los quita de la imagen del programa. `seed_demo_datos.py` pide confirmar cuando la base no
  es local: se le pasa esa confirmación.
- **Cambios de la base:** no tiene un sistema para aplicarlos. Como es una demo, se resuelven volviendo a los datos de
  ejemplo.
- **PostgreSQL:** hoy se prueba con la 15 y el servidor usa la 18. Hay que pasar sus pruebas en la 18.
- **Ajustes:** conexión, clave de sesiones generada, dirección permitida y `DEMO_MODE`. Ninguno se pregunta. La clave de
  Groq no se pone, como pide la auditoría: la demo no usa la IA.
- **Salud:** `/api/health/live`, la dirección nueva que no toca la base.
- **Dirección del visitante:** `CLIENT_IP_HEADER=CF-Connecting-IP`, que la puerta escribe siempre.
- **Imagen del programa:** ya no arranca como root (usuario 10001) y no lleva claves dentro. Falta la de las pantallas.
- **Datos:** empieza con los de ejemplo. No se traen los de Neon, porque son ficticios.
- **Mudanza a mano:** parada después de sus arreglos de código (decidido). Los pasos 2 a 4 los sustituye la v3. Mientras
  tanto sigue en Render.
- **Al terminar:** el README y el portafolio enlazan la dirección nueva. El enlace de Vercel redirige a ella, y Render,
  Neon y el aviso cada 10 minutos se apagan solo con el sí de Arin.

## 15. Orden de trabajo

Cada bloque deja algo que funciona. Opus escribe el plan detallado de cada bloque cuando el anterior está cerrado, y
Sonnet lo ejecuta.

| Bloque | Qué incluye |
|---|---|
| 1. Cimientos | Pruebas cortas de la atestación y de gVisor, Docker al día, disco aparte, redes y cortafuegos, código propio, socket e instalador que solo comprueba |
| 2. Receta y entrega | Esquema, flujo de GitHub, HorecaSO preparado y publicado como entrega |
| 3. Instalar y quitar | Jaula, base, secretos, deshacer, recuperar. Desde el servidor, sin pantallas |
| 4. Puertas | Privada, después pública con un programa de prueba. Cloudflare con Arin. Vigilancia de la jaula y cerrar lo público |
| 5. Pantallas | Boceto, elegir, instalar, avance, página del programa, avisos |
| 6. Vida del programa | Versión nueva, actualizar, volver atrás, copias, datos de ejemplo, liberar espacio |
| 7. Cierre | «Preparar con Claude» con un segundo repositorio, HorecaSO público, demo, documentos, medición y versión 3.0.0 |

El bloque 1 empieza por lo dudoso: comprobar desde el servidor, sin cuenta de GitHub, la atestación de una imagen
pública. Si no se puede, se para y se decide con Arin. La regla de no instalar sin atestación no se afloja.

## 16. Cómo se comprueba

- Pruebas negativas del instalador: otro dueño, sin firma, firma de otro flujo u otra rama, huella cambiada, receta con
  campos de más, imagen root, no cabe, público sin permiso, `id` repetido, dos trabajos a la vez, versión más
  antigua, cortafuegos sin sus reglas, código malo, repetido o ausente, ajuste con saltos de línea.
- Se quita a propósito una regla del cortafuegos: el túnel se cierra solo y avisa.
- Desde `cloudflared` se intenta llegar a algo que no sea la puerta pública, también añadiendo una ruta en la cuenta de
  Cloudflare. Debe fallar.
- Un programa de prueba llena su base, sus registros y su memoria. Vigía sigue respondiendo.
- Desde dentro de un programa instalado se intenta llegar a la API, la base y el portero de Vigía, al panel por
  Tailscale, a otro programa, a la otra puerta, al router y a un aparato de la casa. Todo debe fallar.
- Desde fuera, por el túnel: el nombre del panel, un nombre inventado y un nombre privado. Todo 404 o sin respuesta.
- Cortar la luz (apagar de golpe la máquina de ensayo) en cada paso de instalar y actualizar.
- Una versión de HorecaSO rota a propósito: la anterior queda funcionando con sus datos.
- Ningún secreto en registros, auditoría, estado ni respuestas de la API.
- Memoria medida antes y después, con el mismo método que en la v2.
- Ensayo en la máquina virtual (`tools/vm`) antes del servidor.
- Final: Arin instala HorecaSO desde el panel, sin ayuda, y lo abre desde un móvil sin Tailscale.

## 17. Lo que queda a quien construya

Nombres internos, forma exacta de tablas, rutas y mensajes entre piezas, biblioteca para comprobar la atestación, rango de
las redes, formato de la entrega en el registro, servidor web de las pantallas de HorecaSO y reparto en archivos.
