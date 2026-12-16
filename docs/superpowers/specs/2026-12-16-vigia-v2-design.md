# Vigía v2: menos ruido, más claro y con reparador

Fecha: 2026-12-16 · Pedido por: Arin · Estado: **APROBADO por Arin el 2026-12-16**

«Decidido» es lo que Arin eligió o aceptó en la conversación. «Decisión mía» es de Claude, y Arin puede cambiarla.

## 1. Qué se quiere y por qué

Hoy Vigía encuentra errores y la IA los explica, pero nadie los arregla. Hay 76 problemas abiertos y casi todos son ruido: arranques, pruebas y una app que no se usa. Arin no sabe cuáles importan ni qué hacer con ellos.

La v2 busca esto: **Claude vigila y repara, Arin autoriza.** Lo normal será ver 0 problemas, y un número querrá decir que algo falla de verdad.

Además, Vigía debe entenderse sin ser técnico y seguir siendo el proyecto estrella del portafolio de Arin (backend o fullstack).

### Objetivos

1. Después de la limpieza, 7 días seguidos sin ningún problema abierto que sea ruido.
2. De un problema a Claude trabajando en él: un clic y Enter.
3. Saber qué es cada app, para qué sirve y cuánto gasta sin preguntar a nadie.
4. Entrar desde el móvil con la cara o la huella.
5. Las entradas normales no hacen sonar el móvil. Las fallidas, una vez al día como mucho.
6. Añadir una app nueva sin tocar el código de Vigía.

### Fuera de esta versión

- Subir repos propios al servidor, volver a la versión anterior y apps que duermen. Es lo siguiente, con su propio diseño.
- Caja negra (mover una barra hacia atrás para ver el servidor antes de un fallo). El informe del Reparador ya guarda lo esencial de ese momento. Chat con la IA e informes en PDF, descartados por Arin.
- Automatizaciones de Eva y Mimbri, bandeja de decisiones y simulacros, que esperan a los 8 GB.
- Vigilar varios servidores. HorecaSO e infocampus-erp.
- Reparar solo, sin Arin delante, y aprobar arreglos de código desde el móvil.
- Cambiar el aspecto del resto del panel. Solo se rediseña la entrada.

### Lo que sería un fracaso

- Llegar a 0 escondiendo fallos reales.
- Que Claude pueda cambiar algo en el servidor sin el sí de Arin.
- Que la v2 gaste tanta memoria que no quepan las apps.

## 2. Límites

- Servidor de 4 GB. Vigía entera sigue por debajo de 500 MB (hoy, unos 250). No se añaden contenedores.
- Nada se abre a internet. Todo va por la red privada (Tailscale).
- Claude usa la suscripción de Arin en su ordenador. No hay clave de API de Claude en Vigía.
- El texto de los errores no es de fiar: puede traer órdenes trampa.
- Reglas de `CLAUDE.md`: archivos de 200 líneas como mucho, una ventana por paso, commits sin firma, un solo agente a la vez.
- Todo texto visible va en español y en inglés.

## 3. Enfoques considerados

### Quién repara

| Enfoque | A favor | En contra |
|---|---|---|
| **Vigía prepara el informe y Claude repara en el ordenador de Arin (elegido)** | Usa la suscripción. Claude ve el código. El servidor no carga con la IA | El ordenador tiene que estar encendido |
| Una app aparte (OrquestIA, en Rust) | Aprender Rust | Otro proyecto que mantener. Arin la descartó: lo quiere dentro de Vigía |
| Claude dentro del servidor | Siempre disponible | Necesita clave de pago o la cuenta de Arin en el servidor, y más memoria |

### Cómo se arregla algo del servidor

| Enfoque | A favor | En contra |
|---|---|---|
| **Lista cerrada de reparaciones; Claude propone y Arin aprueba con su código (elegido)** | Un error de Claude no puede salirse de la lista | Lo que no esté en la lista se hace a mano |
| Mando libre para Claude | Lo arregla todo | Una orden trampa en un registro podría dañar el servidor |
| Solo explicar | Sin riesgo | Deja el problema sin resolver |

### Cómo sabe Vigía qué es cada app

| Enfoque | A favor | En contra |
|---|---|---|
| **Ficha en etiquetas junto a cada app (elegido)** | Una app nueva se presenta sola. Va con su código | Hay que escribir la ficha |
| Escribirlo dentro de Vigía | Rápido al principio | Cada app nueva obliga a cambiar Vigía |

## 4. Fichas de las apps

Es la base de las cajas, la Info, el filtro de errores y el Reparador. Cada contenedor lleva etiquetas de Docker:

| Etiqueta | Qué dice | Si falta |
|---|---|---|
| `vigia.name` | Nombre para personas | El del contenedor |
| `vigia.about.es`, `vigia.about.en` | Para qué sirve, en una frase | «Sin descripción» |
| `vigia.kind` | `real`, `test` o `panel` | `real` |
| `vigia.group` | Caja a la que pertenece | «Sin clasificar» |
| `vigia.repo` | Repositorio, `dueño/nombre` | Sin botón de reparar código |
| `vigia.manageable` | Se puede reiniciar (ya existe) | No |

- El portero lee las etiquetas y las manda con el estado de cada app. Se validan; un valor inválido cuenta como ausente.
- Decisión mía: una app sin ficha cuenta como real, para no callar un fallo por descuido.
- Las piezas propias de Vigía (api, worker, gatekeeper, db, caddy) siguen sin poder reiniciarse desde el panel. La protección pasa del prefijo `vigia-` a una lista fija de servicios, comprobada en la API y en el portero. Así se pueden reiniciar las apps de prueba.

### Servidor por cajas

Decidido. La pantalla Apps pasa de lista a cajas: una por grupo, con icono, nombre, estado y gasto total. Dentro van sus apps. Las de prueba llevan la palabra «prueba». En el móvil, una caja por fila. Antes de construirla se hace un boceto y Arin lo aprueba.

### Gasto por app

Fallo conocido: el informe del portero manda vacíos la memoria y el procesador. Se corrige para que los mida una vez por minuto. Con eso vuelven el gasto en la lista, el aviso de «el panel gasta demasiado» y las tendencias. El porcentaje de procesador se calcula con dos muestras, no con la media desde el arranque.

## 5. Errores de verdad

### Que no nazca el ruido

- **Arranque.** Los errores de los primeros 5 minutos tras encender el servidor o instalar se guardan, pero solo abren un problema si se repiten después de ese rato (los 5 minutos son decisión mía).
- **Apps de prueba.** Sus errores van a un filtro «De prueba». No cuentan en el número, ni en la luz de estado, ni avisan.
- **Reglas de ruido.** Cada regla dice qué app o pieza, qué texto y por qué. Claude puede proponerlas y Arin las aprueba. Lo que callan se sigue contando y se ve en Ajustes, donde se pueden quitar.
- **Lo que una regla de ruido nunca puede callar en una app real ni en el servidor:** app caída, web caída, disco, memoria, temperatura, copias, accesos y cierre de un proceso por falta de memoria.

### Limpieza inicial

Se revisan los 76, uno por grupo, no se borran en bloque. Cada uno acaba arreglado, con regla de ruido o marcado como de prueba, con su motivo. Estos parecen reales y se investigan primero:

- Un proceso cerrado por falta de memoria el 2026-12-16 a las 06:49 UTC.
- El latido hacia el vigilante externo, que falló 13 veces.
- La lectura de la caducidad del certificado, que falla a diario.
- Un servicio de red que agota su tiempo al arrancar.
- Accesos fallidos desde este mismo ordenador con un usuario inventado.

### Webs lentas

Aviso nuevo: una web vigilada tarda más de 3 segundos en 5 comprobaciones seguidas. El límite se puede cambiar (los números son decisión mía).

## 6. Reparador

### Cómo se usa

1. Vigía detecta un fallo real y abre un problema.
2. En el problema, Arin pulsa «Reparar con Claude».
3. Se abre la terminal de su ordenador con `/reparar problema <id>` ya escrito. Arin pulsa Enter.
4. Claude lee el informe, busca la causa y dice qué haría.
5. Arin dice sí. Claude lo arregla y pasa las pruebas, o propone una reparación del servidor.
6. Vigía mira si el fallo vuelve. Si en 7 días no aparece, lo da por reparado. Si vuelve, lo reabre y avisa.

Reserva: un botón «Copiar texto». Desde el móvil, el botón es «Dejar para reparar» y el problema espera en la pantalla Reparador. Otro botón, «Revisión a fondo», pide a Claude que repase los datos de la semana. Solo mira y propone.

### Pantalla Reparador

Entrada nueva en el menú con tres partes: Para reparar, Esperando tu sí e Historial. El historial dice qué falló, qué se hizo y si volvió. Antes se hace boceto.

Arriba va el marcador (decidido): fallos encontrados, reparados y tiempo medio hasta repararlos, en los últimos 30 días. Solo cuentan fallos reales; los callados por una regla de ruido no suman como reparados. El tiempo va desde que se abre el problema hasta que se aplica el arreglo, sin los 7 días de espera. Sin datos suficientes dice «Aún no hay reparaciones».

### El informe

Qué falla y desde cuándo, cuántas veces, líneas antes y después, memoria y disco en ese momento, reinicios, cambios recientes, ficha de la app y la explicación de Groq. Los secretos se quitan con el filtro que ya existe. Tiene un tamaño máximo y dice si se ha recortado.

### Cómo se conectan Vigía y Claude

- El botón usa el enlace oficial de Claude Code (`claude-cli://open`) con `repo` y `q`. Solo escribe el texto; no lo envía. El enlace lleva el número del problema, nunca los registros.
- Una skill `reparar`, instalada en el ordenador de Arin, pide el informe con un programa pequeño del repositorio.
- Ese programa usa una **llave del Reparador**: se crea en Ajustes con el código de 6 cifras, se enseña una vez y se puede anular. Se guarda en el ordenador, solo legible por Arin, fuera de los repos. En la base solo queda su huella.
- La llave permite leer informes y dejar notas, propuestas y reglas de ruido por aprobar. No permite aprobar, reiniciar ni cambiar ajustes. Solo vale por la red privada, con límite de peticiones, y su uso queda en la auditoría.

### Reparaciones del servidor

Claude elige una de la lista y explica por qué. Aparece en «Esperando tu sí» y Arin la aprueba con su código de 6 cifras, también desde el móvil. La ejecuta el portero y queda en la auditoría.

- Lista inicial (decidido): reiniciar, parar y arrancar una app que lo permita, repetir la copia de seguridad y liberar espacio en el disco. Las tres primeras ya las sabe hacer el portero; las otras dos son nuevas.
- Liberar espacio solo borra imágenes de Docker que ningún contenedor usa. Nunca datos, volúmenes, copias ni la versión anterior de Vigía, que hace falta para volver atrás. Antes de aprobar se ve cuánto se liberaría.
- Repetir la copia no arranca si ya hay una en marcha.
- Ampliar la lista es un cambio de código con pruebas, nunca un ajuste.
- Una propuesta caduca a las 24 horas y solo se ejecuta una vez. Si la app cambió de estado mientras tanto, se vuelve a pedir.
- Lo que no esté en la lista se explica con los pasos para hacerlo a mano.

### Reparaciones de código

Claude trabaja en una rama del repositorio local. Nada se sube a GitHub sin el sí de Arin. El primer repositorio es el de Vigía, y sus cambios llegan al servidor como siempre, con una versión nueva.

### Contra las órdenes trampa

Los registros llegan marcados como datos, no como instrucciones. La skill prohíbe obedecerlos. La defensa de verdad es la llave limitada, la lista cerrada y el sí de Arin, porque un aviso escrito no basta.

### Papel de cada IA

Groq sigue dando la explicación corta en el panel. Claude hace el análisis serio y repara.

## 7. Entrada, icono y sesión

### Aspecto

Decidido: **«En tierra»**. Boceto aprobado en [design/mockups/login-faro](../../../design/mockups/login-faro/index.html).

- El faro está en la colina y el login en el suelo. El mar y el suelo se ven siempre.
- La luz del faro cambia entre claro y oscuro: parpadea, el haz se mueve y los colores cambian en 0,9 segundos. Sin movimiento si el aparato lo pide.
- Botón amarillo «Entrar». Ese amarillo como botón es una excepción solo de esta pantalla, y se apunta en `design/DESIGN.md`.
- Se conservan los avisos actuales de la entrada: sesión caducada, datos incorrectos y bloqueo por intentos.
- Icono nuevo: el faro, con una versión simple para tamaños pequeños. Sustituye a los cuatro archivos actuales.
- Número rojo en el icono de la app instalada con los problemas reales abiertos. Donde el aparato no lo admita, no sale nada.

### Cara o huella

- Se usa una llave de acceso (passkey) ligada al dominio del panel, con comprobación de cara, huella o PIN obligatoria. Primero se prueba en el iPhone de Arin; si no va, se queda la contraseña y se le dice.
- Un aparato se añade en Ajustes, ya dentro y con el código de 6 cifras. Se ve la lista y se puede quitar cualquiera, y eso cierra su sesión.
- Si no hay ningún aparato dado de alta, la entrada enseña directamente la contraseña.
- En esos aparatos la sesión dura 90 días desde el último uso (decisión mía). Con contraseña sigue como hoy: 30 minutos sin uso, 12 horas como mucho.
- Reiniciar, aprobar o cambiar la seguridad sigue pidiendo el código de 6 cifras, siempre.
- **Cerrar todas las sesiones** (decidido): un botón en Ajustes, con el código de 6 cifras, que cierra la sesión en todos los aparatos menos en el que se usa. Al acabar enseña la lista de aparatos con cara o huella, para quitar el que se haya perdido.

## 8. Dentro del panel

- **Idioma y claro/oscuro** siempre a la vista en el menú, con el mismo cambio suave.
- **Info** en el menú: una página con índice. Explica cada app (desde su ficha) y cada pantalla con sus botones, pasos y un ejemplo. Un «?» en cada pantalla lleva a su parte.
- **Avisos de entrada:** el móvil suena siempre la primera vez que entra un aparato nuevo, y si hay 5 fallos seguidos, una vez al día como mucho. El resto va contado en el resumen diario.
- **Móviles viejos:** se pueden quitar desde Ajustes.
- **Mientras no estabas** (decidido): al entrar, Inicio enseña dos líneas como mucho con lo que pasó desde la última visita: caídas, problemas nuevos, reparaciones y copias. Cuenta como visita nueva volver tras una hora o más (decisión mía). Si no pasó nada, dice «Todo tranquilo». Sale de los datos guardados, sin IA.
- **Compartir la demo** (decidido): al pegar el enlace en LinkedIn o WhatsApp sale una imagen con título y descripción.
- **Demo pública:** se arregla «Apps funcionando» y se añaden las pantallas nuevas con datos inventados. Allí el Reparador es solo una muestra y no abre nada.

## 9. Limpieza del servidor

### job-ops

Decidido: se quita del servidor, en este orden.

1. Copiar a este ordenador ofertas, búsqueda, currículum y ajustes, en una carpeta nueva. No se pisan los datos que ya hay.
2. Comparar el número de ofertas y abrir job-ops con la copia. Arin lo comprueba.
3. Solo con el sí de Arin, quitarlo del servidor, de las copias nocturnas nuevas y de los archivos de Vigía.
4. Las copias antiguas caducan solas, salvo que Arin pida borrarlas.
5. Cerrar en la red privada la entrada que usaba (puerto 3005). La copia de las reglas en el repositorio debe quedar igual que la consola de Tailscale.

Consecuencia: era la única app real de la prueba de cuatro semanas, que acababa el 2027-01-10. En `docs/v1-success-metrics.md` se apunta que se retiró, y la cuenta con apps reales vuelve a empezar cuando se suban los repos.

### Otros

- Quitar `vigia-test-app-1`, un resto viejo.
- **Hora del servidor** (decidido): `chronyd` apuntaba unas 400 líneas de error al día porque no llega al servicio de hora segura (puerto 4460). Se comprueba si el reloj va bien, se corrige la causa y se confirma que los errores paran. Los códigos de 6 cifras dependen de ello.
- **Medidas antiguas** (decidido): el código ya las borra al pasar de un año (`apps/worker/src/cleanup/cleanup.ts`). Solo se comprueba que la tarea corre en el servidor; la nota de `docs/IDEAS.md` está anticuada y se tacha.
- **Batería** (decidido): si el portátil lo admite, la carga se limita al 80 % y se mantiene tras reiniciar. Si no lo admite, se apunta y no se hace nada. A cambio, en un corte de luz aguanta algo menos.
- El disco tiene unos 120 GB sin repartir. Ampliarlo es fácil, pero ahora solo se usan 25 GB. Se deja para cuando se suban repos.

## 10. Datos nuevos

Todo lleva el servidor al que pertenece, como hasta ahora.

| Qué se guarda | Para qué |
|---|---|
| Ficha de cada app | Cajas, Info, filtro y Reparador |
| Reglas de ruido, con motivo y cuenta de lo callado | Errores de verdad |
| Reparaciones, con estado, propuesta, resultado y revisión | Reparador e historial |
| Llaves del Reparador, solo su huella | Conexión con el ordenador |
| Llaves de acceso y tipo de sesión | Cara o huella |
| Última visita | «Mientras no estabas» |

Una reparación pasa por: para reparar, en curso, esperando tu sí, vigilando, y reparada o fallida. El historial se guarda un año, como los problemas.

## 11. Si algo falla

| Qué pasa | Qué se ve |
|---|---|
| El botón no abre la terminal | Queda a la vista «Copiar texto» |
| El ordenador está apagado | El problema espera en «Para reparar» |
| La app no tiene repositorio en su ficha | Claude analiza, pero no ofrece cambiar código |
| Llave del Reparador anulada | La skill dice cómo crear otra en Ajustes |
| La reparación falla | Se guarda el motivo y el problema sigue abierto |
| La cara o la huella fallan | Se ofrece contraseña y código |

## 12. Cómo crece

- Una app nueva solo necesita su ficha: aparece en su caja, en Info y en el Reparador.
- Una reparación nueva es una pieza en la lista, con su prueba.
- Los datos ya van separados por servidor, así que vigilar otro no obligará a rehacerlos.
- El modo automático podrá usar el mismo informe y la misma llave, sin cambiar los permisos.

## 13. Orden de trabajo

Cada bloque deja algo que funciona y se publica. El plan los divide en pasos de una ventana.

| Bloque | Qué incluye |
|---|---|
| 1. Limpieza | job-ops y su entrada en la red, resto viejo, protección por lista, hora, comprobar el borrado de medidas, batería |
| 2. Fichas y gasto | Etiquetas, gasto por app, servidor por cajas |
| 3. Errores de verdad | Arranque, pruebas, reglas de ruido, webs lentas, avisos, los 76 |
| 4. Entrada | Login del faro, icono, número rojo, cara o huella, aparatos, cerrar todas las sesiones |
| 5. Más claro | Idioma y modo a la vista, Info, «?», «Mientras no estabas» |
| 6. Reparador | Informe, llave, skill, botón, pantalla, cinco reparaciones del servidor, marcador, revisión a fondo |
| 7. Cierre | Demo y su vista previa al compartir, README, documentos, medición y versión 2.0.0 |

Antes del bloque 6 se prueba en este ordenador que el enlace abre la terminal. Si no funciona, la v2 sale con «Copiar texto».

## 14. Cómo se comprueba

- Cada regla con su prueba, incluidas las negativas: la llave no puede aprobar, una regla no puede callar una app caída, una propuesta no se ejecuta dos veces, liberar espacio no toca datos ni la versión anterior.
- Un registro con una orden trampa llega al informe como dato y no cambia los permisos.
- La entrada se prueba en claro y oscuro, en los dos idiomas, de 320 a 1920 de ancho, con teclado y en el iPhone de Arin.
- Memoria del servidor medida antes y después.
- Ensayo final: se cambia por un rato la ficha de la app de prueba a `real`, se provoca un fallo y se recorre todo el camino hasta «reparado».
- Al acabar, el servidor pasa 7 días y se mira si el número de problemas dice la verdad.

## 15. Lo que queda a quien construya

Nombres internos, forma exacta de las tablas y rutas, biblioteca de passkeys, dibujo de los iconos de las cajas y reparto en archivos.
