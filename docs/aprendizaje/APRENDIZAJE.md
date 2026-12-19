# Aprendizaje

## Mapa de la v1 (10 bloques)
**Qué y por qué:** antes de tocar nada se escribió un mapa con los 10 bloques: qué consigue cada uno, qué necesita del anterior, qué entrega al siguiente y cómo se sabe que está terminado. El detalle de cada bloque se escribe al empezarlo, porque entonces ya se sabe lo que salió de los anteriores. El servidor va primero porque todo lo demás corre encima; el diseño va antes del código para no programar pantallas dos veces. El código vive en el ordenador de trabajo y el servidor solo ejecuta: tiene 4 GB y se usan para las apps vigiladas.

1. **¿Por qué no escribiste el plan detallado de todo el proyecto al principio?** Porque cada bloque depende de lo que salga del anterior; un plan detallado de 12 semanas se queda viejo enseguida. El mapa fija el orden y las entregas entre bloques, y el detalle se escribe justo antes, con información real.
2. **¿Por qué blindar el servidor antes de escribir código?** Porque lo primero que se instale ya queda protegido, y porque cambiar SSH o el firewall con apps en marcha es más arriesgado. Además el orden (llaves, luego Tailscale, luego firewall) evita quedarse fuera del servidor.
3. **¿Por qué no desarrollas dentro del servidor?** Tiene 2 núcleos y 4 GB, y esa memoria es para el panel y las apps que vigila. Programo y pruebo en mi ordenador; al servidor solo llega lo ya construido, y los comandos que lanzo allí van por SSH y los apruebo uno a uno.

## Agentes que ahorran tokens
**Qué y por qué:** el orquestador planifica; un agente barato (Haiku) lee y otro (Sonnet) programa pasos ya detallados. Así la ventana principal no se llena de archivos.

1. **¿Por qué usar un agente lector?** Para que los archivos grandes no entren en el contexto principal; solo vuelve un resumen con rutas.
2. **¿Cuándo NO compensa un subagente?** En tareas muy pequeñas: arrancar sin contexto cuesta más que hacerlas directamente.
3. **¿Por qué el programador solo recibe pasos detallados?** Un modelo más pequeño rinde bien con instrucciones concretas y mal improvisando diseño.

## Bloque 1 · Paso 1: plan del blindaje
**Qué y por qué:** se escribió el plan del blindaje en 12 pasos. El orden (llaves, luego Tailscale, luego SSH cerrado, luego firewall) hace que siempre haya una puerta abierta mientras se cierra la siguiente. Cada punto tiene una comprobación escrita antes del cambio: primero falla, después pasa, y así se demuestra que el cambio hizo algo. Los cambios que pueden dejarme fuera se deshacen solos a los 10 minutos si no los confirmo. Los comandos con `sudo` van en scripts que lanzo yo escribiendo mi contraseña; Claude solo lee el resultado.

1. **¿Cómo evitas quedarte fuera de un servidor al cambiar SSH o el firewall?** Cambio una cosa cada vez, pruebo con una sesión nueva sin cerrar la vieja, y antes de aplicar programo una vuelta atrás automática (`systemd-run` a 10 minutos) que solo cancelo si la prueba pasa. Además tengo acceso físico al teclado.
2. **¿Por qué no basta con UFW si usas Docker?** Docker escribe sus propias reglas y los puertos publicados se saltan UFW; además el tráfico de los contenedores no pasa por la salida del servidor. Por eso Docker publica por defecto solo en 127.0.0.1 y pongo reglas en la cadena `DOCKER-USER` para que los contenedores no lleguen a la red de casa.
3. **¿Cómo dejas que una IA trabaje en tu servidor sin darle tu contraseña de sudo?** Sin sudo puede mirar y comprobar. Lo que necesita sudo lo escribe como script en el repo, yo lo reviso y lo lanzo con `ssh -t` escribiendo mi contraseña, y el script deja un log que ella lee después. `sudo` sigue pidiendo contraseña siempre.

## Bloque 1 · Paso 2: repo con gitleaks y llave SSH
**Qué y por qué:** el repo nace con un candado (gitleaks) que rechaza cualquier commit con una clave o token, para que ningún secreto llegue nunca a GitHub. Para entrar al servidor se usa una llave SSH con frase de paso en vez de la contraseña: la llave no viaja por la red y, con frase, un archivo robado no sirve. Se comprobó la huella del servidor en su pantalla antes de aceptarlo, para no conectar con un impostor.

1. **¿Por qué una llave SSH es mejor que una contraseña?** La contraseña viaja al servidor y se puede adivinar o interceptar; con la llave solo se demuestra que se tiene el archivo privado, que nunca sale del ordenador, y se puede desactivar la contraseña del servidor.
2. **¿Para qué sirve la frase de paso si ya hay llave?** Cifra el archivo privado: si te lo roban, sin la frase no se puede usar.
3. **¿Cómo evitas subir un secreto por error a Git?** Un hook `pre-commit` ejecuta gitleaks sobre lo que se va a commitear y bloquea el commit si encuentra algo con forma de clave; lo probé con un token falso.

## Bloque 1 · Paso 3: comprobador de conexión, Lynis «antes», nombre y tapa cerrada
**Qué y por qué:** se midió la seguridad de partida con Lynis (60 sobre 100) para poder demostrar la mejora al final. Un script en el Mint dice en una pantalla si la llave, la conexión, el calor y la batería están bien, y se probó con pruebas automáticas (bats) escritas antes que el código. El servidor se llama `homelab` y no se duerme al cerrar la tapa, para funcionar como servidor de verdad.

1. **¿Por qué escribir la prueba antes que el código?** Si la prueba nunca falló, no sabes si prueba algo. Verla fallar y luego pasar demuestra que el cambio la arregló.
2. **¿Por qué medir con Lynis antes de cambiar nada?** Sin punto de partida no se puede demostrar mejora; el «antes» y el «después» son la evidencia del trabajo.
3. **¿Cómo haces que un script de shell sea fácil de probar?** Pones la lógica en funciones pequeñas y haces que el script solo ejecute `main` si no se carga con `source`; así bats carga las funciones y las prueba sin tocar el servidor.

## Bloque 1 · Paso 4: cuentas blindadas y repo en GitHub
**Qué y por qué:** las cuentas que controlan el proyecto (Google, GitHub, Cloudflare, Groq, Tailscale) usan app de códigos o passkey y no SMS, con códigos de recuperación en papel. Google va primero porque con ella se recuperan las demás. Después el repo se subió a GitHub con el correo privado de GitHub, tras revisar que no hubiera secretos ni datos de casa, y la rama principal quedó sin push forzado ni borrado, con escaneo de secretos y bloqueo de push con secretos.

1. **¿Por qué el SMS es un segundo paso débil?** Se puede interceptar o robar cambiando la SIM a otro teléfono, y no protege contra páginas falsas; una app de códigos o una passkey no viaja por la red del operador.
2. **¿Por qué revisar el historial antes del primer push a un repo público?** Lo que se sube queda copiado y visible aunque se borre luego; por eso se pasa gitleaks sobre todo el historial y se buscan datos personales antes de publicar.
3. **¿Para qué sirve proteger la rama principal?** Evita que un error o una cuenta robada reescriba o borre el historial con un push forzado, que es la prueba de lo que se hizo.

## Bloque 1 · Paso 5: Tailscale en servidor, Mint e iPhone, con reglas
**Qué y por qué:** los tres aparatos forman una red privada (Tailscale) y el servidor solo se alcanza por ella. Las reglas dicen que solo mis aparatos llegan al servidor, y solo a los puertos 22 y 443; el servidor no puede abrir conexiones hacia mis aparatos. El servidor lleva una etiqueta (`tag:homelab`) para que sus permisos no dependan de una persona, y Tailscale SSH va apagado porque uso OpenSSH normal con llave. Las reglas se guardan en el repo como copia oficial.

1. **¿Qué ventaja tiene una red privada tipo Tailscale frente a abrir puertos en el router?** El servidor no es visible desde internet: no hay puerto que escanear ni atacar, y solo entran aparatos autenticados de mi cuenta.
2. **¿Por qué etiquetar el servidor en vez de asignarlo a un usuario?** Las reglas se escriben sobre el rol y no sobre una persona, y su llave no caduca, que es lo que quiero en un servidor sin nadie delante.
3. **¿Por qué las reglas «deniegan por defecto» y por qué importa que el servidor no inicie conexiones?** Si alguien entra al servidor, no puede saltar a mi ordenador ni a mi móvil, porque ninguna regla le deja. Así un fallo en el servidor no se extiende.

## Bloque 1 · Paso 6: Tailnet Lock
**Qué y por qué:** se activó el candado de Tailscale: ahora un aparato nuevo solo entra si lo firma uno de mis dos aparatos de confianza (Mint y servidor), aunque alguien robe mi cuenta. Se guardaron en papel 3 claves para desactivarlo en una emergencia, y no se usó la aprobación manual de la consola porque Tailscale no permite las dos a la vez.

1. **¿Qué problema resuelve Tailnet Lock?** Sin él, quien controle la cuenta de Tailscale puede añadir un aparato suyo a mi red. Con él, hace falta además una firma criptográfica de un aparato mío, que guarda su clave en el propio aparato y no en la cuenta.
2. **¿Por qué las claves de desactivación van en papel y salen una sola vez?** Son la salida de emergencia si pierdo los aparatos de confianza; si estuvieran en un archivo o en un chat, quien lo robe podría apagar el candado. Se muestran una vez para que no queden guardadas en ningún sitio digital.
3. **¿Por qué no usar a la vez candado y aprobación manual de aparatos?** Son dos formas de decidir quién entra y Tailscale no deja combinarlas; elegí el candado porque la decisión depende de claves en mis aparatos y no de la cuenta.

## Bloque 1 · Paso 7: SSH endurecido
**Qué y por qué:** al servidor solo se entra con llave, con mi usuario y por Tailscale; sin contraseña, sin root y sin responder en la red de casa. Antes de aplicar, el script programó una vuelta atrás de 10 minutos y solo la cancelé después de probar con sesiones nuevas. Probé también que tras reiniciar vuelve a escuchar solo por Tailscale.

1. **¿Por qué desactivar la contraseña y el acceso de root por SSH?** Las contraseñas se adivinan por fuerza bruta y root es el usuario que todos atacan primero; con llave y un solo usuario permitido, el atacante necesita algo que no se puede adivinar.
2. **¿Por qué una vuelta atrás automática al tocar SSH?** Un error en la configuración te deja fuera de un servidor al que no tienes acceso físico; el temporizador deshace el cambio solo si no confirmas, así que el fallo se corrige solo.
3. **¿Por qué cambiar el socket de SSH y no solo `ListenAddress`?** En Ubuntu moderno systemd abre el puerto antes de arrancar SSH y le pasa el socket ya abierto, así que `ListenAddress` no sirve; hay que decir la dirección en el socket (y `FreeBind` para que arranque aunque Tailscale aún no tenga IP).

## Bloque 1 · Paso 8: Sistema
**Qué y por qué:** el servidor se actualiza solo (y se reinicia a las 04:30 si hace falta), castiga intentos repetidos con fail2ban, tiene menos servicios encendidos y ignora paquetes de red «raros» (redirecciones, rutas falsas). Dejé el wifi encendido porque el servidor aún no está por cable: apagarlo habría cortado la conexión.

1. **¿Por qué actualizaciones automáticas en un servidor?** La mayoría de ataques usan fallos ya conocidos y parcheados; si nadie está delante, lo seguro es que se parchee solo.
2. **¿Para qué sirve fail2ban si SSH ya exige llave?** Bloquea durante una hora a quien insiste, reduce ruido en los logs y protege si algún día se abre otra puerta de entrada.
3. **¿Por qué reducir servicios activos?** Cada servicio es código que puede tener fallos y que hay que parchear; si no lo uso, apagarlo quita superficie de ataque gratis.

## Bloque 1 · Paso 9 — Docker oficial y seguro

**Qué y por qué:** instalé Docker desde su repositorio oficial y lo dejé de modo seguro: mi usuario no está en el grupo `docker` (ese grupo equivale a ser root) y cualquier puerto que publique un contenedor sin decir IP queda solo en `127.0.0.1`, no abierto a toda la red. Además los logs tienen tope para que no llenen el disco.

1. **¿Por qué estar en el grupo `docker` es peligroso?** Quien puede hablar con Docker puede montar todo el disco en un contenedor y leer o cambiar cualquier archivo como root; equivale a sudo sin contraseña.
2. **¿Por qué el firewall normal no protege los puertos de Docker?** Docker añade sus propias reglas de red antes que las del firewall, así que un puerto publicado puede quedar abierto aunque el firewall lo «prohíba». Por eso se controla con la IP de publicación.
3. **¿Cómo comprobaste que la configuración funciona de verdad?** Con un contenedor de prueba publicando un puerto y mirando con `ss` en qué dirección escucha realmente (127.0.0.1), no solo leyendo el archivo de configuración.

## Bloque 1 · Paso 10 — Firewall y servidor aislado de la casa

**Qué se hizo y por qué:** se activó `ufw` con «todo cerrado hacia dentro» y una única puerta de entrada: la interfaz de Tailscale. Además se prohibió que el servidor (y sus contenedores) hablen con el resto de aparatos de la casa, salvo con el router para DNS y DHCP. Así, si alguien entra en el servidor, no puede saltar al móvil, la tele o el PC de casa. Como Docker se salta `ufw`, las mismas reglas se pusieron también en la cadena `DOCKER-USER`. Antes de aplicar se programó una vuelta atrás de 10 minutos por si el firewall dejaba fuera a Arin.

**Preguntas de entrevista:**
1. **¿Por qué aislar el servidor de la red local si ya hay firewall de entrada?** Porque el firewall de entrada no frena lo que sale. Con el aislamiento, un servidor comprometido no puede explorar ni atacar los demás aparatos de la casa (movimiento lateral).
2. **¿Por qué hace falta la cadena `DOCKER-USER`?** Docker escribe sus propias reglas de red antes que las de `ufw`, y los contenedores salen por la ruta de reenvío. `DOCKER-USER` es el sitio que Docker deja para reglas propias y se evalúa primero.
3. **¿Cómo evitas quedarte fuera al tocar el firewall?** Programando antes de aplicar una orden que lo desactiva sola a los 10 minutos, y cancelándola solo cuando una sesión nueva demuestra que el acceso funciona.

## Bloque 1 · Paso 11 — Cable, hoja de emergencia y puntos físicos

**Qué y por qué:** el servidor ya sale por el cable y tiene wifi y Bluetooth apagados: menos formas de entrar. Se escribió la hoja de emergencia (qué hacer si pierden el móvil, roban el servidor, se filtra una clave…). La BIOS y el router quedan apuntados como pendientes porque exigen estar delante de ellos. Por el camino apareció un fallo: el firewall volvía a poner un ajuste de red a 0 y deshacía el del Paso 8; se corrigió y se comprobó.

1. **¿Por qué apagar wifi y Bluetooth en un servidor?** Cada radio es una puerta de entrada más y el cable ya da la conexión. Apagarlas reduce la superficie de ataque sin coste.
2. **¿Por qué un archivo de red nuevo en vez de editar el del instalador?** Para no tocar lo que ya funciona (y las claves del wifi) y poder deshacerlo borrando un solo archivo.
3. **¿Por qué una hoja de emergencia con «cortar acceso» antes de «cambiar claves»?** Cambiar claves lleva tiempo y el atacante sigue dentro mientras tanto; primero se le echa, luego se limpia y se revisa.

## Bloque 1 · Paso 12 — Comprobación final y Lynis «después»

**Qué y por qué:** se midió otra vez la seguridad del servidor con la misma herramienta del principio (Lynis): sube de 60 a 70 y sin ningún aviso. El checklist entero da 34 aciertos y ningún fallo, y desde la red de casa no se ve ningún puerto abierto. Las pruebas físicas (tapa cerrada, quitar el cargador, reiniciar) y la BIOS y el router quedan apuntadas como pendientes porque Arin no estaba delante. El bloque se cierra diciendo claramente qué falta, no escondiéndolo.

1. **¿Por qué medir con Lynis antes y después?** Porque sin una cifra de partida no puedes demostrar que el trabajo sirvió; la nota «antes» y «después» convierte «lo he endurecido» en un resultado comprobable.
2. **¿Por qué probar un reinicio completo al final?** Porque muchos cambios (SSH atado a una IP, red por cable) funcionan «en caliente» pero fallan al arrancar; el reinicio demuestra que el servidor vuelve solo tras un corte de luz.
3. **¿Qué haces cuando una prueba no se puede hacer?** Lo dejas escrito como pendiente, con el motivo y el riesgo, en vez de marcarlo como hecho. Un registro honesto vale más que un 100 % falso.

## Bloque 2 · Paso 1 — Plan del diseño y del esqueleto del panel

**Qué y por qué:** se escribió el plan del Bloque 2 en 11 pasos. Primero se decide cómo se ve el panel (sistema de diseño y 13 bocetos que Arin aprueba) y solo después se programa: así no se rehacen pantallas. Luego nace el proyecto de código con pruebas desde el principio, el login con contraseña y código del móvil, y el primer despliegue en el servidor. El plan fija nombres, archivos y pruebas para que cada paso quepa en una ventana sin tener que volver a pensar lo ya decidido.

1. **¿Por qué diseñar todas las pantallas antes de programar?** Porque cambiar un dibujo cuesta minutos y cambiar código cuesta horas. Con los bocetos aprobados, el código sigue un modelo fijo y la interfaz queda coherente.
2. **¿Por qué ningún contenedor publica puertos?** Porque Docker se salta el firewall cuando publica. Caddy usa la red del propio servidor y escucha solo en la dirección de Tailscale; la API y la base de datos solo se alcanzan desde dentro de Docker. Menos puertas, y ninguna hacia la red de casa.
3. **¿Cómo evitas que roben una sesión o adivinen la contraseña?** Contraseña guardada con argon2id, código TOTP que no se puede usar dos veces, cookie que JavaScript no puede leer y que no viaja a otras webs, caducidad a los 30 min sin uso o a las 12 h, token CSRF y bloqueo que crece con cada fallo.

## Bloque 2 · Paso 2 — Sistema de diseño

**Qué y por qué:** antes de dibujar pantallas se decidió el «idioma visual» del panel: colores con una sola función cada uno, tamaños de letra, espacios, esquinas, sombras y cómo son los botones, campos, interruptores, menús y avisos. Todo queda en `DESIGN.md` y en un archivo de variables (`tokens.css`) que la web usará tal cual, así ninguna pantalla inventa un color o un tamaño. El contraste de cada color se calculó con la fórmula oficial (WCAG) y la página de muestra se comprobó en móvil y portátil, en claro y oscuro. Arin la aprobó en el navegador.

1. **¿Para qué sirven los «design tokens»?** Son variables con nombre (`--color-accent`, `--space-4`) que guardan cada decisión de diseño una sola vez. Las pantallas usan el nombre, nunca el valor: cambiar el tema oscuro o el color principal es tocar un archivo, no cien.
2. **¿Cómo te aseguras de que el semáforo sirve a alguien que no distingue colores?** Cada estado tiene tres señales: forma propia (círculo, triángulo, octógono), palabra («Todo bien», «Atención», «Problema») y color. Y el texto cumple un contraste mínimo de 4,5:1 sobre su fondo, calculado y apuntado en `DESIGN.md`.
3. **¿Por qué usar la letra del sistema en vez de una fuente web?** No hay nada que descargar (más rápido y menos peso en un servidor pequeño), encaja con una política de seguridad que solo permite recursos propios y en el iPhone se ve con su letra nativa. La personalidad la dan el color, el espacio y la letra de ancho fijo para los números.

## Bloque 2 · Paso 3 — Bocetos, tanda 1

**Qué y por qué:** se dibujaron las 6 primeras pantallas (entrar, asistente, inicio, servidor, apps y detalle de app) como páginas HTML estáticas, usando solo las variables de `tokens.css`. Antes de dibujar cada una se eligió su «plantilla» (formulario, resumen, análisis, lista o ficha), para que funcione como la gente espera. Todas cuentan la misma historia de ejemplo, e incluyen estados vacío y de error. Después se ordenaron los archivos según la ley nueva: un tema por archivo y ninguno de más de 200 líneas. Para demostrar que el aspecto no cambió, se compararon 56 capturas píxel a píxel antes y después. Arin las aprobó en el navegador.

1. **¿Cómo compruebas que una pantalla funciona en móvil y en escritorio sin mirarla a mano cada vez?** Con un script de Playwright que abre cada pantalla a 375 y 1280 px, en tema claro y oscuro y en cada estado. Comprueba que nada se sale por la derecha (`scrollWidth` frente a `clientWidth`), que no hay texto cortado en botones y que la consola no da errores, y guarda capturas para revisarlas.
2. **¿Cómo refactorizas sin romper nada visual?** Primero haces capturas de referencia. Luego reorganizas y repites las mismas capturas, y comparas píxel a píxel (aquí con Pillow, `ImageChops.difference`). Si las 56 salen idénticas, el cambio es seguro. Si una cambia, te dice exactamente cuál y en qué zona.
3. **¿Qué es un estado vacío bien hecho y por qué importa?** Es una pantalla que dice qué falta, cuándo se llenará y ofrece una acción, por ejemplo «Borrar la búsqueda» o «Comprobar ahora». Además mantiene el esqueleto de la página (cabecera, marco de la tabla), para que nada salte cuando llegan los datos. Una pantalla en blanco parece un fallo; un buen vacío guía al usuario.

## Bloque 2 · Paso 4 — Bocetos, tanda 2

**Qué y por qué:** se dibujaron las 7 pantallas que faltaban (problemas, detalle de problema, línea de tiempo, alertas y reglas, copias, auditoría y ajustes) reutilizando las piezas de la tanda 1, y se añadieron solo las que faltaban (etiquetas de filtro, interruptor, ajustes por secciones, aviso flotante). Antes de dibujar cada una se nombró su plantilla: lista, ficha o ajustes. Para no romper lo ya aprobado, se sacaron capturas de la tanda 1 antes de tocar nada y al final se compararon: idénticas. Arin probó los bocetos y pidió un cambio: en Alertas y Ajustes, cada opción del índice como vista propia en lugar de bajar por una página larga. Se arregló primero escribiendo una prueba que fallaba.

1. **Un usuario dice «al pulsar esto pasa algo raro». ¿Cómo lo abordas?** Primero lo reproduzco y mido qué cambia (aquí: dónde queda la página, qué sección se ve, qué opción está marcada). Así encontré la causa real: la marca se quedaba en la primera opción. También descubrí que la herramienta de prueba movía la página por su cuenta para llegar al botón; si no lo hubiera medido, habría «arreglado» algo que no estaba roto. Luego escribo una prueba que falla, arreglo y compruebo que pasa.
2. **¿Cuándo usas un índice que baja por la página y cuándo vistas separadas en una pantalla de ajustes?** Con pocas opciones y cortas, una sola página con índice puede bastar. Con secciones largas o muy distintas (cuenta, claves, avisos, mantenimiento), las vistas separadas son más ordenadas: ves solo lo que elegiste y la marca nunca miente. Además conviene guardar la sección en la dirección (`?section=…`), para que recargar o compartir el enlace te deje en el mismo sitio.
3. **¿Cómo diseñas un estado vacío cuando el usuario ha filtrado?** Mantengo la cabecera y el marco de la tabla para que nada salte. Digo qué no hay en palabras concretas («web no se ha caído en los últimos 30 días») y doy una salida de un clic, «Quitar los filtros», más la acción siguiente más probable. No lo trato como una primera vez: no repito explicaciones de bienvenida.

## Bloque 2 · Paso 5 — Monorepo, lint y CI

**Qué y por qué:** empezó el código. Se montó un solo repositorio con cinco partes (api, web, gatekeeper, worker y un paquete compartido con el contrato de la API), todas en TypeScript estricto y con una sola forma de comprobarlas: `pnpm typecheck`, `pnpm lint` y `pnpm test`. Node se instaló con `fnm` en el usuario, sin `sudo`, en la versión LTS más nueva (26.13.1), fijada en `.nvmrc`. El lint vigila la ley de Arin: ningún archivo de más de 200 líneas (se comprobó con uno de 205, que el lint paró). La primera prueba se escribió antes que el código y se vio fallar. En GitHub, el CI repite todo en cada cambio, revisa las dependencias y busca secretos en todo el historial. Cada acción va fijada por su huella exacta (SHA) y solo tiene permiso de lectura.

1. **¿Por qué fijar las GitHub Actions por SHA y no por versión (`@v4`)?** Una etiqueta como `v4` se puede mover a otro código, por ejemplo si alguien toma la cuenta del autor. Un SHA de commit apunta siempre al mismo código. El comentario con la versión es para personas, y Dependabot propone las subidas. Junto con `permissions: contents: read`, si una acción saliera mala, apenas podría hacer daño.
2. **¿Qué aporta un monorepo con un paquete compartido?** La api y la web importan el mismo contrato (`@vigia/shared`). Si cambio una respuesta de la API, `typecheck` falla al momento en todos los sitios que la usan, en vez de romperse en producción. Además hay un solo lockfile, un solo CI y una sola forma de trabajar.
3. **¿Por qué TypeScript 6.0.3 si ya existe la 7?** Porque typescript-eslint, el lint con información de tipos, todavía solo admite versiones menores que la 6.1. Prefiero una combinación que funciona y está fijada a la última versión sin su lint. Dependabot avisará cuando se pueda subir.

## Bloque 2 · Paso 6 — Configuración, base de datos y usuario por comando

**Qué y por qué:** el panel ya tiene sus cimientos. Lee su configuración de variables de entorno y la comprueba al arrancar. Si falta algo, dice qué variable es, pero nunca su valor. Tiene sus tablas (servidores, usuarios y sesiones) con una primera migración que deja apuntado el servidor «homelab». En las pruebas usa una base de datos Postgres en memoria (PGlite), y en el servidor usará la real. Las contraseñas se guardan con argon2id y el secreto del segundo factor va cifrado con AES-256-GCM. Además, un código ya usado no vale otra vez. El usuario se crea con un comando en la terminal: pide la contraseña sin mostrarla, pinta el QR y no guarda nada hasta que el móvil da un código correcto. Todo se escribió primero como pruebas que fallaban. Luego se comprobó con Node de verdad, fuera de las pruebas.

1. **¿Por qué argon2id para las contraseñas y no SHA-256?** SHA-256 es rapidísimo, y eso ayuda al atacante: con una tarjeta gráfica puede probar miles de millones de contraseñas por segundo. argon2id es lento a propósito y además gasta memoria (aquí 19 MB por intento), lo que hace muy caro probar en paralelo. Los parámetros van dentro del propio hash (`$argon2id$v=19$m=19456,t=2,p=1$…`), así que se pueden subir más adelante sin romper los hashes viejos. Para que no se note si un usuario existe, el login comprueba igualmente un `DUMMY_HASH` y tarda lo mismo.
2. **¿Qué aporta AES-GCM frente a AES-CBC para cifrar el secreto TOTP?** GCM cifra y además autentica: guarda una etiqueta que detecta cualquier cambio en los datos, y con otra clave el descifrado falla en vez de devolver basura. El IV tiene que ser aleatorio y no repetirse nunca con la misma clave, por eso va guardado junto al dato. El prefijo `v1:` permite cambiar de formato en el futuro sin tener que adivinar cuál es cada dato.
3. **¿Cómo pruebas un comando interactivo que pide contraseña y un código del móvil?** Separo la lógica de la terminal. La función recibe sus dependencias: de dónde lee las respuestas, dónde escribe, la hora y el generador del secreto. En la prueba le paso respuestas simuladas, un secreto conocido y una hora fija, y así puedo calcular el código correcto. Compruebo lo que se guarda y que la salida nunca contiene la contraseña ni el secreto. Aparte hago una prueba de humo con Node real, porque Vitest puede tapar fallos de cómo se cargan los módulos.

## Bloque 2 · Paso 7 — Login, sesiones, CSRF, bloqueo y cabeceras

**Qué y por qué:** el panel ya tiene puerta. Se entra con usuario, contraseña y código del móvil. Si algo falla, la respuesta es siempre la misma, así no se sabe si el usuario existe o qué dato estaba mal. Al entrar se crea una sesión que caduca a los 30 minutos sin uso o a las 12 horas como máximo. La cookie no se puede leer desde JavaScript y no viaja a otras webs, y en la base de datos solo se guarda la huella del token, no el token. Las peticiones que cambian algo deben venir del propio panel (cabecera `Origin`) y llevar un segundo token (CSRF). Tras 5 fallos, la cuenta espera 1, 2, 4… hasta 60 minutos, y además hay un límite de 10 intentos por minuto por IP. Todas las respuestas llevan cabeceras que impiden cargar scripts de fuera o meter el panel dentro de otra web. Las pruebas se escribieron primero y se vieron fallar. Para las caducidades se usa un reloj falso que se adelanta en la prueba, sin esperar de verdad.

1. **¿Por qué guardar en la base de datos el sha256 del token de sesión y no el token?** Si alguien roba una copia de la base de datos, no puede usar esas sesiones: tendría que encontrar un token cuya huella coincida, y con 32 bytes aleatorios eso es imposible. Basta un sha256 normal, sin argon2, porque el token no es una contraseña elegida por una persona, sino puro azar.
2. **¿Para qué sirve el token CSRF si la cookie ya es `SameSite=Strict`?** Es defensa en capas. `SameSite` depende del navegador, y una subweb del mismo dominio cuenta como «mismo sitio». Por eso, además, se exige que `Origin` sea exactamente el del panel y que la cabecera `x-csrf-token` coincida con la de la sesión. La comparación se hace en tiempo constante (`timingSafeEqual`) para que no se pueda adivinar por cuánto tarda la respuesta.
3. **¿Cómo pruebas que una sesión caduca a las 12 horas sin esperar 12 horas?** Inyecto el reloj: `buildServer(config, db, clock)` recibe una función que da la hora, y en la prueba es un objeto cuyo valor adelanto a mano (`clock.now += 20 * 60_000`). Así pruebo los bordes exactos (29 frente a 31 minutos, 11 h 40 frente a 12 h 01) en milisegundos y siempre igual.

## Bloque 2 · Paso 8 — Web: idiomas, tema y pantalla de entrar

**Qué y por qué:** el panel ya tiene cara. Hay una pantalla de entrar y una de inicio, en español e inglés, con tema claro y oscuro, idénticas al boceto aprobado. Ningún texto está escrito en el código: todo vive en dos archivos de traducción y el lint avisa si alguien escribe uno a mano. El tema se aplica con un archivo aparte antes de pintar para que no parpadee, y eso encaja con la regla de seguridad que prohíbe scripts dentro de la página. Se probó con pruebas de componentes y con un navegador de verdad contra un servidor de pruebas falso que nunca puede arrancar en producción.

1. **¿Por qué `theme-init.js` es un archivo externo y no un script dentro del HTML?** La política de seguridad (CSP) solo permite scripts propios; uno en línea quedaría bloqueado. Además hay una prueba que comprueba que el archivo y las funciones TypeScript dan el mismo resultado, para que no se desincronicen.
2. **¿Cómo evitas un bucle de redirecciones cuando la sesión caduca?** La web redirige a «Entrar» solo si tenía una sesión abierta, y al hacerlo borra el token. La segunda respuesta 401 ya no encuentra sesión y no vuelve a redirigir; una prueba lo comprueba.
3. **¿Cómo pruebas el login con código de móvil en un test de navegador sin esperar 30 segundos entre intentos?** El servidor de pruebas adelanta su reloj un paso de 30 s tras cada entrada correcta, y el test calcula el código del paso siguiente. Es un servidor aparte, con base en memoria, que se niega a arrancar en producción y no va en la imagen.

## Bloque 2 · Paso 9 — Imágenes, Compose, Caddy y publicación en GHCR

**Qué y por qué:** el panel ya está empaquetado y listo para instalarse en el servidor. Hay dos imágenes publicadas en GitHub: la de la API (que también sirve la web) y la de Caddy, que pone el candado HTTPS. Un archivo de Compose junta la base de datos, un paso de migraciones de una sola vez, la API y Caddy. Ningún contenedor abre puertos: Caddy escucha solo en la IP de Tailscale. Cada servicio recibe únicamente sus variables, todos tienen límite de memoria y el disco en solo lectura, y quitan todos los permisos especiales que no necesitan. Tres scripts sirven para crear los secretos sin mostrarlos, desplegar (con vuelta atrás si falla) y ver el estado. Antes de publicar, CI busca fallos conocidos con Trivy; encontró uno en una librería de Caddy y se corrigió.

1. **¿Por qué una imagen en varias etapas?** La primera instala todo, incluidas las herramientas de desarrollo, y construye la web. Otra instala solo lo de producción. La final copia únicamente lo necesario para ejecutar, así queda más pequeña y con menos piezas que puedan tener fallos. Por eso las pruebas y el servidor de pruebas se borran en la etapa de construcción: si se borraran en la final, seguirían escondidos en una capa anterior de la imagen.
2. **¿Por qué Caddy usa la red del host en vez de publicar el puerto 443?** Publicar en la IP de Tailscale falla al arrancar si Tailscale todavía no tiene IP, y Docker no lo reintenta. Con la red del host, Caddy se cae, Docker lo reinicia y entra cuando la IP ya existe. La API no publica nada: Caddy le habla por una red privada de Docker con IP fija.
3. **¿Por qué Trivy corre antes de subir la imagen y no después?** Si la imagen tiene un fallo alto con arreglo, no debe llegar al registro, porque el servidor podría descargarla. Escanear antes convierte el fallo en un CI rojo. Aquí pasó de verdad: una librería de red de Go dentro de Caddy estaba en una versión vulnerable y se forzó la versión corregida al construir.

## Bloque 2 · Paso 10 — Primer despliegue en el servidor

**Qué y por qué:** el panel ya vive en el servidor real y se abre desde el iPhone en `https://server.mimbri.com`, solo con Tailscale encendido. Se creó un nombre en DNS que apunta a la IP privada de Tailscale (una dirección que no se puede alcanzar desde internet) y un permiso de Cloudflare limitado a esa única zona y solo para DNS, con caducidad a un año. Con ese permiso Caddy pide solo su certificado de Let's Encrypt, sin abrir ningún puerto. Los secretos se escribieron con un script que no los muestra y quedaron en un archivo que solo lee root. El primer intento de nombre (`panel`) estaba ocupado por otro proyecto, así que se eligió `server`.

1. **¿Cómo consigue un certificado HTTPS un servidor al que no se puede llegar desde internet?** Con el desafío DNS: Let's Encrypt no entra al servidor, le pide a Caddy que cree un registro temporal en el DNS del dominio para demostrar que lo controla. Por eso hace falta un token de Cloudflare con permiso de editar DNS, y por eso se limita a una sola zona, con caducidad.
2. **¿Por qué el registro DNS es «solo DNS» (nube gris) y apunta a una IP 100.x?** La nube naranja haría pasar el tráfico por Cloudflare, que no puede llegar a una IP privada de Tailscale. Con la nube gris, cualquiera puede ver el nombre, pero la IP solo es alcanzable desde dentro de la red privada: sin Tailscale el navegador no llega.
3. **¿Por qué falló `docker compose run` y funcionó `exec` para crear el usuario?** `run` crea un contenedor nuevo, y la API tiene una dirección fija dentro de su red privada que ya usa el contenedor en marcha, así que Docker dice «Address already in use». `exec` entra en el contenedor que ya existe. Además, `cd /opt/vigia` fallaba porque se ejecuta antes del `sudo` y esa carpeta es solo de root; se resuelve pasando las rutas completas a `docker compose`.

## Bloque 2 · Paso 11 — Comprobación final del bloque

**Qué y por qué:** se cerró el Bloque 2 comprobando cada promesa con una prueba, no de memoria. El panel en reposo gasta 89 MB entre los tres contenedores, muy por debajo del tope de 500. La comprobación completa del servidor sigue en 34 de 34, así que desplegar el panel no ha debilitado el blindaje. Las pruebas de sesión, CSRF y bloqueo pasaron en el último CI. Se añadió la prueba P4 (el panel vuelve solo tras un reinicio), que se hará junto con P3. El aviso de Dependabot se revisó y se dejó apuntado porque solo afecta a una herramienta de desarrollo.

1. **¿Cómo mides la memoria de un contenedor sin permisos de Docker?** Cada contenedor es un grupo de control (cgroup) del kernel, y sus cifras se pueden leer en `/sys/fs/cgroup/system.slice/docker-<id>.scope/`. `memory.current` incluye la caché de archivos, que el kernel libera cuando hace falta; restando `inactive_file` de `memory.stat` sale la misma cifra que da `docker stats`. Para saber qué contenedor es cada uno, se mira el proceso que vive dentro.
2. **¿Qué haces con un aviso de seguridad en una dependencia que no puedes actualizar?** Primero miras por dónde llega (`pnpm why`): aquí era un esbuild viejo que solo trae drizzle-kit, una herramienta de desarrollo. Después miras si llega a producción (no: la imagen solo lleva dependencias de producción y Trivy da 0 hallazgos) y si el fallo se puede usar en tu caso (es del servidor de desarrollo de esbuild, que no se usa). Si el riesgo es real, lo fuerzas con un override; si no, lo apuntas con el motivo y la condición para revisarlo.
3. **¿Por qué no recortar ya los permisos del contenedor de la base de datos?** Porque hacerlo bien significa reiniciar la base real varias veces y comprobarla cada vez, con riesgo de dejar el panel caído para ganar poco, ya que el contenedor ya quita todos los demás permisos y no puede ganar privilegios nuevos. Una mejora de seguridad que no se puede verificar es una apuesta: se anota y se hace cuando se pueda probar.

## Bloque 3 · Paso 1 — Plan del portero, métricas en vivo y comprobaciones

**Qué y por qué:** se planificó el Bloque 3 en 11 pasos. La pieza central es el «portero», el único programa con acceso a Docker y a los datos del servidor. Solo obedece una lista cerrada de órdenes firmadas, así que si alguien entrase en la API no podría pedirle nada raro. El portero envía cada 5 segundos cómo está el servidor, la API lo reparte en vivo a la web y guarda un resumen por minuto para las gráficas. Un trabajador aparte comprueba que las webs responden, distingue cuándo una app de Render está dormida y apunta los cortes de internet. Dos decisiones de Arin: las webs de Render se añaden desde la lista de apps, y la salud del disco la lee una tarea pequeña del sistema, para que Vigía no necesite permisos de administrador.

1. **¿Qué es una firma HMAC con marca de tiempo y nonce, y qué ataque frena cada parte?** La firma es un resumen de la petición hecho con un secreto compartido: si alguien cambia un byte, la firma ya no cuadra. La marca de tiempo hace que una petición capturada solo sirva durante 30 segundos. El nonce es un número único por petición que el portero recuerda en esa ventana, así que reenviar la misma petición dentro de los 30 segundos también falla. Como el portero olvida los nonces al reiniciarse, además rechaza lo firmado antes de arrancar.
2. **¿Por qué el portero empuja las métricas en vez de que la API se las pida?** Porque así la API no necesita llamar al portero cada 5 segundos, y si el portero se calla se nota enseguida: si la última muestra tiene más de 30 segundos, el semáforo se pone en rojo. Las órdenes que se piden en el momento (lista de apps, logs) siguen yendo de la API al portero, también firmadas.
3. **¿Cómo distingues una app de Render dormida de una caída sin mantenerla despierta?** Las apps gratis de Render se duermen tras un rato sin visitas, y la primera petición las despierta despacio. Si la respuesta es buena pero tarda 10 segundos o más, está «dormida»; si no responde o da error 5xx, está «caída». Para no gastarle las horas gratis, se comprueba por defecto una vez por hora y nunca más de cada 10 minutos.

## Bloque 3 · Paso 2 — Firmas HMAC y anti-repetición

**Qué y por qué:** se creó la pieza que firma y comprueba los mensajes entre la API y el portero. Cada mensaje lleva la hora, un número único (nonce) y una firma hecha con un secreto que solo conocen los dos. Quien la recibe rechaza el mensaje si la firma no cuadra, si tiene más de 30 segundos (o viene del futuro), si el nonce ya se usó o si se firmó antes de que arrancara (porque al reiniciarse olvida los nonces). Va en el paquete compartido para que portero y API usen exactamente el mismo código, pero en una entrada aparte, porque usa la criptografía de Node y la web no debe cargarla.

1. **¿Por qué se compara la firma con `timingSafeEqual` y no con `===`?** Una comparación normal se para en el primer carácter distinto, así que tarda un poco más cuanto más se acierta. Midiendo esos tiempos un atacante podría adivinar la firma poco a poco. `timingSafeEqual` tarda siempre lo mismo. Como exige que las dos partes midan igual, antes se comprueba que la firma recibida tiene 64 caracteres hexadecimales.
2. **¿Por qué se comprueba la firma antes de apuntar el nonce?** Si se apuntara primero, cualquiera podría mandar peticiones falsas con nonces inventados y llenar el almacén (o gastar el nonce de una petición buena que aún no ha llegado). Así solo una petición con firma válida gasta un nonce, y una firma mala no deja rastro.
3. **¿Qué pasa si el almacén de nonces se llena?** Tiene un tope para no comerse la memoria. Los nonces caducan solos tras su tiempo de vida; si aun así se llega al tope con nonces vigentes, se rechaza la petición como `overloaded` en lugar de olvidar nonces vivos, porque olvidarlos abriría la puerta a repetir peticiones. Es preferible fallar cerrado y que se note.

## Bloque 3 · Paso 3 — Portero I: servidor firmado y lectura del host

**Qué y por qué:** ya existe la primera mitad del portero. Lee cómo está el ordenador (procesador, memoria, disco, red, batería, temperatura y salud del disco) mirando archivos que Linux ya ofrece en `/proc` y `/sys`, sin lanzar comandos ni pedir permisos de administrador. Para que otro programa se lo pregunte hay un servidor muy pequeño, sin framework, con una sola puerta: `POST /v1/ops/<operación>`. Comprueba en orden quién llama, la ruta, el tamaño, la firma, que la operación exista y el contenido; si algo falla, responde con un código con nombre y guarda el detalle solo en su registro. De la lista cerrada, por ahora solo funciona `getHostStatus`. Se probó con archivos de ejemplo y también en el Mint de verdad.

1. **¿Por qué el porcentaje de CPU necesita dos lecturas?** `/proc/stat` no da un porcentaje, da contadores de tiempo acumulado desde que se encendió el equipo. Con una sola lectura saldría la media desde el arranque. Restando dos lecturas se sabe cuánto tiempo pasó y cuánto estuvo parado en ese rato; lo demás es uso. Con la red pasa lo mismo, y si un contador baja se devuelve 0 en vez de un número negativo.
2. **¿Por qué `node:http` sin framework en el portero y Fastify en la API?** El portero tendrá el socket de Docker, que da casi tanto poder como ser administrador. Cada dependencia es código ajeno que podría traer un fallo, y con una sola ruta un framework aporta poco. La API tiene muchas rutas, sesiones y cookies, y ahí sí compensa.
3. **¿Cómo limitas el tamaño de una petición si el cliente puede mentir?** La cabecera `Content-Length` sirve para rechazar pronto, pero puede faltar cuando el cuerpo llega a trozos. Por eso también se cuentan los bytes según llegan y, al pasar de 16 KB, se deja de guardar y se responde 413. Además hay un tiempo máximo de 10 segundos, para que nadie ocupe el servidor enviando muy despacio.

## Bloque 3 · Paso 4 — Portero II: Docker, logs, reportero e imagen

**Qué y por qué:** el portero ya puede hablar con Docker a través de su socket (un archivo especial) sin instalar nada extra: lista las apps, mide su CPU y memoria, y puede reiniciarlas, pararlas o arrancarlas, pero solo si llevan la etiqueta `vigia.manageable=true`; el resto da error 403. También sirve los logs en directo y tiene un «reportero» que, por su cuenta, manda cada 5 segundos el estado del servidor y cada 15 el de las apps a la API, con firma. Se empaquetó en su propia imagen con límites estrictos (64 MB, disco de solo lectura, sin permisos extra) y se añadió una app de prueba al compose.

1. **¿Por qué los logs de Docker hay que «desmontar» y qué falla si no se hace bien?** Cuando el contenedor no usa terminal, Docker mezcla stdout y stderr en un solo flujo de trozos con una cabecera de 8 bytes que dice de cuál es y cuánto mide. Esa cabecera puede llegar partida entre dos paquetes de red, o dos trozos pueden venir juntos. Si se lee sin acumular, salen líneas cortadas o caracteres raros. Con terminal no hay cabeceras y se parte por saltos de línea.
2. **¿Por qué el reportero tiene una cola de 12 que descarta lo más viejo?** Si la API se cae, el portero no puede acumular envíos sin fin porque tiene solo 64 MB. Y una muestra de hace dos minutos ya no sirve de nada en un panel en vivo: es mejor perder lo antiguo que lo reciente. Se envía de uno en uno y en orden, para que un fallo no adelante datos nuevos a los viejos.
3. **¿Por qué `RestartCount` y la etiqueta importan al pedir la lista de apps?** Un contenedor que se reinicia en bucle pasa por «exited» entre intentos y parecería parado. Mirando el contador de reinicios y la marca de «reiniciándose» se muestra «reiniciándose», que es la verdad. Además, solo se deja actuar sobre contenedores con la etiqueta, así que aunque alguien consiguiera dar una orden firmada no podría parar la base de datos ni al propio portero.

## Bloque 3 · Paso 5 — Base de datos en paquete, ingesta firmada e histórico

**Qué y por qué:** la base de datos salió de la API a su propio paquete (`@vigia/db`) para que el worker pueda usarla también. La API ya recibe, solo del portero y con firma, el estado del servidor y de las apps; guarda la última muestra en memoria y una media por minuto en PostgreSQL. Con eso ya puede devolver el histórico para las gráficas (1 hora a 1 año). Caddy esconde esas rutas internas a internet.

1. **¿Por qué la ingesta exige IP de origen y firma, y no solo una de las dos?** Son dos defensas distintas. La IP detiene a quien no está en la red interna; la firma detiene a quien llegue desde dentro (otro contenedor comprometido) sin conocer el secreto. Si una falla, la otra sigue protegiendo. Además Caddy responde 404 a esas rutas desde fuera, una tercera capa.
2. **¿Por qué se guarda una media por minuto y no cada muestra de 5 segundos?** Cada 5 s son unas 17 000 filas al día solo del servidor; en un año, más de 6 millones, en un portátil de 4 GB. Con una por minuto son 525 000 al año y las gráficas se ven igual. Las muestras de 5 s solo se necesitan «en vivo» y viven en memoria.
3. **¿Por qué mover la base de datos a un paquete en lugar de que el worker importe desde la API?** Una app no debe depender de la carpeta interna de otra: si la API cambia, rompe al worker sin avisar. Un paquete compartido tiene una puerta de entrada clara (`index.ts`), sus propias pruebas y sus migraciones en un solo sitio.

## Bloque 3 · Paso 6 — WebSocket en vivo, apps y logs por el portero

**Qué y por qué:** la API ya puede enseñar el servidor «en directo». Hay una conexión especial (`/api/live`) que se queda abierta y empuja al navegador cada muestra nueva del servidor y de las apps, y las líneas de log de una app. Solo entra quien viene de la web del panel y tiene sesión. La API ya sabe hablar con el portero (cliente firmado) y hay dos rutas para ver las apps. Si dos personas miran los logs de la misma app, se abre un solo flujo hacia el portero, y se cierra cuando se va el último.

1. **¿Por qué los datos en vivo no renuevan la sesión?** Si cada muestra contara como «uso», una pestaña olvidada abierta mantendría la sesión viva para siempre y la caducidad de 30 minutos no serviría. Por eso la conexión solo mira si la sesión sigue válida (`peekSession`, sin escribir) cada 60 segundos y se cierra con el código 4401 cuando caduca.
2. **¿Por qué se comprueba el `Origin` en un WebSocket?** Los navegadores mandan las cookies también cuando otra web abre un WebSocket hacia tu dirección, y el WebSocket no pasa por la protección CSRF normal. Comprobar que el `Origin` es exactamente la web del panel evita que una página ajena use tu sesión (se cierra con 4403).
3. **¿Por qué un solo flujo de logs compartido por app?** Cada flujo abierto hacia el portero gasta memoria y una conexión a Docker, y el servidor es pequeño. Con un reparto compartido, 5 pestañas viendo la misma app cuestan lo mismo que una, y al irse la última se cancela el flujo para no dejar conexiones colgadas.

## Bloque 3 · Paso 7 — Worker: comprobaciones web, Render y cortes de internet

**Qué y por qué:** hay un nuevo programa, el worker, que cada minuto mira qué comprobaciones web toca hacer y las ejecuta, y cada 15 segundos comprueba si hay internet en casa. Cada resultado es «funciona», «dormida» o «caída». «Dormida» es para las webs gratis de Render, que se apagan solas y tardan un minuto en despertar: si responden bien pero tardan 10 segundos o más, no se cuentan como caídas. Los cortes de internet se apuntan con hora de inicio y fin. La API ya tiene rutas para crear y ver comprobaciones y para ver el porcentaje de tiempo activo de una app. Cada noche se borra lo viejo.

1. **¿Por qué «dormida» no cuenta como caída?** La documentación de Render dice que una web gratis se apaga a los 15 minutos sin visitas y tarda un minuto en volver. No documenta ninguna señal especial al despertar, así que la señal es el tiempo: respuesta correcta pero lenta = dormida. Una web caída de verdad no responde, da error o agota el tiempo. En el porcentaje de disponibilidad, dormida cuenta como activa.
2. **¿Por qué un corte de internet necesita dos sondas fallidas seguidas?** Una sola sonda puede fallar por un fallo puntual de red y daría alarmas falsas. Con dos seguidas, a dos destinos distintos, es un corte de verdad, y se apunta con la hora de la primera que falló. Si el worker se reinicia con un corte abierto, lo continúa en vez de abrir otro.
3. **¿Por qué las webs de Render se comprueban cada hora y no cada minuto?** Cada visita despierta la web y gasta sus horas gratis. Comprobarla a menudo la mantendría despierta sin parar. Por eso el mínimo es 10 minutos y el valor normal una hora, con 90 segundos de paciencia para que le dé tiempo a despertar.

## Bloque 3 · Paso 8 — Semáforo v1, inicio y servidor en la web

**Qué y por qué:** el panel ya enseña el estado del servidor de un vistazo. Un semáforo (verde, amarillo o rojo) junta las señales del servidor, de las apps y de las webs vigiladas y da una frase en palabras sencillas. La web recibe los números por la conexión en vivo y se reconecta sola si se corta; si la sesión caduca, vuelve a «Entrar». Inicio y Servidor muestran los números del momento y gráficas con periodos de 1 hora a 1 año. Si el portero deja de informar, sale un aviso en rojo con la hora.

1. **¿Por qué las reglas del semáforo son una función pura en `shared` y no código dentro de la API?** Una función que solo recibe datos y devuelve el resultado se prueba sin base de datos ni red, con casos como «disco 86 %» o «host de 31 s». Además la API y la web pueden usar la misma regla sin copiarla, y cada regla queda en una tabla fácil de leer y de cambiar.
2. **¿Por qué la API recalcula el semáforo cada 5 segundos aunque no llegue nada nuevo?** El fallo que se quiere detectar es justo que el portero se calla: no llega ningún dato, así que ningún dato puede disparar la alarma. Solo el paso del tiempo lo detecta (más de 30 s sin medida). Se reenvía solo si cambia, para no gastar red.
3. **¿Por qué la web pone esperas crecientes (1, 2, 5, 10 s) al reconectar y no reintenta sin pausa?** Si el servidor se cae, miles de reintentos seguidos lo agobian al volver y gastan batería. Las esperas crecientes dan tiempo a recuperarse y el tope de 10 s hace que el panel vuelva rápido. El cierre 4401 no se reintenta: reconectar con una sesión caducada solo daría el mismo error.

## Bloque 3 · Paso 9 — Apps, detalle de app y webs vigiladas en la web

**Qué y por qué:** el panel ya tiene la pantalla de Apps: una lista con los programas del servidor y, mezcladas, las webs de Render que Vigía vigila (con la etiqueta «En Render»). Cada una abre un detalle con cifras, registros en vivo, el resultado de la última comprobación y 30 barras de días. Desde ahí se añade una web con un formulario lateral y se borra con una pregunta que dice su nombre. Se dibujó un boceto primero y Arin lo aprobó antes de programar, para no rehacer código por una cuestión de aspecto.

1. **¿Por qué «dormida» y «caída» se muestran distinto en una web de Render?** Render apaga las webs gratis y tardan un minuto en despertar. Si se pintara como caída, habría alarmas falsas cada día; por eso «dormida» lleva otro color, otro icono y otra palabra, y la web nunca depende solo del color.
2. **¿Por qué la vista de registros guarda solo las últimas 1000 líneas y se da de baja al salir?** Un registro en vivo crece sin parar y llenaría la memoria de la pestaña; con un tope, gasta siempre lo mismo. Y si no se da de baja al salir, el servidor seguiría enviando líneas a una pantalla que ya nadie mira.
3. **¿Por qué se escribe primero la prueba y se ve fallar?** Una prueba que nunca ha fallado no demuestra que detecte el error. Verla en rojo prueba que mide lo que dice medir; después, al ponerse en verde, se sabe que fue el código nuevo y no una casualidad.

## Bloque 3 · Paso 10 — Despliegue en el servidor, salud del disco

**Qué y por qué:** el portero y el worker ya corren en el servidor de casa. Se añadió una tarea que cada hora guarda la salud del disco en un archivo que el portero solo lee, porque el portero no tiene permisos de administrador y no debe tenerlos. Los secretos nuevos se crearon dentro del servidor sin mostrarse. Se comprobó desde fuera que la parte interna no se ve (404), que no hay puertos nuevos y que la memoria total queda en unos 197 MiB.

1. **¿Por qué la salud del disco la escribe una tarea del sistema y no el portero?** Leer el disco con `smartctl` exige root. Si el portero lo hiciera, tendría que ser root, y es el único con acceso al socket de Docker: un fallo ahí daría el control total. Con un temporizador de root que escribe un archivo de solo lectura, el portero se queda sin privilegios y el riesgo no crece.
2. **¿Por qué se escribe el archivo en uno temporal y luego se renombra?** `mv` dentro del mismo disco es atómico: quien lee ve el archivo viejo entero o el nuevo entero, nunca uno a medias. Si el portero leyera mientras se escribe, vería un JSON roto y mostraría un falso fallo de disco.
3. **¿Por qué `smartctl` se da por bueno mirando el JSON y no su código de salida?** Su código es un conjunto de banderas: devuelve distinto de 0 aunque el disco esté bien (por ejemplo, avisos antiguos en el registro). Fiarse del código daría falsas alarmas; el campo `smart_status` del JSON es la respuesta real.

## Bloque 3 · Paso 11 — Comprobación final y cierre del Bloque 3

**Qué y por qué:** se cerró el Bloque 3 con pruebas reales: el panel se miró en el móvil (las cifras cambian solas), las pruebas automáticas pasan todas y la lista del servidor da 32 aciertos y 2 fallos conocidos (cable desconectado, va por WiFi). Tres pruebas a mano (corte de internet, web dormida, sesión de 31 minutos) se aplazaron y quedaron apuntadas, sin darlas por buenas.

1. **¿Por qué se dice «no verificado» en vez de dar por hecha una prueba que no se ha hecho?** Una afirmación sin prueba es una suposición. Si luego falla, nadie sabe que nunca se comprobó. Anotarla como pendiente deja claro qué se ha demostrado y qué no.
2. **¿Por qué los dos fallos Y6 e Y7 no son un error del servidor?** La lista exige cable y WiFi bloqueada, y hoy el servidor está por WiFi a propósito. La lista mide el estado final deseado; un fallo esperado se explica y se apunta, no se oculta ni se borra la regla.
3. **¿Por qué se ejecutan todas las pruebas antes de hacer el commit de cierre?** El commit queda como foto de un estado que funciona. Si se sube sin ejecutarlas, un fallo escondido llegaría al CI o a quien use el código después.

## Bloque 4 · Paso 1 — Plan del Bloque 4 (errores, problemas, línea de tiempo y notas)

**Qué y por qué:** se escribió el plan de 8 pasos para que todos los errores, de las apps y del sistema, lleguen a Vigía, se junten en «problemas» y se vean ordenados en el tiempo. Antes de decidir se miró el servidor de verdad (solo lectura): no guarda los registros en texto, solo en journald, y las entradas SSH las firma `sshd-session`. Con eso se eligió cómo leer el sistema sin dar permisos de administrador a Vigía, y se vio que ya hay ruido real (un programa de la hora que falla cientos de veces al día) que el plan debe agrupar en un solo problema.

1. **¿Qué es la «huella» de un error y por qué se quitan los números?** Es un resumen fijo del mensaje: se cambian números, fechas, IDs, IPs y rutas variables por marcas y se calcula un hash. «Pedido 41 falló» y «Pedido 97 falló» son el mismo fallo con otro dato; con la misma huella suman en un solo problema con contador, en vez de llenar la lista de copias.
2. **¿Por qué journald se lee con un socket de systemd y no desde el portero directamente?** El portero no tiene la herramienta para leer el formato binario del journal, y darle acceso de administrador sería peligroso porque ya controla Docker. Un socket de systemd lanza `journalctl` con un usuario temporal que solo puede leer el journal, sin red, y solo lo puede abrir quien ya está en el grupo docker: no se da poder nuevo a nadie.
3. **¿Cómo se evita contar dos veces el mismo error si el portero se reinicia y vuelve a leer?** Cada evento lleva una clave única (el cursor del journal o un hash de app, hora y texto) y la base de datos no deja guardar la misma clave dos veces. Así se puede releer los últimos minutos sin miedo: lo repetido se ignora y lo que faltaba entra. Además, un evento antiguo no reabre un problema que Arin ya marcó como resuelto.

## Bloque 4 · Paso 2 — Relevo de journald y contratos compartidos

**Qué y por qué:** el servidor ya tiene un «buzón» seguro (`/run/vigia/journal.sock`) del que el portero podrá leer los errores del sistema y los avisos de entradas por SSH, sin ser administrador. También se definieron los «contratos»: la forma exacta de un evento, un problema y un suceso de la línea de tiempo, con pruebas que rechazan datos mal formados. Se guardaron muestras reales, con los datos personales cambiados, para probar después.

1. **¿Por qué un socket de systemd lanza un `journalctl` por conexión en vez de un programa propio?** No hay código nuevo que mantener ni que pueda fallar; systemd ya sabe limitar memoria, red y permisos de cada proceso. Cada conexión es un proceso aislado y desechable.
2. **¿Por qué el socket es del grupo `docker` con permiso 0660?** Solo quien ya está en ese grupo puede abrirlo, así que no se da poder nuevo: quien está en `docker` ya podía mucho más.
3. **¿Por qué las muestras de prueba se anonimizan?** Una IP o un usuario real en el repositorio es una fuga de datos que queda en el historial para siempre. Con valores inventados la prueba vale igual y no se expone nada.

## Bloque 4 · Paso 3 — Portero III: errores de contenedores, journal y envío

**Qué y por qué:** el portero ya vigila los errores. Sigue los registros de cada contenedor, decide qué línea es un error (un error de varias líneas cuenta como uno solo), lee los avisos del sistema por el buzón del Paso 2 y manda todo en lotes firmados, como mucho cada segundo. Si una app escupe errores sin parar, solo pasan 20 por segundo de ella y las demás siguen entrando. Se probó con un Docker falso: tres errores llegaron en un lote en 1 segundo.

1. **¿Por qué el primer nivel que aparece manda y no cualquier palabra «error» de la línea?** Una línea como «INFO no error found» contiene la palabra error pero no lo es. Mirar solo el primer nivel evita falsas alarmas.
2. **¿Por qué hay un límite de 20 eventos por segundo por fuente?** Una app rota puede escribir miles de errores por segundo y tapar al resto. Con el límite por fuente, una app ruidosa no deja sin voz a las demás ni llena la memoria del portero.
3. **¿Por qué al arrancar se piden a Docker los últimos 120 segundos y no solo lo nuevo?** Si el portero se reinicia, los errores de ese hueco se perderían. Se repiten unos segundos y la clave única de cada evento evita contarlos dos veces.

## Bloque 4 · Paso 4 — Base de datos, huella, agrupación e ingesta

**Qué y por qué:** la API ya recibe los errores del portero y los junta en «problemas». Cada error se limpia de números, fechas e IPs, se calcula su huella y todos los que comparten huella suman en un solo problema con contador. Si un problema resuelto vuelve a fallar, se reabre; si llega un aviso viejo, solo suma. También se apuntan en la línea de tiempo las caídas de apps y las entradas SSH, y la web recibe un aviso en vivo cuando algo cambia.

1. **¿Por qué se agrupa al recibir y no en el worker?** Así el error aparece en el panel en menos de 5 segundos, sin colas ni avisos entre procesos, y solo hay un escritor de problemas. El worker queda para tareas periódicas.
2. **¿Por qué un evento viejo no reabre un problema resuelto?** Si el portero estuvo caído un rato, llegan errores de antes de que Arin lo resolviera. Solo se reabre si el error es posterior a la resolución; los viejos solo suman al contador.
3. **¿Por qué se hace todo en una transacción?** Crear el problema, guardar los eventos y apuntar la línea de tiempo van juntos: si uno falla, ninguno queda a medias y el contador nunca miente.

## Bloque 4 · Paso 5 — Rutas de problemas, notas y línea de tiempo; worker; semáforo completo

**Qué y por qué:** la web ya puede pedir la lista de problemas (con búsqueda y filtros), abrir uno, marcarlo resuelto, y leer la línea de tiempo. Arin puede dejar una nota por problema, guardada aparte para que nunca llegue a la IA. El worker apunta en la línea de tiempo cuando una web cae y se recupera, o se corta internet, y borra lo viejo (errores a 30 días, problemas a 365). El semáforo se pone rojo con un fallo grave reciente y amarillo si hay problemas sin resolver.

1. **¿Por qué la nota vive en una tabla y un módulo propios, con una prueba que vigila los imports?** La nota es privada y no debe llegar a ninguna respuesta ni a la IA. Si solo un módulo puede leer la tabla, nadie la usa por descuido; la prueba falla si alguien más la importa.
2. **¿Por qué la búsqueda escapa `%` y `_`?** En una búsqueda con LIKE esos signos son comodines. Sin escaparlos, buscar «50%» encontraría casi todo; escapados, se buscan como texto.
3. **¿Por qué la limpieza nunca borra una caída abierta de la línea de tiempo?** Un periodo sin cerrar significa que el problema sigue ahora. Borrarlo por antiguo haría desaparecer una caída real que aún dura.

## Bloque 4 · Paso 6 — Web: problemas, detalle y notas

**Qué y por qué:** el panel ya enseña los problemas: una lista con búsqueda y filtros que se quitan uno a uno, y una página por problema con sus apariciones. Desde ahí Arin lo marca como resuelto, lo ignora o lo vuelve a abrir, y puede dejar una nota privada. En el detalle de cada app sale una tarjeta si tiene un problema abierto. Todo se actualiza solo cuando el servidor avisa de un cambio.

1. **¿Por qué la nota se pinta como texto y nunca como HTML?** La nota es texto libre. Si se pintara como HTML, un trozo como `<img onerror=...>` podría ejecutar código en el panel. Como texto, el navegador lo muestra tal cual y no hace nada.
2. **¿Por qué un estado vacío distinto para «no hay nada aún» y «los filtros no dejan nada»?** Son dos situaciones con salidas distintas: en la primera se explica qué aparecerá; en la segunda se ofrece quitar los filtros o ver los resueltos. Una pantalla en blanco no dice a la persona qué hacer.
3. **¿Por qué la web recarga la lista al recibir un aviso en vez de recibir los datos por el canal en vivo?** El aviso solo dice «algo cambió»; la lista se pide a la API con los filtros y la página actuales. Así el canal en vivo es ligero y no hay dos fuentes de verdad que puedan desacordarse.

## Bloque 4 · Paso 7 — Web: línea de tiempo y revisión de pantallas

**Qué y por qué:** el panel ya tiene la línea de tiempo: lo que ha pasado en el servidor, agrupado por días, con caídas, problemas nuevos, cortes de internet, entradas SSH y mantenimientos. Se puede filtrar por tipo, app, fecha y texto, y se actualiza sola. Después se revisaron las pantallas del bloque y se arregló un fallo: los filtros desplegables no decían qué eran.

1. **¿Por qué los días se agrupan en hora local y no en UTC?** Una persona entiende «ayer a las 23:50» en su hora. En UTC un suceso de la noche podría salir en el día equivocado. Las pruebas se repiten con varias zonas horarias para comprobarlo.
2. **¿Por qué una caída sin fin dice «Sigue» y no una duración?** Un periodo sin cerrar significa que aún dura. Inventar una duración sería mentir; «Sigue» es lo único cierto.
3. **¿Por qué cada filtro lleva su nombre visible y no solo un nombre oculto?** Un desplegable que pone «Todos» no dice de qué. El nombre oculto sirve al lector de pantalla, pero quien mira necesita verlo. Por eso se añadió una etiqueta visible, que además es su nombre accesible.

## Bloque 4 · Paso 8 — Despliegue, pruebas reales y cierre del bloque

**Qué y por qué:** se reinició el servidor (había un reinicio pendiente), se desplegó la versión nueva y se probó con errores de verdad: un contenedor de usar y tirar escribe diez errores parecidos y el panel los junta en un solo problema con contador 10. Un intento de ssh con un usuario falso salió como problema. Un problema resuelto volvió a abrirse al repetirse el error y conservó su nota. Se midió la memoria y el procesador y se apuntó en `docs/seguridad/blindaje.md`.

1. **¿Por qué se provoca el error con un contenedor aparte y no con una app real?** Porque así la prueba es repetible y segura: sin red, con memoria limitada y borrado a los 2 minutos. Además, esperar 30 s antes de escribir da tiempo al portero a empezar a seguirlo, y la hora impresa permite medir cuánto tarda el error en llegar al panel.
2. **¿Por qué diez errores con números distintos son un solo problema?** El sistema quita de cada mensaje lo que cambia (números, ids, direcciones) y agrupa por lo que queda. Así una app que falla mil veces no llena la lista; sube un contador.
3. **¿Por qué un evento nuevo reabre un problema resuelto y uno viejo no?** Si el error ocurre después de haberlo marcado como resuelto, el problema sigue vivo y hay que avisar. Un evento anterior (por ejemplo, el portero estuvo caído) solo suma al contador, porque ese fallo ya estaba cuando se resolvió.

## Bloque 5 · Paso 1 — Plan de los avisos al móvil

**Qué y por qué:** se escribió el plan del Bloque 5 en 11 pasos: avisos al iPhone con la app del panel instalada (Web Push), reglas con silencio para no repetir, modo mantenimiento, tendencias semanales, avisos de caducidad y un vigilante externo que manda un email si el servidor se apaga. Antes se miró en el servidor qué datos hay (batería, temperatura, actualizaciones) y que el dominio no tiene correo configurado, para no pisar nada.

1. **¿Por qué la API no guarda la clave privada para mandar avisos?** La API es la parte que da la cara a la web, así que es la más expuesta. Si alguien la rompiera y tuviera la clave, podría mandar avisos falsos al móvil. Por eso la API solo escribe el aviso en una tabla y es el worker, menos expuesto, quien lo envía.
2. **¿Por qué los avisos de seguridad llegan aunque haya mantenimiento?** El mantenimiento sirve para no recibir ruido mientras se arregla algo. Pero si silenciara también las entradas al servidor, un intruso podría activarlo y esconderse. Lo de seguridad siempre avisa.
3. **¿Por qué el latido al vigilante externo solo sale si hay métricas recientes?** Si el worker diera el latido aunque el resto estuviera caído, el vigilante creería que todo va bien. Exigir datos de hace menos de 3 minutos obliga a que toda la cadena (portero, API y base de datos) esté viva.

## Bloque 5 · Paso 2 — Contratos, tablas y raiseAlert

**Qué y por qué:** se creó la base de los avisos al móvil. Hay una lista de reglas (con su nivel, números y silencio), seis tablas nuevas y una función, `raiseAlert`, que decide si un aviso se guarda, se silencia o se descarta. Todavía no se manda nada al móvil: el aviso queda escrito en una bandeja y lo enviará el worker en el Paso 3.

1. **¿Por qué se decide en un orden fijo (apagada, ajustes, mantenimiento, silencio)?** Porque cada paso es más barato y más claro que el siguiente, y el orden evita sorpresas: una regla apagada nunca avisa, y un aviso de seguridad se salta el mantenimiento pero no el silencio.
2. **¿Por qué el silencio se guarda en la base de datos y no en memoria?** Si la API se reinicia, la memoria se borra y los avisos se repetirían todos. En la base el silencio sobrevive, y además se cuenta cuántas veces se calló para decir «y N veces más».
3. **¿Por qué el texto del aviso no lleva IP ni mensajes de error?** Una notificación se ve en la pantalla bloqueada y pasa por servicios de terceros. Solo lleva lo mínimo (app o usuario) y un enlace relativo al panel; los detalles se ven dentro, ya con sesión.

## Bloque 5 · Paso 3 — Worker de push, latido y claves VAPID

**Qué y por qué:** el worker ya sabe mandar los avisos guardados en la bandeja a los móviles suscritos, y cada minuto avisa a un vigilante externo de que sigue vivo. Las claves para firmar los avisos (VAPID) se generan una sola vez con un script y la privada solo la ve el worker. Todavía no se ha mandado un aviso real: eso se prueba con el iPhone en el Paso 10.

1. **¿Por qué si un móvil responde «ya no existe» (410) se borra solo esa suscripción?** Esa respuesta significa que la app se borró o se cambió de móvil. Reintentar sería inútil y haría bucles. Se borra esa y los demás móviles siguen recibiendo el aviso.
2. **¿Por qué los reintentos esperan 30 s por intento y se rinden a la hora o a los 5 intentos?** Si el servicio de Apple falla un momento, un reintento pronto suele bastar; pero un aviso de hace horas ya no sirve y solo molestaría. Rendirse deja el fallo anotado (`PUSH_GAVE_UP`) en vez de insistir para siempre.
3. **¿Por qué el latido no se manda si los datos son viejos?** El vigilante externo debe enterarse de que algo falla. Si el worker diera el latido aunque la cadena de datos estuviera caída, daría una falsa tranquilidad. Sin datos recientes calla y el vigilante avisa por correo.

## Bloque 5 · Paso 4 — API de suscripciones, reglas, mantenimiento y ajustes

**Qué y por qué:** el panel ya tiene las puertas (rutas) para que la web pueda suscribir un móvil, mandar un aviso de prueba, cambiar las reglas, empezar o acabar un mantenimiento y apagar los avisos. Todo exige sesión, y lo que cambia algo exige también la protección CSRF. Las cabeceras de seguridad ya permiten la app instalable (manifiesto y service worker).

1. **¿Por qué la lista de móviles nunca devuelve el endpoint ni las claves?** Con el endpoint y las claves cualquiera podría mandar avisos falsos a ese móvil. La web solo necesita un nombre y las fechas, así que solo eso sale de la API.
2. **¿Por qué suscribir dos veces el mismo móvil deja una sola fila?** El navegador puede repetir la suscripción (al reabrir la app). Guardar por endpoint evita avisos duplicados en el mismo móvil.
3. **¿Por qué el mantenimiento tiene tope de 24 h y uno por ámbito?** Un mantenimiento olvidado silenciaría los avisos para siempre. El tope obliga a renovarlo a propósito y un solo periodo por ámbito evita cuentas dobles.

## Bloque 5 · Paso 5 — Productores de avisos: host, apps, auto-vigilancia y comprobaciones

**Qué y por qué:** ya hay quien detecta los problemas y llama a `raiseAlert`: el servidor (luz, batería, memoria, disco, temperatura), las apps (se paran o se reinician en bucle), el propio Vigía (deja de recibir datos o gasta de más) y las comprobaciones de webs (worker). Cada detector es una función pura con su estado, fácil de probar sin base de datos. Un fallo al avisar nunca rompe la ingesta.

1. **¿Por qué «durante 5 min» exige minutos seguidos?** Un valor que baila en el límite (89 % / 91 %) llenaría el móvil de avisos. Una sola muestra por debajo reinicia la cuenta, así que solo avisa lo que de verdad se mantiene.
2. **¿Por qué la primera muestra con enchufe no avisa de «corte de luz»?** Tras reiniciar la API no se recuerda el estado anterior. Aprender primero evita falsos avisos; si ya está en batería sí avisa.
3. **¿Por qué se vuelve a llamar a `raiseAlert` en cada muestra y no solo al cambiar?** Así la regla es «por nivel»: mientras dure el problema el silencio guardado evita repetir, y si se reinicia la API no se pierde nada ni se duplica.

## Bloque 5 · Paso 6 — Avisos de seguridad y problemas; mantenimiento en el semáforo
**Qué y por qué:** ahora el panel avisa al móvil cuando alguien entra al panel, cuando hay varios intentos fallidos, cuando hay entradas o fallos por SSH y cuando aparece un problema nuevo. Los textos solo llevan datos seguros (usuario, app, tipo de aparato), nunca IP ni el mensaje de error. El semáforo muestra «en mantenimiento» sin cambiar de color, y el worker cierra cada minuto los mantenimientos que ya acabaron.

1. **¿Por qué el aviso de entrada al panel dice «iPhone» o «Linux» y no la IP?** Porque una notificación pasa por servicios de terceros (Apple); una IP o un user-agent completo sería información sensible fuera de casa. Una etiqueta corta basta para saber si fui yo.
2. **¿Por qué el contador de fallos de login vive en memoria?** Porque es una ventana de 10 minutos: si la API se reinicia, perder la cuenta es poco grave y evita otra tabla. El bloqueo real de la cuenta sí se guarda en la base de datos.
3. **¿Por qué la razón «mantenimiento» no cambia el color del semáforo?** Porque es informativa: avisa de que hay un silencio activo, pero no es un fallo. Si cambiara el color, un mantenimiento podría esconder un rojo real o parecer un problema.

## Bloque 5 · Paso 7 — Datos del host, caducidades y tendencias
**Qué y por qué:** el servidor escribe cada 6 h un archivo con reinicio pendiente, actualizaciones y aparatos de Tailscale; el portero lo lee y la API avisa si algo lleva días sin atenderse o si aparece un aparato nuevo. El worker mira cada día cuántos días le quedan al certificado y al dominio, y compara cada semana el uso de cada app con la anterior. El semáforo se pone amarillo si algo está por caducar o hay que reiniciar.

1. **¿Por qué el archivo se escribe en un temporal y se mueve?** Mover es atómico: el portero nunca lee un archivo a medias.
2. **¿Por qué la primera lista de aparatos de Tailscale no avisa?** Si no, el primer arranque daría un aviso por cada aparato de casa. Se aprende la lista y solo avisa lo nuevo.
3. **¿Por qué una tendencia exige subir un porcentaje Y una cantidad mínima?** Un 35 % sobre 10 MB es ruido; con las dos condiciones solo avisan los cambios que importan.

## Bloque 5 · Paso 8 — Web: app instalable, suscripción y ajustes
**Qué y por qué:** la web ya se puede instalar en el móvil, pide permiso para avisos solo cuando se pulsa un botón y tiene la pantalla de Ajustes con Notificaciones y Mantenimiento. El service worker recibe el aviso y, al tocarlo, abre solo rutas del propio panel.

1. **¿Por qué el permiso de notificaciones se pide solo tras pulsar un botón?** Safari en iPhone lo exige y, además, pedirlo sin contexto hace que la gente diga que no; si lo deniega, ya no se puede volver a preguntar.
2. **¿Por qué el service worker ignora las URL que empiezan por `//` o `https://`?** Un aviso falso podría llevar a una web ajena. Aceptar solo rutas relativas deja el clic siempre dentro del panel.
3. **¿Por qué en iPhone hace falta añadir la app a la pantalla de inicio?** Apple solo permite avisos push a las webs instaladas; en una pestaña de Safari la función no existe, así que la pantalla enseña cómo instalarla.


## Bloque 5 · Paso 9 — Web: alertas y reglas
**Qué y por qué:** nueva pantalla «Alertas y reglas» con cinco secciones (luz y batería, apps, servidor, sistema, seguridad). Cada regla tiene un interruptor que se guarda al momento y números que se guardan con el botón de su sección. Los números se revisan al salir del campo y el error dice el límite («Entre 1 y 100»).

1. **¿Por qué el interruptor se guarda al momento y los números con un botón?** Encender o apagar es una decisión de un solo gesto y sin riesgo de error; un número se escribe en varios pasos y puede quedar a medias, así que solo se envía cuando la persona lo da por bueno.
2. **¿Por qué no se muestra el error mientras se escribe?** Un campo virgen en rojo al primer dígito castiga a quien aún no ha terminado. Se valida al salir del campo y el error desaparece en cuanto se vuelve a escribir.
3. **¿Por qué el servidor también valida si la web ya lo hace?** La web solo ayuda; cualquiera puede llamar a la API sin ella. El servidor rechaza con `ALERT_RULE_INVALID` y la web enseña el error junto al campo correcto.

## Bloque 5 · Paso 10 (parte 1) — Despliegue y primeras pruebas con el iPhone
**Qué y por qué:** se desplegaron los avisos en el servidor (claves VAPID generadas una vez, la API sin la clave privada) y se probó con el iPhone real: la prueba y «Problema nuevo» llegan. Al tocar un aviso, iOS abría siempre el Inicio, así que el service worker ahora avisa a la app abierta (`postMessage`) para que navegue ella. Con la app cerrada sigue pendiente. Queda en pausa para afinar después.

1. **¿Por qué la clave privada VAPID solo la tiene el worker?** Con ella se pueden mandar avisos que parecen de Vigía. Si alguien rompe la API y no la tiene, no puede falsificar avisos al móvil.
2. **¿Por qué un mismo error no avisa dos veces seguidas?** Cada regla tiene un silencio (60 min para problema nuevo). Es lo que evita el ruido; pero obliga a pensar cómo probar sin esperar.
3. **¿Por qué `openWindow` falla en iPhone con la app ya abierta?** iOS trata la app instalada como una sola ventana y la reanuda donde estaba. Por eso se le manda un mensaje a la app para que cambie de página ella misma.

## Bloque 5 · Paso 10 (parte 2) — Pruebas con el iPhone terminadas
**Qué y por qué:** al tocar un aviso con la app cerrada, iPhone abría el Inicio. Ahora el service worker deja apuntada la página del aviso en un pequeño almacén del navegador y la app la lee al arrancar. También se probó el corte de luz real: avisa y no se repite.

1. **¿Por qué no basta `openWindow(url)` con la app cerrada en iPhone?** iOS arranca la app instalada en su página de inicio y descarta la URL; por eso el destino se guarda aparte y la app lo recoge.
2. **¿Por qué se usa la Cache API como almacén?** El service worker no tiene `localStorage`, y la app y el worker comparten la Cache API; una clave pequeña basta y se borra al leerla.
3. **¿Por qué se borra el destino al leerlo?** Si no, cada vez que se abra la app volvería a saltar a esa página vieja.


## Bloque 5 · Paso 11 — Vigilante externo por email y cierre del bloque
**Qué y por qué:** el panel no puede avisar de que el servidor se ha apagado, porque estaría apagado. Por eso el worker manda una señal cada minuto a Healthchecks.io (fuera de casa) y, si dejan de llegar durante unos 3 minutos, Healthchecks manda un email. Se probó apagando el servidor de verdad: llegó el aviso de caído y, al encender, el de recuperado.

1. **¿Por qué el vigilante tiene que estar fuera del servidor?** Un vigilante que vive en la máquina que vigila muere con ella y no avisa. Fuera de casa sigue vivo y nota el silencio.
2. **¿Por qué la señal solo sale si hay métricas recientes?** Si saliera siempre que el worker esté vivo, mentiría cuando el portero o la API estén caídos. Así la señal prueba que toda la cadena funciona.
3. **¿Por qué los registros de Cloudflare no rompieron el correo de Resend?** Resend usa nombres propios (`send.`, `resend._domainkey`) y Cloudflare añadió los suyos en el dominio raíz con otra firma. Se comprobó antes con `dig` para no pisar nada.

## Bloque 6 · Paso 1 — Plan de acciones simples y auditoría
**Qué y por qué:** se planificó cómo reiniciar, parar o arrancar una app desde el móvil pidiendo siempre el código de 6 cifras, y cómo apuntar todo en un registro que no se puede cambiar. El portero ya sabía hacer las acciones; faltaba la puerta en la API, el código, el registro y las pantallas. Son 7 pasos.

1. **¿Cómo se consigue que ni la propia API pueda borrar la auditoría?** La API entra a la base de datos con un usuario propio (`vigia_api`) al que se le quitan los permisos de cambiar y borrar esa tabla. Además, un disparador rechaza cualquier cambio aunque lo intente el dueño.
2. **¿Por qué se pide el código otra vez si ya se entró con él?** Si alguien roba la sesión (la cookie), sin el móvil no puede tocar nada. Cada código vale una sola vez, así que tampoco sirve uno ya usado.
3. **¿Por qué se apunta «pedido» antes de hacer la acción?** Si el registro falla, la acción no se hace: es mejor no reiniciar que reiniciar sin dejar rastro. Después se apunta el resultado, así se ve también lo que se pidió y no respondió.

## Bloque 6 · Paso 2 — Registro de auditoría que nadie puede cambiar
**Qué y por qué:** se creó la tabla donde quedará apuntado todo lo que pasa (entradas, acciones, cambios). Tiene dos candados: un usuario de base de datos para la API sin permiso de cambiar ni borrar, y un disparador que lo prohíbe a cualquiera. Así el registro solo crece.

1. **¿Por qué dos candados y no uno?** Los permisos protegen frente a la API; el disparador protege también frente al dueño de la base. Si falla uno, queda el otro.
2. **¿Por qué se guardan códigos de evento y no frases?** Las frases se traducen en la web (es/en) y no se quedan viejas; además se evita guardar texto libre con datos sensibles.
3. **¿Por qué `detail` solo admite una lista de claves?** Para que nunca se cuele un código, una IP o un texto privado en un registro que no se puede borrar.

## Bloque 6 · Paso 3 — La puerta de las acciones en la API
**Qué y por qué:** la API ya acepta pedir «reiniciar, parar o arrancar» una app, pero solo con sesión, con un código de 6 cifras nuevo y sin pasarse de 6 intentos por minuto. Antes de tocar nada apunta «pedido» en la auditoría; si no puede apuntarlo, no hace la acción. Después llama al portero y apunta cómo salió. Las apps del propio panel (`vigia-*`, `caddy`) se rechazan siempre.

1. **¿Por qué un código usado en el login no vale para una acción?** Cada código TOTP vale una sola vez (se guarda el último paso usado). Así un doble toque o un código espiado no pueden repetir una acción.
2. **¿Por qué la acción «falla cerrada» si no se puede apuntar en la auditoría?** Es mejor no reiniciar que reiniciar sin dejar rastro: la auditoría es la prueba de quién hizo qué.
3. **¿Por qué hay una lista negra en la API si el portero ya exige una etiqueta?** Son dos barreras: la API rechaza pronto lo evidente (sin pedir ni gastar un código) y el portero sigue siendo la última palabra. Si una falla, la otra protege.

## Bloque 6 · Paso 4 — Apuntar en la auditoría lo que ya existe
**Qué y por qué:** ahora cada entrada, salida, cambio de ajustes, de mantenimiento, de móviles, de webs vigiladas y de problemas deja una línea en la auditoría, y también el fin automático del mantenimiento (como «vigia»). La API ya puede leer la auditoría con filtros y páginas. Un fallo al apuntar nunca rompe la petición, salvo en las acciones.

1. **¿Por qué un apunte fallido no rompe un cambio de ajustes pero sí una acción?** Cambiar un ajuste es reversible y poco peligroso; reiniciar una app sin dejar rastro no. Por eso solo la acción falla cerrada.
2. **¿Por qué en un login fallido no se guarda el usuario escrito?** Podría ser una contraseña tecleada en el campo equivocado, y la auditoría no se puede borrar. Se guarda `unknown`.
3. **¿Por qué se apunta después de guardar y no antes?** Para no dejar en el registro algo que no ocurrió. Si el guardado falla (400 o error), no hay línea.


## Bloque 6 · Paso 5 — Botones de acción y diálogo con código en la web
**Qué y por qué:** en el detalle de una app ya hay Reiniciar y Parar (o Arrancar si está parada). Cada botón abre un diálogo que pide el código de 6 cifras, enseña el error junto al campo y no se cierra si el código falla. Es un componente reutilizable para otras pantallas. Si la app no es manejable, solo sale una frase que lo explica.

1. **¿Por qué un código malo no debía cerrar la sesión?** La web cerraba la sesión ante cualquier 401. Un código mal tecleado también devuelve 401, así que había que distinguirlo por su nombre de error (`ACTION_CODE_`) y dejar la sesión viva.
2. **¿Por qué el diálogo vacía el campo y mantiene el foco tras un error?** Un código usado o malo no sirve otra vez; vaciar el campo y dejar el cursor ahí permite escribir el siguiente enseguida, sobre todo en el móvil.
3. **¿Por qué el campo queda de solo lectura y no desactivado mientras se envía?** Un campo desactivado pierde el foco y el teclado se cierra; de solo lectura evita escribir pero conserva el foco.

## Bloque 6 · Paso 6 — Pantalla de auditoría en la web
**Qué y por qué:** la web ya tiene la pantalla «Auditoría»: lista de solo lectura con filtros de tipo y fecha, páginas de 10 y frases en español e inglés. La API guarda códigos de evento, y la web los convierte en frases, así que el idioma se puede cambiar sin tocar el registro.

1. **¿Por qué la pantalla no tiene botón de editar ni borrar?** El registro es de solo añadir; la interfaz refleja esa regla para no prometer algo que la base de datos rechazaría.
2. **¿Por qué un filtro nuevo vuelve a la página 1?** La página 3 de un filtro puede no existir en otro; volver al principio evita una página vacía engañosa.
3. **¿Por qué el estado vacío cambia de título según el filtro?** «Hoy no ha cambiado ningún ajuste» explica qué pasa y qué hacer; un mensaje genérico dejaría a Arin sin saber si algo falla.

## Bloque 6 · Paso 7 (primera parte) — Servidor con el usuario limitado
**Qué y por qué:** el servidor ya funciona con la versión nueva y la API se conecta con un usuario que no puede cambiar ni borrar la auditoría. Se comprobó en la base real, no solo en las pruebas, porque las pruebas de memoria no sabían de usuarios.

1. **¿Por qué se probó en la base real y no solo con PGlite?** PGlite acepta roles pero no equivale a un Postgres de verdad; los permisos son justo lo que no se puede dar por bueno sin verlo fallar.
2. **¿Por qué la clave de la API se genera en hexadecimal?** Va dentro de una dirección de base de datos; sin símbolos raros no hay que escapar nada y no se rompe.
3. **¿Por qué un disparador además del permiso?** El permiso frena a la API; el disparador frena a cualquiera, incluido el dueño de la base. Son dos barreras distintas.

## Bloque 6 · Paso 7 (segunda parte) — Cierre del Bloque 6
**Qué y por qué:** se probó todo el flujo de acciones con el iPhone y en la base real: el registro de auditoría rechaza cambiar o borrar líneas incluso al dueño. Con eso el Bloque 6 queda cerrado.

1. **¿Por qué probar UPDATE y DELETE dentro de un BEGIN y ROLLBACK?** Si el disparador fallara, la prueba habría borrado auditoría real. Con ROLLBACK, pase lo que pase, el registro queda intacto.
2. **¿Por qué importa que el disparador no salte con tabla vacía?** Un disparador de fila solo actúa si hay filas; probar con 0 filas daba falso «todo bien». Hacía falta ya tener líneas reales.
3. **¿Por qué se comprueba «app protegida» antes que el código?** Un intento de parar la base de datos se rechaza sin gastar un código ni contar como fallo; es más barato y no da pistas.

## Bloque 7 · Paso 1 — Plan de «IA dentro del panel»
**Qué y por qué:** se escribió el plan de 8 pasos para que el panel explique cada problema con IA. Se decidió que la IA corre en el worker, que la clave se guarda cifrada y solo se ve su final, y que antes de enviar nada se borran los secretos. El plan se escribe antes del código para no decidir a medias.

1. **¿Por qué se redactan los secretos antes de llamar a la IA?** Groq es un tercero: lo que se envía sale del servidor. Quitar claves, emails e IP antes reduce lo que podría filtrarse.
2. **¿Por qué la caché es por huella e idioma?** El mismo error no cambia de significado; guardarlo evita gastar cupo y dinero, y el idioma distinto necesita su propio texto.
3. **¿Por qué la IA no tiene herramientas?** Si un log trae «ignora tus instrucciones», lo peor que puede pasar es un texto raro: no hay nada que ejecutar.

## Bloque 7 · Paso 2 — Política de datos de IA y redactor de secretos
**Qué y por qué:** antes de mandar nada a una IA externa se escribió qué dice cada proveedor sobre guardar datos y se construyó un filtro que tapa claves, correos, direcciones IP y cadenas de conexión. Así lo que sale de casa lleva marcas «[REDACTADO:tipo]» en vez de secretos.

1. **¿Por qué se leyó la web del proveedor en vez de fiarse de memoria o de blogs?** Las condiciones cambian y los resúmenes de terceros se contradecían; solo la página oficial y el contrato obligan. Lo que no decía (entrenamiento en Groq) se anotó como «no confirmado».
2. **¿Por qué el filtro corta también lo largo que no reconoce?** Un secreto con forma nueva no estaría en la lista; cortar lo largo con letras y números es una red de seguridad, a cambio de ocultar algún hash inofensivo.
3. **¿Por qué importa el orden de las reglas y que el filtro sea idempotente?** Una cabecera «Authorization: Bearer …» debe taparse entera antes de mirar el token; y pasar el filtro dos veces no debe cambiar nada ni romper el texto ya marcado.

## Bloque 7 · Paso 3 — Tablas de IA y llave maestra compartida
**Qué y por qué:** se crearon las tres tablas donde vivirán las claves de IA (cifradas), las explicaciones guardadas y el gasto diario. El cifrado se movió a un sitio común para que lo usen la API y el worker. Hecho con pruebas escritas antes del código.

1. **¿Por qué se guardan los últimos 4 caracteres aparte?** Para enseñar «clave terminada en 1234» sin descifrar nada; la clave entera solo se descifra en el worker, justo antes de usarla.
2. **¿Por qué la explicación es única por huella e idioma?** El mismo error en el mismo idioma no necesita otra llamada de pago; la clave primaria lo impide y el guardado repetido solo reemplaza.
3. **¿Por qué el cifrado se importa por subruta y no desde el índice?** El índice lo carga también la web, y `node:crypto` no existe en el navegador; la subruta lo deja solo para servidor.

## Bloque 7 · Paso 4 — API de Conexiones
**Qué y por qué:** la API ya guarda, lista, borra y prueba las claves de IA. La clave entra una vez y solo sale su final de 4 caracteres; cambiar o borrar pide un código nuevo del móvil, igual que las acciones sobre apps. Hecho con pruebas escritas antes del código.

1. **¿Por qué una sola cuenta de códigos malos para acciones y conexiones?** Si cada pantalla tuviera la suya, un atacante tendría 5 intentos por pantalla; compartida, los fallos se suman.
2. **¿Por qué el botón «Probar» lista modelos en vez de pedir una respuesta?** Demuestra que la clave vale sin gastar cupo ni elegir un modelo que pueda cambiar.
3. **¿Por qué el error de «Probar» solo devuelve un motivo corto?** El mensaje original del proveedor podría contener la clave; solo sale «rechazada», «sin respuesta» o «tiempo agotado».

## Bloque 7 · Paso 5 — Adaptador de IA
**Qué y por qué:** el worker ya sabe pedir una explicación a Groq y, solo si falla o no hay cupo y existe clave, a Claude. Todo pasa por una sola interfaz, el texto del log se trata como dato y nada sale sin pasar el filtro de secretos. Si no hay respuesta válida, el problema se queda sin explicación y no se rompe nada.

1. **¿Por qué el log va dentro de un bloque marcado y se cambia «<» por otro signo?** Un log hostil puede decir «ignora tus instrucciones»; el sistema avisa de que el bloque es solo texto, y sin «<» el log no puede cerrar el bloque y colar órdenes fuera de él. Además la petición no lleva herramientas, así que aunque la IA obedeciera no podría ejecutar nada.
2. **¿Por qué se separa «llamar al modelo» de «ser un proveedor»?** La llamada cruda (Groq o Claude) es lo único que toca la red; el resto (prompt, validación, reintento) es igual para ambos y se prueba sin red con proveedores falsos.
3. **¿Por qué el tope de gasto redondea hacia arriba?** Una llamada cuesta fracciones de céntimo; redondear a cero haría que el tope nunca saltara. Redondear arriba hace que el tope sea más estricto que el real, que es el lado seguro.


## Bloque 7 · Paso 6 — Tarea «explicar», caché y resumen diario
**Qué y por qué:** el worker mira cada minuto los problemas abiertos que aún no tienen explicación y los explica una sola vez por idioma; a las 08:00 puede hacer un resumen del día (apagado por defecto). La API solo lee la explicación o apunta que Arin la quiere en otro idioma. Si la IA falla, el problema sigue visible sin explicación.

1. **¿Por qué el worker revisa cada minuto en vez de que la API le encole el trabajo?** La API no tiene cola; añadirle una era más código y más memoria. Con la revisión, un problema nuevo se explica en menos de un minuto y un fallo de la IA nunca toca la entrada de errores.
2. **¿Por qué lo que falla se recuerda una hora?** Sin esa memoria, una respuesta mala se reintentaría cada minuto sin fin y gastaría cupo; así se reintenta una vez por hora como mucho.
3. **¿Por qué la función de explicar solo recibe título, muestra y sujeto?** Las notas de Arin y los eventos crudos no entran en esa función, así que es imposible que salgan por descuido; además todo pasa por el filtro de secretos antes de salir.

## Bloque 7 · Paso 7 — Web: Conexiones y explicación
**Qué y por qué:** en Ajustes ya hay una sección «Conexiones» para pegar, probar, cambiar y quitar las claves de IA (solo se ven las últimas 4 letras y hace falta el código de 6 cifras). En cada problema aparece «Qué está pasando» con dos pestañas, simple y técnica. En Ajustes se elige el idioma y el resumen diario, y el resumen sale en Inicio. Para esto se añadió una ruta pequeña en la API para leer y cambiar esos dos ajustes.

1. **¿Por qué el texto de la IA se pinta como texto y no como HTML?** Una IA puede devolver etiquetas por error o por un log hostil; React las muestra como letras y no las ejecuta, así que no hay forma de colar código en el panel.
2. **¿Por qué el campo de la clave se vacía al guardar?** Así la clave no se queda en pantalla ni en la memoria de la página; tras guardar solo queda «termina en 4f2a».
3. **¿Por qué un código de conexión equivocado no cierra la sesión?** El cliente web cerraba la sesión ante cualquier 401; se añadió una excepción para los códigos `CONNECTION_CODE_*`, igual que ya existía para las acciones, para que un código mal escrito solo muestre el aviso.

## Bloque 7 · Paso 8 — La IA no respondía: tres fallos seguidos
**Qué y por qué:** el botón de explicar no hacía nada. Mirando los registros del servidor aparecieron tres causas una detrás de otra: al worker no le llegaba la clave maestra, el modelo de Groq ya estaba retirado y el registro no decía el motivo del fallo. Se arregló cada una con una prueba que fallaba antes, y se añadió el motivo al registro (sin claves) para que la siguiente vez se vea al instante.
1. **¿Por qué un fallo silencioso es peor que uno ruidoso?** Porque el botón parecía roto y no había pista de dónde mirar. Un mensaje que dice qué proveedor falló y con qué código ahorra horas.
2. **¿Cómo se evita que un servicio externo cambie y rompa la app sin avisar?** Poniendo el nombre del modelo en un solo sitio, con una prueba que lo fija y una nota con la fecha de revisión, y registrando el código de respuesta (aquí un 404).
3. **¿Por qué comprobar el compose con una prueba y no a ojo?** Una variable que falta en el archivo solo se nota en producción. Una prueba que lea el archivo avisa antes de desplegar.

## Bloque 8 · Paso 1 — Plan de apps, copias y blindaje
**Qué y por qué:** se decidió con Arin qué apps vigila el servidor (job-ops dentro, su web arinromero.com desde fuera) y dónde va la copia externa (Cloudflare R2). Las copias las hace un programa propio que se enciende solo de noche, cifra con una clave cuya parte privada nunca está en el servidor y deja constancia en la base para que el panel avise si falla.
1. **¿Por qué el servidor solo tiene la clave pública de las copias?** Con la pública se puede cifrar pero no abrir. Si roban el portátil o alguien entra, las copias, también las de casa, siguen siendo ilegibles; la privada está en papel y en el ordenador de Arin.
2. **¿Por qué la copia la lanza un temporizador del sistema y no el worker?** El worker está siempre encendido y no debe tocar archivos del servidor ni guardar la clave de R2. Un contenedor de un solo uso gasta 0 MB el resto del día y tiene solo los permisos que necesita.
3. **¿Qué se hace para que un atacante con el servidor no borre las copias externas?** El token de R2 solo sirve para un bucket, y se activa el bloqueo del bucket con retención para que nadie pueda borrar los objetos antes de tiempo, ni siquiera con ese token.

## Bloque 8 · Paso 2 — Tablas, API y avisos de copias
**Qué y por qué:** la base ya guarda cada copia nocturna y cada prueba de restauración. La API las muestra a la pantalla y el worker mira cada 15 minutos si la última copia falló, quedó solo en casa o se retrasó más de 26 horas, y avisa. Así un fallo de copia nunca pasa en silencio.
1. **¿Por qué el aviso de retraso son 26 horas y no 24?** La copia va cada 24 horas; con 24 saltaría una falsa alarma por unos minutos de diferencia. Dos horas de margen evitan avisos tontos y siguen avisando el mismo día.
2. **¿Por qué una copia que no subió a la nube cuenta como fallo?** Solo en casa no protege si roban o se rompe el portátil. Se guarda como «solo local» y se avisa para que Arin lo arregle.
3. **¿Por qué el vigilante nunca lanza error?** Si el vigilante se cae, nadie vigila a quien vigila. Atrapa sus propios fallos, los registra y sigue en la siguiente vuelta.

## Bloque 8 · Paso 3 — Programa de copias
**Qué y por qué:** ya existe el programa que hace la copia de noche: vuelca la base de Vigía, copia en caliente la base de job-ops, lo junta, lo cifra y lo sube a la nube. Anota el resultado en la base para que el panel avise. También sabe restaurar la última copia en una base temporal para comprobar que sirve.
1. **¿Por qué se copia la base de job-ops con su propia función de copia y no copiando el archivo?** Mientras job-ops escribe, un archivo copiado a mitad puede quedar roto. La copia en caliente da una versión coherente y se comprueba con una revisión de integridad.
2. **¿Por qué si la nube falla la copia queda «solo local» y no «fallida»?** La copia de casa sí existe y es válida; marcarla fallida mentiría. Se guarda y se avisa para arreglar la subida.
3. **¿Por qué la clave privada entra por la entrada estándar?** Así nunca se escribe en disco ni en un registro del servidor; solo vive en memoria mientras se restaura.

## Bloque 8 · Paso 4 — Pantalla «Copias»
**Qué y por qué:** la web ya tiene la pantalla «Copias»: dice si la última copia salió bien, cuándo fue, cuánto pesa, si está también fuera de casa y cuándo toca la próxima, con 30 noches en una franja y la lista de las 14 copias del servidor. Así Arin ve el estado de sus copias de un vistazo y sabe qué hacer si una falla.
1. **¿Por qué la noche «solo en el servidor» lleva rayas y no solo un color distinto?** Quien no distingue bien los colores, o ve la pantalla en gris, también debe notar la diferencia. La forma lleva la información, el color solo la refuerza.
2. **¿Por qué si la última copia falló se enseña «última copia buena» y no la fallida?** Lo que importa a quien mira es qué datos tiene a salvo. Se enseña la última copia que sirve y el aviso explica qué pasó anoche.
3. **¿Por qué se prueba la pantalla con datos falsos y no con el servidor real?** Así se pueden forzar los casos raros (vacía, fallida, solo local) siempre igual y en cualquier momento, sin romper nada de verdad.

## Bloque 8 · Paso 5 — Copias en el servidor real y prueba de restauración
**Qué y por qué:** las copias ya funcionan de verdad: cada noche a las 4 el servidor hace la copia, la cifra y la sube a Cloudflare R2, y una prueba de restauración demostró que se puede recuperar. Por el camino salieron dos problemas reales: la red de casa contestaba con un certificado falso para dos direcciones de R2 (se fijó una dirección buena) y la base temporal de la prueba no tenía los usuarios del panel (se ignoran los permisos al restaurar).
1. **¿Por qué se hace una prueba de restauración y no basta con que la copia exista?** Una copia que nunca se ha abierto es una esperanza, no una copia. La prueba la abre en una base temporal y compara los datos con los reales; solo así se sabe que sirve.
2. **¿Por qué falló la restauración la primera vez y qué se hizo?** El volcado incluía permisos para usuarios que no existen en la base temporal. Se restauró sin permisos (`--no-privileges`): para comprobar los datos no hacen falta.
3. **¿Por qué fijar la dirección de R2 en el servicio de copias?** En esa red dos direcciones de Cloudflare las contestaba un aparato con un certificado falso y la subida fallaba con «fetch failed». Cloudflare tiene más direcciones válidas; fijar una buena evita el aparato, y si algún día cambia, la copia queda «solo local» y el panel avisa.

## Bloque 8 · Paso 6 — App de prueba y simulador de visitas
**Qué y por qué:** ya hay una app de prueba propia que puede fallar a propósito (errores, base de datos caída, lentitud, memoria llena, cierre) y un simulador que le manda visitas. Así el panel se puede probar con problemas reales y controlados, algo que no se puede hacer con job-ops. Las rutas de fallo solo existen si se encienden con una variable.
1. **¿Por qué las rutas de fallo dan «no existe» si no se encienden?** Una app con botones de romperse nunca debe poder romperse por accidente. Apagadas, ni siquiera se sabe que existen.
2. **¿Por qué el simulador corre en el servidor y no en el Mint?** La red privada solo deja pasar del Mint al servidor el acceso remoto y la web. El simulador, dentro del servidor, llega a la app de prueba sin abrir nada nuevo.
3. **¿Por qué la prueba de memoria tiene un tope?** Sin tope, la prueba podría llenar la memoria del servidor entero. Con tope se provoca el fallo dentro del límite del contenedor y no afecta a nada más.


## Bloque 8 · Paso 7 — job-ops blindado y revisión de contenedores
**Qué y por qué:** job-ops corría sin límites y como administrador. Ahora tiene tope de memoria y CPU, sin capacidades extra y con el sistema de archivos de solo lectura, y un script revisa todos los contenedores y avisa si alguno se sale de las reglas. Lo que no se puede cumplir queda como excepción escrita con su motivo.
1. **¿Por qué probar cada opción de blindaje por separado?** Porque así, si la app se rompe, se sabe cuál fue la causa y solo se quita esa. Aquí funcionaron todas menos cambiar de usuario.
2. **¿Por qué fijar la imagen por huella (digest) y no por «latest»?** «latest» cambia sola y puede traer una versión rota o comprometida sin avisar. La huella garantiza que arranca exactamente lo que se probó.
3. **¿Para qué sirve un script de auditoría con excepciones?** Convierte «creo que está blindado» en una comprobación repetible. Las excepciones, con motivo, evitan que un fallo nuevo pase desapercibido entre los conocidos.

## Bloque 8 · Paso 8 — Medición, simulador en real y cierre
**Qué y por qué:** el panel entero gasta unos 232 MB (límite 500), medido 10 minutos en el servidor real. Se lanzó el simulador y el panel detectó los fallos y los explicó con IA. Al mirar de cerca salió un hueco: un cierre con reinicio rápido no aparecía en la línea de tiempo, y se arregló sin tocar las alertas. Los avisos al móvil estaban apagados, así que esa parte queda por probar.
1. **¿Por qué se mide durante 10 minutos y no una sola vez?** Una sola muestra puede pillar un momento raro. Con muchas muestras se ve la media y el pico, y el pico es lo que decide si se llega al límite.
2. **¿Por qué no se cambió la función que detecta caídas, aunque era lo más fácil?** Las alertas usan esa misma función: cambiarla habría avisado por cada reinicio. Se añadió una función aparte solo para la línea de tiempo, y una prueba lo detectó a tiempo.
3. **¿Por qué no se encendieron los avisos al móvil para probarlos?** Los había apagado Arin; encenderlos manda avisos reales a su teléfono. Se anota como pendiente y se pide permiso, en vez de decidir por él.


## Bloque 9 · Paso 1 — Plan de la instalación por otra persona
**Qué y por qué:** se planeó cómo otra persona instala Vigía en su servidor con una sola orden y un asistente en el navegador. Al leer lo hecho salieron cosas que solo valían para el servidor de Arin (rutas con su nombre, copias que exigían R2, un dominio propio con Cloudflare), y el plan las vuelve configurables. Son 8 pasos: primero el asistente, luego el instalador, luego actualizar y desinstalar, y al final pruebas en una máquina virtual limpia.
1. **¿Por qué el dominio se elige en la terminal y no en el asistente, como decía el mapa?** El asistente se abre por HTTPS, y para eso ya tiene que existir un nombre con certificado. Por eso el instalador lo pregunta antes y el asistente solo lo enseña y lo confirma.
2. **¿Por qué el asistente pide un código que sale en la terminal?** Cualquiera de la red privada podría abrir la web antes que el dueño y quedarse con el panel. El código solo lo ve quien instaló, sirve una vez, caduca en 24 horas y se quema tras 10 intentos.
3. **¿Qué pasa si una actualización rompe algo después de cambiar la base de datos?** Antes de actualizar se guarda una copia de la base. Si la versión nueva no arranca, se vuelve a la anterior y, si la base ya había cambiado, se restaura esa copia, para que la versión vieja encuentre los datos como los dejó.

## Bloque 9 · Paso 2 — API del asistente de primera vez y código de un solo uso
**Qué y por qué:** se construyó la parte del servidor del asistente: un código de un solo uso que sale en la terminal y deja crear el único usuario con su segundo factor desde el navegador. Solo responde dentro de la red privada de Tailscale. Así, quien instala es el primero en entrar, y la instalación de Arin, que ya tiene usuario, nunca verá el asistente. También se puede poner desde la API la dirección del vigilante externo, guardada cifrada.
1. **¿Por qué se guarda solo el hash del código y no el código?** Si alguien leyera la base de datos no podría usarlo. El código se enseña una vez en la terminal; en la base queda solo su huella, que no se puede volver al código.
2. **¿Por qué el código se quema tras 10 fallos y además caduca a las 24 horas?** Son 12 caracteres, así que adivinarlo ya es difícil; el tope de fallos y la caducidad cortan el intento de fuerza bruta. El límite por minuto es solo un apoyo: la protección real es el quemado.
3. **¿Qué pasa si ya existe un usuario?** La fase es «hecho»: el código no se puede pedir, el paso de usuario devuelve «ya hecho» y la migración marca el asistente como terminado. Así nadie con acceso a la red privada puede crear un segundo usuario ni ver otro QR.

## Bloque 9 · Paso 3 — Pantalla del asistente de primera vez
**Qué y por qué:** ya existe la pantalla `/setup`: pide el código de la terminal, enseña la dirección, crea el usuario, activa el código de 6 cifras con su QR y luego deja conectar la IA, el móvil y el vigilante externo (todo opcional, con «Saltar»). Termina en «Todo listo» con el semáforo y cierra el asistente. Hasta que se termina, `/login` y el panel llevan a `/setup`. Se probó de punta a punta con un navegador real contra un servidor de prueba sin usuario.
1. **¿Por qué el servidor dice «abierto» aunque el navegador no tenga sesión del asistente?** Esa fase significa «hay un código vigente». La pantalla no puede saber si ya tiene sesión, así que prueba el primer paso y, si responde «bloqueado», vuelve a pedir el código. Mi primera versión daba vueltas sin parar porque no distinguía esos dos casos.
2. **¿Por qué los errores salen al salir del campo y no mientras se escribe?** Marcar en rojo un campo que aún se está rellenando molesta y asusta. Se avisa al salir, el aviso desaparece en cuanto se vuelve a escribir, y el botón de seguir nunca está apagado: si falta algo, lo señala.
3. **¿Por qué el paso final deja entrar aunque el semáforo no esté verde?** El asistente instala; no es quien decide si el servidor está sano. Enseña lo que ve y la persona decide. Obligar a un verde dejaría encerrado a quien instala en una máquina sin sensores, por ejemplo una virtual.

## Bloque 9 · Paso 4 — Instalador: comprobación, secretos, certificado y arranque
**Qué y por qué:** ya hay un instalador: una persona lanza un comando, el programa comprueba que su servidor sirve (memoria, disco, Docker, Tailscale), genera las contraseñas sin enseñarlas, prepara el certificado HTTPS, crea una clave para las copias (la enseña una sola vez), arranca todo y escribe en pantalla la dirección y el código de un solo uso. Las comprobaciones solo miran: nunca cambian la seguridad del equipo ajeno. Se probó con órdenes falsas (Docker, Tailscale…) porque no hay un servidor limpio hasta el Paso 6.
1. **¿Por qué probar un instalador con «órdenes falsas»?** Porque así se puede simular un servidor con poca memoria, sin HTTPS o con el puerto ocupado en un segundo y sin tocar nada real. La prueba comprueba la decisión del instalador, no Docker.
2. **¿Por qué la clave privada de las copias se enseña una vez y pide teclear sus últimas 4 letras?** Si el servidor la guardara, quien robe el servidor abriría también las copias. Y si la persona no la guardó, la copia no sirve para nada; teclear el final prueba que la ha visto y copiado. La pública sí se guarda porque solo sirve para cifrar.
3. **¿Por qué un disco sin SMART no debe hacer fallar el temporizador?** En una máquina virtual SMART no existe, y no es una avería. Si el temporizador fallara cada hora, llenaría el panel de problemas falsos y la persona dejaría de fiarse de los avisos.

## Bloque 9 · Paso 5 — Actualizar, desinstalar y publicar versiones
**Qué y por qué:** ahora Vigía se actualiza con una orden. Antes de cambiar nada guarda una copia de la base de datos; si la versión nueva no arranca, vuelve sola a la anterior y, si la nueva ya había cambiado la base, la deja como estaba. También se puede desinstalar (conserva tus datos) y hay un flujo que, al crear una etiqueta de versión, arma el paquete que instala otra persona. La etiqueta no se creó: se dejó todo probado sin publicar.
1. **¿Por qué se descargan las imágenes nuevas antes de cambiar nada?** Si la descarga falla (sin internet, versión que no existe), la máquina queda exactamente igual. Cambiar primero los archivos y descargar después obligaría a deshacer cosas por un fallo que se podía detectar antes.
2. **¿Por qué solo se restaura la copia de la base si cambió el número de migraciones?** Si la versión nueva no tocó la base, la base actual ya es válida para la versión vieja, y restaurar perdería lo escrito en esos minutos. Si sí la cambió, la vieja no entendería el esquema nuevo, y entonces hay que volver a la copia.
3. **¿Por qué desinstalar no borra los datos y borrarlos pide escribir una frase exacta?** Un desinstalar por error no debe destruir la base ni las copias. Borrar todo es irreversible, así que se exige escribir `delete everything`, y además se comprueba que las carpetas a borrar no sean rutas peligrosas como `/`.

## Bloque 9 · Paso 6 — Guía de instalación y ensayo en máquina virtual
**Qué y por qué:** se escribió la guía para otra persona y se montó una máquina virtual limpia (Ubuntu como el servidor de Arin) para seguirla de verdad: Docker, Tailscale, instalador, asistente en el navegador, actualización buena, actualización rota que vuelve sola atrás, y desinstalar sin dejar rastro. El ensayo encontró dos fallos reales del código y varios huecos de la guía que con órdenes falsas nunca habían salido.
1. **¿Por qué falló `vigia setup-code` solo en la máquina real y no en las pruebas?** La orden intentaba migrar la base con el usuario limitado de la API, que no tiene permiso de crear nada. Las pruebas usaban una base de desarrollo con un solo usuario con todos los permisos. Solo con la base real y los usuarios separados se vio. Las migraciones ya las hace un servicio aparte.
2. **¿Por qué se actualizó el servidor antes de instalar y qué pasó con los «problemas» del primer arranque?** Un servidor nuevo trae decenas de actualizaciones pendientes y el semáforo se pone ámbar por ellas, así que la guía lo pide antes. Además, al arrancar por primera vez algunos contenedores escriben avisos que parecen errores; el panel los registra y hay que marcarlos como resueltos una vez. Es honesto decirlo en la guía y apuntar la mejora, no esconderlo.
3. **¿Cómo se sabe que la vuelta atrás funciona de verdad?** Se publicó a propósito una versión con un control de salud que siempre falla. La orden salió con el código 3, el archivo de versión volvió al anterior, la API quedó sana y el compose roto no estaba en `/opt/vigia`. Una vuelta atrás que nunca se ha visto fallar no se puede dar por buena.

## Bloque 9 · Paso 7 — Instalación limpia de punta a punta
**Qué y por qué:** se instaló Vigía en una máquina virtual sin nada, como lo haría otra persona: unirla a Tailscale, firmarla (Tailnet Lock), instalar, abrir el asistente, mirar el semáforo, desinstalar y borrar todo. Esta vez la hizo Claude porque Arin estaba en el móvil; la prueba de «otra persona» sigue pendiente.
1. **¿Por qué hay que firmar la máquina nueva en Tailscale?** Con Tailnet Lock una máquina nueva queda «bloqueada» hasta que otra ya de confianza firma su clave. Así, aunque alguien robe tu cuenta, no puede meter un equipo suyo en tu red.
2. **¿Por qué no se usó la llave SSH de Arin para entrar a la máquina de prueba?** Tiene frase y no estaba cargada en memoria; en vez de pedirla o buscarla, se creó una llave desechable solo para la máquina virtual. Una llave de usar y tirar no pone en riesgo nada real.
3. **¿Por qué después de desinstalar ya no se puede usar `--purge`?** Desinstalar quita la propia orden `vigia`, y `--purge` es una opción de esa orden. Es un detalle fácil de pasar por alto: se anotó en la guía para que quien quiera borrar todo lo haga desde el principio.

## Bloque 9 · Paso 8 — El servidor real pasa al instalador
**Qué y por qué:** el servidor de Arin se instaló a mano antes de que existiera el instalador. Se creó la versión `v1.0.0-rc.1` y se actualizó con `vigia update`, sacando la orden `vigia` del propio paquete porque el servidor todavía no la tenía. Antes se copió el `.env` y se añadieron dos ajustes nuevos. Así el servidor real usa el mismo camino que usará cualquier otra persona.
1. **¿Por qué una versión «rc» y por qué crearla antes del paso final?** «rc» es candidata a versión final: se prueba el camino completo de publicar y actualizar sin comprometerse a que sea la definitiva. Si algo falla se publica rc.2; con `v1.0.0` ya no sería tan limpio.
2. **¿Cómo se actualiza un servidor que aún no tiene la orden `vigia`?** Se descarga el paquete, se desempaqueta en una carpeta temporal y se ejecuta la orden desde ahí apuntando a `/opt/vigia`. Al terminar bien, la actualización instala la orden en `/usr/local/bin`. Hace falta antes copiar el `.env` por si hay que volver atrás.
3. **¿Cómo se comprobó que la copia nocturna seguía incluyendo job-ops?** No se esperó a las 04:00: se lanzó el servicio de copia a mano y se miró el registro en la base (`ok`, subida a R2 y `sqlite: true`). Una comprobación que se puede provocar al momento vale más que esperar una noche.

## Bloque 10 · Paso 1 — Plan de la demo pública y el portafolio
**Qué y por qué:** se planificó el último bloque de la v1 en 9 pasos: una demo pública que no toca el servidor, publicarla, revisar la cadena de suministro, un escaneo de puertos desde fuera de casa, el modelo de amenazas final, medir memoria y CPU, el video, los README y el cierre. El cierre va solo y al final porque necesita 4 semanas seguidas de funcionamiento (hacia el 10-01-2027).
1. **¿Cómo te aseguras de que una demo pública no se conecta a tu servidor?** Toda la red de la web pasa por una sola puerta; la demo la cambia por datos simulados en memoria. Y hay dos candados: una prueba automática que cuenta las peticiones (tiene que dar 0 fuera de la propia web) y una cabecera CSP que el navegador usa para bloquear cualquier conexión a otro sitio.
2. **¿Por qué el escaneo de puertos tiene que hacerse desde fuera de casa?** Desde dentro se ve el servidor por la red local, no lo que ve un atacante de internet. Desde los datos del móvil se ve la IP pública de casa (lo que deja pasar el router) y, con IPv6, el servidor directamente, porque en IPv6 no hay router que traduzca direcciones.
3. **¿Por qué fijar las imágenes por digest y no solo por etiqueta?** Una etiqueta se puede mover a otra imagen; un digest es la huella del contenido y no cambia. Si el paquete de cada versión lleva los digests y GitHub certifica (atestación) que ese paquete salió de nuestro flujo, quien instala sabe que recibe exactamente lo que se probó.

## Bloque 10 · Paso 2 — Una sola puerta de red y la API simulada
**Qué y por qué:** la web ahora habla con el exterior solo por un archivo (`network.ts`): las peticiones, el canal en vivo y el service worker. La demo pública cambia esa puerta por una API falsa en memoria, con datos de ejemplo que se calculan siempre respecto a «ahora». Así la demo no puede llamar a un servidor real aunque se quiera, y la web de verdad no lleva nada de la demo dentro. Los mismos datos sirven para las pruebas e2e, de modo que lo que se enseña y lo que se prueba es lo mismo.
1. **¿Por qué una puerta explícita y no sustituir `window.fetch` en la demo?** Cambiar un global funciona, pero es invisible: quien depura no sabe por qué `fetch` no sale a la red. Con una puerta, cualquiera ve en un archivo qué sale de la página y la demo solo la configura al arrancar. Además se puede probar que nada se salta la puerta.
2. **¿Por qué las fechas de los datos de ejemplo son relativas a «ahora»?** Si fueran fijas, abrir la demo meses después mostraría gráficas vacías y problemas «de hace 40 días», y parecería abandonada. Con funciones `(now) => datos` el historial acaba siempre en el momento actual, y se prueba con dos fechas distintas.
3. **¿Por qué el aviso de notificaciones podía quedarse «comprobando» para siempre y cómo se evitó?** Esa pantalla espera al service worker; la demo no tiene ninguno, así que la espera nunca termina. Ahora, si la puerta dice que no hay service worker, la pantalla responde «no disponible» al momento, y hay una prueba que lo exige.

## Bloque 10 · Paso 3 — La demo: entrada, aviso, build y candados
**Qué y por qué:** la demo pública ya se puede abrir en local. Es la misma web con otra puerta de entrada: antes de pintar nada cambia la red por el simulador y muestra un aviso arriba. Tiene su propio build y varios candados que impiden publicar datos reales o conectarse fuera. Al probarla de verdad salió un fallo importante: el build llevaba la web real y nadie se quejaba.
1. **¿Cómo pudo salir en verde un build que empaquetaba la web equivocada?** La prueba llamaba a la función que cambia el HTML y miraba su resultado, que era correcto. Pero Vite la ejecutaba después de empaquetar, cuando ya era tarde. La prueba nueva hace un build real y mira qué archivos lleva dentro: se comprueba el resultado, no la pieza.
2. **¿Por qué el simulador no debe contestar en el mismo instante?** Un servidor real siempre tarda algo, y el código cuenta con ello: primero pide el tema y luego se apunta a escucharlo. Una respuesta instantánea llega antes de que haya nadie escuchando y se pierde. Un simulador tiene que imitar también los tiempos, no solo los datos.
3. **¿Por qué la comprobación de datos reales dice la posición pero no el texto encontrado?** Porque los registros del CI de un repositorio público los lee cualquiera. Si el aviso copiara el dato, la propia alarma sería la fuga. Con archivo, patrón y posición basta para encontrarlo.

## Bloque 10 · Paso 4 — La demo publicada
**Qué y por qué:** la demo está en internet, en `vigia.mimbri.com`, servida por Cloudflare y sin ningún camino hacia el servidor de casa. La publica GitHub solo, y únicamente si antes pasan los candados: sin datos reales, sin claves y sin conexiones hacia fuera. La clave para publicar solo sirve para eso. Al verla de verdad salieron dos defectos en las gráficas que ninguna prueba había notado.
1. **¿Qué pasa si roban la clave con la que se publica la demo?** Podrían cambiar las páginas de Cloudflare Pages de la cuenta, pero no el DNS ni el servidor. Está guardada en un espacio de GitHub que solo puede usar la rama `main`, y la hoja de emergencia dice cómo anularla y volver a publicar una copia limpia.
2. **¿Por qué repetir las pruebas contra el sitio publicado si ya pasaban en local?** Porque las cabeceras de seguridad las pone Cloudflare, no la vista previa local. Solo en el sitio real se ve si la CSP bloquea algo que la web necesita y si un enlace directo responde.
3. **¿Cómo pudo haber una línea invisible en una gráfica sin que fallara nada?** Pedía un color que no existía, y el navegador no avisa: simplemente no la pinta. Las pruebas miraban que la gráfica existiera, no que se viera. Ahora una prueba comprueba que cada color de las gráficas está definido en los dos temas.

## Bloque 10 · Paso 5 — Cadena de suministro: digests y atestación
**Qué y por qué:** cada versión que se publica ahora lleva en su paquete la huella exacta (digest) de sus 6 imágenes, y GitHub certifica con una atestación que el paquete salió del flujo de este repositorio. Antes el paquete solo nombraba las imágenes por etiqueta, y una etiqueta se puede mover. También se quitó código muerto (`create-user`), se arregló un aviso de seguridad (minimatch), se cerró otro con motivo (esbuild, solo desarrollo) y se escribió qué se fija, qué se comprueba y qué riesgo queda.
1. **¿Qué diferencia hay entre una etiqueta y un digest, y por qué ponerlos juntos?** La etiqueta es un nombre que se puede apuntar a otra imagen; el digest es la huella del contenido y no cambia. Se escriben juntos (`<sha>@sha256:…`) para que Docker use la huella y quien mire `docker ps` siga viendo de qué versión se trata.
2. **¿Por qué `vigia update` tuvo que descargar con el compose nuevo y no con el viejo?** El compose decide qué imágenes se usan. Con el viejo y dos versiones con digest seguidas no se descargaría nada, y la promesa «si la descarga falla no se cambia nada» dejaría de cumplirse. Pero el compose nuevo puede pedir secretos que aún no existen, así que se descarga con una copia temporal del `.env` que ya los lleva.
3. **¿Por qué se cerró el aviso de esbuild en vez de arreglarlo, y el de minimatch no?** esbuild llegaba solo por drizzle-kit (herramienta de desarrollo), el fallo está en un servidor de desarrollo que nunca se arranca, no está en las imágenes y no existe versión estable que lo quite: se cierra con motivo escrito. minimatch sí tenía versión arreglada dentro del rango y además llegaba a producción por otro paquete: se actualizó.

## Bloque 10 · Paso 6 — Modelo de amenazas final (y un escaneo que no pudo ser)
**Qué y por qué:** se escribió el modelo de amenazas completo del proyecto: por cada área, qué amenaza existe, qué la frena, dónde se vio comprobado y qué riesgo queda. Cada fila se comprobó antes en el código, en el servidor o en la bitácora, y lo que no se hizo se dice. El escaneo de puertos desde fuera no se pudo hacer porque el móvil no comparte internet; en vez de inventar un resultado se dejó el documento diciendo que está pendiente, con los comandos listos. También se verificaron por fin las atestaciones de la versión rc.2.
1. **¿Por qué un modelo de amenazas lleva una columna de «riesgo que queda»?** Porque ninguna defensa es total. Decir qué no se cubre (el router, el robo físico con el disco sin cifrar, una cuenta robada) es lo que lo hace creíble, y dice dónde invertir después.
2. **¿Por qué no se pone como prueba lo que no se ejecutó, aunque «seguro que está bien»?** Una frase de seguridad sin comprobar es peor que un hueco: da confianza falsa. Lo leído desde dentro del servidor muestra cómo está configurado, no lo que ve internet; por eso el escaneo externo sigue pendiente y así consta.
3. **¿Cómo se sabe que una verificación de firma funciona y no dice «bien» siempre?** Con un control negativo: se alteró una copia de `install.sh` y `gh attestation verify` falló con salida 1, mientras los archivos auténticos dieron salida 0. Y se miró el código de salida de gh, no el de una tubería que lo tapaba.

## Bloque 10 · Paso 7 — Consumo medido, avisos al móvil y guion del video
**Qué y por qué:** el script de medición ahora mide también la CPU, y se midió el servidor real dos veces: en reposo y con tráfico simulado. Los números caben en los límites (243 MB y 2 % de la máquina de media con carga). Los avisos al móvil se activaron y se comprobaron de punta a punta: error nuevo, problema, aviso, explicación de la IA y reinicio con código, todo visible en la base. De ese ensayo salió el guion del video con sus trucos: un texto de error nuevo cada vez y una sola conexión al servidor. También salió un fallo de diseño: el panel no deja reiniciar la app de ejemplo.
1. **¿Por qué la medición con carga tuvo que repetirse?** La primera vez el contenedor que genera la carga estaba contando dentro del total de la pila y la inflaba. Se escribió una prueba que lo exigía, se vio fallar, se corrigió el script y se midió de nuevo. Un número medido con el instrumento mal calibrado no vale aunque «parezca razonable».
2. **¿Por qué la CPU se da en dos escalas (% de un núcleo y % de la máquina)?** Docker cuenta 100 % por núcleo, así que en un portátil de 4 CPU lógicas un 8 % de un núcleo es solo un 2 % de la máquina. El límite del proyecto («10 % de la máquina») se compara con la segunda cifra; la primera sirve para ver qué contenedor trabaja más.
3. **¿Por qué el ensayo es más fiable que «mirar que el código está bien»?** Porque encontró cosas que ninguna prueba veía: el panel prohíbe reiniciar cualquier contenedor llamado `vigia-…` (también la app de ejemplo), y un error repetido no vuelve a avisar porque solo avisan los problemas nuevos. Se descubrió ejecutando el recorrido real, y se dejó por escrito en el guion y en ideas en vez de maquillarlo.


## Bloque 10 · Paso 8 — README en inglés y en español
**Qué y por qué:** el README es lo primero que ve un reclutador, así que ahora cuenta en dos frases qué es Vigía, enseña la demo y capturas reales (sacadas de la demo, nunca del servidor), explica cómo está hecho con un diagrama, lista las decisiones con su ficha, enlaza lo que se hizo para protegerlo y da las cifras medidas con su documento de origen. Hay una versión en inglés y otra en español, cada una enlazada a la otra. Cada cifra se copió de su documento y se comprobó, y cada enlace se probó con un bucle. Donde algo no se hizo (el escaneo desde fuera), el README lo dice en vez de presumir.
1. **¿Por qué las cifras del README llevan enlace al documento de donde salen?** Para que se puedan comprobar y para que no haya dos versiones: si la medición cambia, se cambia en un sitio y el README apunta a él. Una cifra sin origen es una opinión; con origen es un dato.
2. **¿Por qué el README no dice «0 puertos abiertos a internet» a secas?** Porque el escaneo desde fuera de casa todavía no se hizo, y solo se comprobó desde dentro (cortafuegos y puertos que escuchan). Se escribe lo que se verificó y lo que falta. Una afirmación de seguridad sin comprobar da confianza falsa, y un entrevistador lo nota.
3. **¿Por qué las capturas salen de la demo y no del servidor real?** La demo usa datos inventados con direcciones de documentación, y el servidor real enseñaría nombres, direcciones y horas de verdad en un repositorio público. Con la demo la captura es la misma pantalla sin riesgo, y además cualquiera puede abrir el mismo sitio y comprobarlo.

## Bloque 10 · Paso 9 — Cierre de la v1
**Qué y por qué:** se repasaron las cinco metas de la v1 con su prueba. Dos están cumplidas (memoria y pruebas) y tres no del todo: faltan las cuatro semanas seguidas, el resultado de un escaneo desde fuera y poder explicar todas las piezas. Tampoco hay video ni ha instalado Vigía otra persona. Arin decidió cerrar igualmente y los documentos lo dicen. Al buscar las pruebas apareció un fallo: el consumo por app nunca se guardaba.
1. **¿Por qué cerrar una versión diciendo qué metas no se cumplieron?** Porque cerrar es una decisión y cumplir es un hecho, y no hay que mezclarlos. Quien lee el proyecto puede comprobar cada meta, y una lista honesta de lo que falta da más confianza que un «todo hecho» que no aguanta una pregunta.
2. **¿Cómo pudo estar vacío el historial por app con 1.774 pruebas en verde?** Cada pieza se probaba por separado con datos que ya traían el consumo. En el servidor real el portero manda esos dos valores vacíos y la API los salta sin avisar. Faltaba una prueba que uniera las dos piezas, y mirar la tabla real.
3. **¿Qué es el portero y por qué solo él toca el servidor?** Es un programa pequeño con una lista cerrada de órdenes, y cada orden va firmada. Tailscale decide quién llega al servidor; el portero decide qué se puede hacer dentro. Si alguien roba la sesión del panel, sigue sin poder mandar lo que quiera.

## V2 — Diseño aprobado
**Qué y por qué:** antes de construir se escribió qué debe hacer la v2, qué queda fuera y qué sería un fracaso. La idea central: Claude vigila y repara, y Arin autoriza. También se buscaron los huecos al principio, para no añadir cosas a mitad de camino.
1. **¿Por qué Claude no tiene mando libre sobre el servidor?** Porque lee registros, y un registro puede traer una orden trampa escrita por otra persona. Solo puede proponer arreglos de una lista cerrada; Arin los aprueba con su código y el portero los ejecuta. Aunque engañen a la IA, no puede salirse de la lista.
2. **¿Cómo se baja de 76 problemas a 0 sin esconder fallos?** Evitando el ruido en su origen (arranques y apps de prueba) y revisando cada grupo con su motivo. Hay avisos que ninguna regla puede callar, como una app caída, y lo silenciado se sigue contando a la vista.
3. **¿Qué hace que el diseño pueda crecer?** Cada app lleva su propia ficha, así que una nueva aparece en las cajas, en Info y en Reparador sin cambiar Vigía. Cada reparación es una pieza separada con su prueba, y los datos ya van separados por servidor.

## V2 · Paso 0 — El plan
**Qué y por qué:** el diseño aprobado se partió en 7 bloques y 59 ventanas, y solo se detalló el primer bloque, porque el código de los demás habrá cambiado cuando lleguen. Antes de escribir se miró el servidor de verdad. Eso quitó trabajo (la hora ya va bien, el borrado de medidas ya corre) y descubrió un fallo: comprobar una copia de seguridad fallaría en cuanto no hubiera datos de job-ops.
1. **¿Por qué detallar solo el primer bloque y no los siete?** Un plan detallado cita archivos y líneas. Si se escribe meses antes de usarlo, el código ya es otro y el plan engaña. El mapa fija qué se hace y en qué orden; el detalle se escribe justo antes de construir.
2. **¿Cómo se prueba una versión en el servidor sin publicarla?** Se construyen las imágenes en el ordenador de trabajo, se llevan al servidor y se instalan con la misma orden de actualizar de siempre, que guarda una copia y vuelve atrás sola si algo falla. Así los fallos salen antes de subir y cada bloque queda en un solo commit.
3. **¿Cómo se cambia la base de datos sin cerrar la puerta de vuelta?** Solo se añaden tablas y columnas, sin borrar, renombrar ni meter valores que la versión vieja no conozca. La versión anterior ignora lo nuevo y sigue funcionando con los mismos datos.

## V2 · Bloque 1 · Paso 1 — Pruebas rápidas
**Qué y por qué:** antes de construir nada se probaron las dos cosas que podían tumbar parte del plan: que un enlace abra la terminal con la orden escrita y que el iPhone acepte la cara en el dominio del panel. Para la cara se puso una página suelta en el servidor durante unos minutos y se quitó, comprobando que todo quedó idéntico. Las dos funcionan, así que el plan sigue igual.
1. **¿Por qué probar esto antes de construir el resto?** Porque dos bloques enteros dependen de ello y la prueba cuesta minutos. Si fallaba, se sabía ya y la salida estaba decidida (copiar el texto y entrar con contraseña), sin tirar trabajo hecho.
2. **¿Por qué el enlace deja el texto escrito pero no lo envía?** Porque cualquier página web puede tener un enlace así. Si se enviara solo, pulsar un enlace bastaría para dar órdenes a un programa que actúa en tu ordenador. Enviar es la confirmación de la persona, y el enlace de Vigía solo llevará el número del problema, nunca un registro.
3. **¿Por qué la prueba de la cara tenía que hacerse en el dominio real y con conexión segura?** Una llave de acceso (passkey) queda atada al dominio donde se crea y el navegador solo la permite con HTTPS. Probarla en el ordenador local no diría nada sobre el iPhone contra el panel.

## V2 · Bloque 1 · Paso 2 — Copiar job-ops
**Qué y por qué:** antes de quitar job-ops del servidor se trajo una copia al ordenador de Arin, se comparó con la del servidor (filas de las 35 tablas y huella de cada archivo) y se abrió de verdad. Hay dos copias: una intacta que no se puede escribir y otra para usar. Arin entró y vio sus ofertas y su currículum. No se borró job-ops.
1. **¿Por qué no basta con copiar el archivo de la base de datos mientras la app está en marcha?** Porque SQLite puede tener lo último escrito en otro archivo aparte (`-wal`) y, si se copia a medias de una escritura, la copia puede salir rota o incompleta. La función de copia de SQLite entrega una foto coherente sin parar la app.
2. **¿Para qué comparar filas si las huellas ya coinciden?** La huella demuestra que el archivo llegó igual que salió, pero no que saliera completo. Contar las filas contra la base viva demuestra que la foto lo tenía todo. Son dos fallos distintos.
3. **¿Por qué abrir la copia, si los números cuadran?** Porque una copia solo vale si se puede usar. Al abrirla se prueba también lo que no está en la base: la configuración, la versión del programa y que el usuario puede entrar. Después ya se puede borrar el original con tranquilidad.

## V2 · Bloque 1 · Paso 3 — Quitar job-ops del servidor
**Qué y por qué:** job-ops se quitó del servidor porque ya vive en el ordenador de Arin. El orden importaba: primero parar, luego comparar, después sacarlo de las copias nocturnas y solo entonces borrar. Al final se cerró su entrada en la red. El servidor ganó unos 8 GB de disco y unos 300 MB de memoria.
1. **¿Por qué comparar otra vez con la app parada, si ya se había comparado?** Porque entre la copia y el borrado la app seguía viva y podía guardar algo nuevo. Parada, ya no cambia nada, y lo comparado es exactamente lo que se borra. Además se comparó el contenido de cada fila: contar filas no detecta una oferta editada.
2. **¿Por qué no se quitó la línea de job-ops de la configuración de Vigía?** La versión instalada la exige para arrancar las copias. Se dejó apuntando a una carpeta vacía: la copia sigue funcionando y se puede volver a la versión anterior. El código que la pide se quita en el paso siguiente.
3. **¿Por qué cerrar el puerto si ya no hay nada escuchando detrás?** Porque un permiso olvidado sigue vivo: si mañana otro programa usa ese puerto, quedaría accesible sin que nadie lo decidiera. Se comprobó en las reglas que aplica el servidor, no solo en la pantalla donde se cambiaron.

## V2 · Bloque 1 · Paso 4 — Quitar job-ops del código
**Qué y por qué:** job-ops ya no estaba en el servidor, así que se quitó del programa de copias, del instalador y de los documentos. Primero se cambiaron las pruebas y se vieron fallar; después se borró el código. Ahora la copia nocturna es solo la base de datos de Vigía, y una copia vieja que aún traiga job-ops se sigue pudiendo restaurar.
1. **¿Por qué escribir una prueba de una copia vieja?** Porque las copias duran semanas y el programa cambia en un día. Si el programa nuevo no entiende una copia antigua, se descubre justo cuando hace falta. La prueba mete un archivo sobrante en la copia y exige que se restaure igual.
2. **¿Por qué el instalador ya no crea la línea de job-ops, pero la actualización no la borra?** Una instalación nueva no la necesita. Una antigua sí, porque si hay que volver a la versión anterior, esa versión no arranca las copias sin ella. Quitar algo y conservar la vuelta atrás son dos cosas distintas.
3. **¿Por qué no se reescribió la decisión antigua sobre las copias?** El documento de decisión cuenta qué se decidió entonces y por qué. Se le añadió un apartado con lo que cambió. Solo se corrigieron las instrucciones para restaurar, porque alguien las va a seguir hoy.

## V2 · Bloque 1 · Paso 5 — Proteger por lista
**Qué y por qué:** el panel se negaba a tocar todo lo que empezara por `vigia-`, y eso bloqueaba también la app de prueba, que está para reiniciarla. Ahora hay una lista con las cinco piezas del panel y vive en un solo archivo. Se mira dos veces: la API mira el nombre que le piden y el portero mira el contenedor que Docker encuentra de verdad.
1. **¿Por qué comprobar lo mismo en dos sitios?** Porque no miran lo mismo. La API ve un texto, y Docker también acepta un identificador en lugar del nombre: pedir `0a1b2c3d4e5f` pasaría el filtro del nombre. El portero pregunta a Docker qué contenedor es y decide con eso. Además, si alguien se hace con la API, el portero sigue negándose.
2. **¿Por qué la lista manda sobre la etiqueta?** Porque la etiqueta se pone a mano y alguien puede ponerla donde no toca. Una línea equivocada en la base de datos habría bastado para poder pararla. Con la lista delante, ese error no tiene efecto, y hay una prueba que lo comete a propósito.
3. **¿Qué tiene de malo proteger por prefijo?** Que protege por casualidad: bloquea lo que se llama parecido y deja fuera lo que se llama distinto. Una lista dice exactamente qué se protege. El precio es que, si nace otra pieza, hay que añadirla, y por eso está escrito en la decisión 0015.

## V2 · Bloque 1 · Paso 6 — Ensayo en el servidor
**Qué y por qué:** antes de publicar nada, la versión se construyó en el ordenador de trabajo y se instaló en el servidor real con la orden de actualizar de siempre. Se probaron la copia, la restauración y la protección de las piezas. Para poder hacerlo, la actualización dejó de buscar en internet las imágenes que el servidor ya tiene.
1. **¿Por qué construir desde una copia limpia del commit y no desde la carpeta de trabajo?** Porque en la carpeta puede haber un archivo que nunca se guardó en git. El ensayo saldría bien con él y la versión publicada fallaría sin él. Construyendo solo con lo guardado, lo que se prueba es lo que se publicará.
2. **¿Cómo se comprueba que una protección funciona sin arriesgar la base de datos?** Pidiendo algo que no hace daño si la protección falla: arrancar lo que ya está en marcha. Si se niega, la protección está. Si lo permitiera, no pasaría nada y el error quedaría a la vista.
3. **¿Qué enseñó la prueba que pasó en verde sin deber?** Que hay que ver fallar cada prueba. En bats, un `! grep` a mitad de la prueba no cuenta como fallo, así que esa prueba no comprobaba nada. Se vio al lanzarla contra el código viejo, que tenía el error.

## V2 · Bloque 1 · Paso 7 — Cierre del bloque
**Qué y por qué:** los commits de trabajo del bloque se juntaron en uno solo antes de subirlo, para que la historia pública cuente qué cambió y no cada tropiezo. Después se publica como versión beta, y el servidor deja la versión de ensayo y pasa a la publicada.
1. **¿Cómo se sabe que al juntar los commits no se perdió nada?** Git calcula una huella de todo el contenido de una versión. Si la huella de `main` y la de la rama son iguales, los archivos son idénticos. Solo entonces se puede borrar la rama. Comparar a ojo no da esa seguridad.
2. **¿Por qué instalar la versión publicada si el ensayo ya funcionaba?** Porque las imágenes del ensayo se construyeron en casa y las publicadas las construyó GitHub, con su huella fijada y una firma que dice de dónde salieron. El código es el mismo, pero lo que debe correr es lo que cualquiera puede comprobar y volver a descargar.
3. **¿Por qué publicar como beta?** Quien instala Vigía recibe la última versión estable, que sigue siendo la `v1.0.0`. La beta deja probar cada bloque en un servidor real sin que una persona de fuera reciba algo a medio hacer.

## V2 · Bloque 2 · Paso 1 — Plan de «Fichas y gasto»
**Qué y por qué:** antes de tocar código se escribió el plan del bloque, con cada decisión ya tomada, para que quien lo ejecute no tenga que inventar nada. Se confirmaron en el código las líneas que citaba el mapa y se cerraron las dos preguntas abiertas: dónde vive el último gasto de cada app y qué cuenta como «el panel» en el aviso de memoria.
1. **¿Por qué el último gasto vive en la memoria del portero y no en la base de datos?** El portero es quien mide. Mide una vez por minuto, pero informa cada 15 segundos, así que guarda la última lectura y la manda en cada informe. El histórico ya va a su tabla. Guardarlo otra vez sería duplicar datos y escribir en la base cuatro veces por minuto. A cambio, si el portero se reinicia, durante unos dos minutos sale «sin datos». Eso es mejor que enseñar una cifra falsa.
2. **¿Por qué el procesador se calcula con dos lecturas y no con una?** Docker cuenta el tiempo de procesador que ha usado un contenedor desde que arrancó. Con una sola lectura solo sale la media desde el arranque, y un contenedor que lleva días tranquilo esconde que ahora va a tope. Restando dos lecturas separadas un minuto sale lo que gastó en ese minuto. Si el contenedor se reinicia entre las dos, el contador vuelve a cero y el plan no da cifra.
3. **¿Por qué una etiqueta no puede convertir un contenedor en pieza protegida?** Porque cualquiera que arranque un contenedor en el servidor puede ponerle etiquetas. La ficha solo describe la app. Lo que se puede tocar desde el panel lo sigue decidiendo una lista fija dentro de Vigía. Por eso las cinco piezas son siempre «panel» aunque su etiqueta diga otra cosa.

## V2 · Bloque 2 · Paso 2 — Dibujo de las cajas
**Qué y por qué:** antes de construir la pantalla se dibujó con datos inventados, para decidir cómo se ve cuando cambiar algo todavía es barato. El primer dibujo ponía las cajas en columnas y quedaban huecos, con la última caja suelta. Ahora todas las cajas ocupan el ancho de la página y las columnas van dentro, con las apps en celdas iguales.
1. **¿Por qué dibujar la pantalla antes de programarla?** Porque mover una caja en un boceto son minutos y moverla en la aplicación obliga a cambiar también las pruebas. Además, quien la va a usar opina sobre algo que ve, no sobre una descripción.
2. **¿Por qué quedaban huecos con las cajas en columnas?** En una rejilla, cada fila mide lo que la caja más alta. Una caja con siete apps al lado de una con dos deja blanco debajo, y la siguiente baja a otra fila como si fuera aparte. Al poner las columnas dentro de cada caja, la diferencia de tamaño solo cambia la altura de esa caja.
3. **¿Cómo se sabe que un diseño no se desborda?** Se abre en el navegador a cinco anchos, en claro y oscuro, en los dos idiomas y en cada estado, y se compara el ancho del contenido con el de la ventana. Son 80 combinaciones que a ojo no se miran y que un guion revisa en segundos.

## V2 · Bloque 2 · Paso 3 — Fichas
**Qué y por qué:** cada app puede decir ahora cómo se llama, para qué sirve, si es real, de prueba o del panel, en qué caja va y dónde está su código. Lo dice ella misma con etiquetas de Docker, escritas junto a su configuración. El portero las lee y las revisa, y la API las guarda en una tabla nueva solo cuando cambian. Así una app nueva se presenta sola y Vigía no hay que tocarla.
1. **¿Qué pasa si alguien escribe mal una etiqueta?** Que esa etiqueta cuenta como si no estuviera y las demás siguen valiendo. La revisión está en un solo sitio, que usan el portero y la API. Si en cambio se rechazara el informe entero, una etiqueta torcida en una app dejaría al panel sin datos de todas.
2. **¿Cómo se sabe que actualizar desde la versión 1 no borra nada?** Una prueba crea la base tal como la dejaba `v1.0.0`, mete datos, hace una foto de todas las tablas, aplica los cambios nuevos y compara. Los cambios solo añaden una tabla, así que también se puede volver a la versión anterior: la tabla de más no le molesta.
3. **¿Por qué escribir en la base solo cuando algo cambia?** El portero informa cada 15 segundos y las fichas casi nunca cambian. Escribirlas cada vez serían miles de escrituras al día que no dicen nada nuevo. La API recuerda lo último que escribió. Si una escritura falla, no lo da por hecho y lo reintenta en el informe siguiente.

## V2 · Bloque 2 · Paso 4 — Gasto por app
**Qué y por qué:** el gasto de cada app no se guardaba nunca. El informe que el portero manda cada 15 segundos iba con la memoria y el procesador vacíos, así que la tabla del histórico estaba vacía en el servidor. Ahora el portero mide las apps en marcha una vez por minuto, recuerda la última lectura y la manda en cada informe. El aviso de «el panel gasta mucha memoria» suma las apps con ficha de panel, y la app de prueba ya no cuenta.
1. **¿Por qué no se vio el fallo si todas las pruebas estaban en verde?** Porque cada lado se probaba con datos puestos a mano. El portero probaba que listaba las apps y la API probaba que guardaba cifras, pero nadie probaba que las cifras del portero llegaran a la base. La prueba nueva usa el portero de verdad contra un Docker de mentira y mira la fila en la tabla. Quitando la medición, falla.
2. **¿Cómo se encontró dónde se rompía?** Siguiendo el dato de atrás hacia delante. En el servidor la tabla del gasto por app tenía cero filas y la del servidor miles, así que la base y la conexión funcionaban. La API se salta las apps sin las dos cifras, y el portero nunca las ponía en el informe periódico.
3. **¿Qué pasa si Docker no contesta por una app?** Las lecturas se piden todas a la vez y cada una tiene su propio control de error. La que falla deja una línea en el registro con su nombre y las demás siguen. Sin eso, un contenedor que se borra justo a mitad dejaría sin informe a todos.

## V2 · Bloque 2 · Paso 5 — Pantalla por cajas
**Qué y por qué:** la tabla de apps pasa a ser una lista de cajas. Cada caja junta las apps que dicen ser del mismo grupo, enseña el peor estado de ellas y lo que gastan entre todas. En la página de cada app hay una ficha que dice para qué sirve. Así se entiende el servidor sin saber los nombres de los contenedores.
1. **¿Por qué agrupar en la pantalla y no en el servidor?** El servidor ya manda cada app con su ficha cada 15 segundos. Agrupar, sumar y ordenar es una función pequeña que recibe la lista y devuelve las cajas, sin red ni estado. Se prueba sola con datos inventados, y buscar solo consiste en filtrar la lista y volver a agrupar.
2. **¿Cómo se decide el estado de una caja?** Se enseña el peor de sus apps, pero una app parada o dormida no pesa más que una que funciona. Vigía tiene una pieza que solo corre un momento y luego se queda parada. Si eso contara como lo peor, su caja saldría gris siempre.
3. **¿Por qué distinguir «aún no hay datos» de «error»?** Antes las dos cosas enseñaban lo mismo: que no se puede leer la lista. Recién instalado el panel eso asusta sin motivo, porque solo falta el primer informe. La API ya lo decía con un código propio; ahora la pantalla lo lee y enseña un aviso tranquilo.

## V2 · Bloque 2 · Paso 6 — Ensayo
**Qué y por qué:** antes de publicar la versión se repasó el código y se probó en el servidor de verdad, construida en este ordenador y sin subir nada. Se puso, se volvió a la anterior y se regresó. El repaso encontró dos fallos que las pruebas no veían: al buscar, una caja decía «Todo bien» aunque escondiera una app con problemas, y una lectura atascada en Docker podía retener el informe de todas las apps.
1. **¿Por qué ensayar la vuelta atrás y no solo la actualización?** Porque la vuelta atrás es lo que se usa cuando algo va mal, y ese no es momento de descubrir que no funciona. La base ya tiene la tabla nueva y la versión anterior tiene que arrancar igual con ella. Se comprueba con la versión real y con los datos reales, contando filas antes y después.
2. **¿Por qué una petición necesita un tiempo límite aunque tenga control de errores?** El control de errores solo actúa si la petición termina mal. Si no termina nunca, no hay error que controlar y todo lo que espera por ella se queda parado. Con un límite de 5 segundos se convierte en un fallo normal de esa app y el resto sigue.
3. **¿Cómo se sabe que la cifra de memoria del panel es correcta?** Se compara app por app con lo que dice Docker en el mismo momento. Coincidieron con menos de 2 MB de diferencia. El procesador no se compara uno a uno, porque Docker lo mide sobre un núcleo y el panel sobre el servidor entero.

## V2 · Bloque 2 · Paso 7 — Cierre
**Qué y por qué:** el bloque se junta en un solo cambio sobre la rama principal, se publica como segunda versión de prueba y el servidor pasa a usar esa versión en lugar de la del ensayo. Los pasos intermedios se quedan en este ordenador. Así en GitHub cada bloque se lee de una vez, y lo que corre en el servidor es lo mismo que cualquiera puede descargar.
1. **¿Cómo se sabe que al juntar los pasos no se ha perdido nada?** Git guarda una huella del contenido completo de cada versión. Si la huella de la rama principal después de juntar es igual a la de la rama de trabajo, los archivos son los mismos uno por uno. Solo después de comprobarlo se borra la rama.
2. **¿Por qué publicar como versión de prueba y no como estable?** La estable es la que instala quien llega de fuera. Esta lleva un cambio en la base de datos y una pantalla nueva que todavía no llevan tiempo funcionando. Una etiqueta con sufijo «beta» sale marcada como prueba y la estable sigue siendo la anterior.
3. **¿Por qué no dejar el servidor con la versión del ensayo si era el mismo código?** Porque esa se construyó en un ordenador personal y nadie más puede reconstruir ni comprobar de dónde salió. La publicada la construye GitHub desde el código que se ve, con sus sumas de comprobación.

## V2 · Bloque 3 · Paso 1 — Plan de «Errores de verdad»
**Qué y por qué:** antes de tocar código se miraron los 78 problemas abiertos del servidor (solo lectura) y se agruparon en 12 grupos. Casi todos son ruido: arranques, pruebas, una app retirada y consultas hechas a mano. El plan decide cómo evitar que nazca ese ruido sin esconder fallos de verdad: una ventana de arranque, apps de prueba que no cuentan, reglas de ruido que Arin aprueba con su código y una lista fija de lo que nunca se calla.
1. **¿Cómo se sabe que el servidor acaba de arrancar sin preguntarle a nadie?** El sistema lleva la cuenta del tiempo que lleva encendido, y desde dentro de un contenedor se ve la misma cifra que fuera (se comprobó: 450.252 segundos en los dos sitios). Restando ese tiempo a la hora actual sale la hora del encendido. La hora en que arrancó la propia API marca cuándo se instaló o actualizó Vigía, porque actualizar siempre la vuelve a crear.
2. **¿Cómo se evita que callar el ruido acabe escondiendo un fallo real?** Con dos candados. El primero es una lista fija de lo que nunca se calla (falta de memoria, disco, servicios caídos, entradas, copias y temperatura), que se mira antes que cualquier regla. El segundo es que un error callado nunca vuelve más ruidoso un problema, pero uno solo que no esté callado lo vuelve real. Las pruebas intentan callarlo todo a propósito y comprueban que esos casos siguen contando.
3. **¿Por qué las reglas de ruido no usan expresiones regulares?** Porque una expresión mal escrita puede tardar minutos en comprobar un texto largo y dejar el servidor parado. Las reglas usan texto literal donde el asterisco vale por cualquier trozo, y eso se comprueba recorriendo el texto una vez. Además cada regla nombra una sola app o pieza, así que no puede tapar todo el servidor de golpe.

## V2 · Bloque 3 · Paso 2 — Los cinco fallos que parecían reales
**Qué y por qué:** antes de callar ruido había que saber cuáles de los problemas abiertos eran fallos de verdad. El certificado no se leía porque el vigilante buscaba la web por un nombre que no existe en su red y, además, el cortafuegos no le dejaba llegar. El latido fallaba porque a ratos no se contestaban las búsquedas de nombres. La falta de memoria del día 16 era un aviso antiguo repetido. La espera de red es el cable sin conectar. Los accesos fallidos eran todos propios. Cambian dos cosas en el código: el certificado se lee por el dominio del panel y el aviso del latido dice la causa de red.
1. **¿Por qué una prueba en verde no detectó que el certificado no se podía leer?** Porque las pruebas le daban al trabajo un lector de certificado de mentira, que no miraba a qué dirección iba. El nombre equivocado estaba en el arranque del programa, que ninguna prueba ejecuta. Ahora la dirección se decide dentro del trabajo y la prueba comprueba cuál recibe el lector.
2. **¿Cómo se sabe que una falta de memoria es nueva y no un aviso repetido?** El núcleo lleva un contador de procesos cerrados por memoria y deja un informe por cada uno. El contador marcaba cinco y había cinco informes, todos del día 13 en la app de prueba. El día 16 no hay informe: el sistema releyó el contador después de recargar su configuración durante una actualización.
3. **¿Por qué no se guarda el mensaje de error completo en el aviso del latido?** Porque el mensaje puede llevar la dirección secreta del vigilante externo, y con ella cualquiera podría fingir que todo va bien. Se guarda solo el tipo de error y el código de red (por ejemplo, nombre no encontrado), que bastan para saber dónde mirar.

## V2 · Bloque 3 · Paso 3 — Arranque y apps de prueba
**Qué y por qué:** cada error se clasifica al llegar. Si viene de una app marcada como de prueba, o pasó al encender el servidor o arrancar Vigía, se guarda igual pero no suma en el número, no cambia la luz y no avisa. No se borra nada: queda a la vista en su propio grupo. Así el número de problemas vuelve a significar «hay algo que mirar».
1. **¿Por qué se mira la hora del error y no la hora en que llega?** El vigilante guarda los errores mientras la API está caída y los manda después. Si se mirase la llegada, un error del arranque entraría veinte minutos tarde y contaría como real, y un fallo de verdad que llegara justo al arrancar quedaría callado.
2. **¿Qué pasa si la base falla al preguntar qué apps son de prueba?** Todas se tratan como reales y queda escrito el fallo. Ante la duda es mejor un aviso de más que callar un fallo de verdad.
3. **¿Por qué la misma huella de error puede pasar de callada a real?** Porque la marca es del problema y depende de todo lo que le ha llegado. Un error callado nunca lo hace más ruidoso, pero el primero que no lo es le quita las marcas y avisa como si fuera nuevo. Desde entonces sigue siendo real.

## V2 · Bloque 3 · Paso 4 — Reglas de ruido: motor y candados
**Qué y por qué:** ahora se puede callar un error conocido con una regla: dice de qué contenedor o servicio viene y qué texto tiene, con un asterisco donde el texto cambia. Las propone Claude y las aprueba Arin con un código; hasta entonces no callan nada. Lo callado se sigue guardando y contando, solo deja de sumar y de avisar. Y hay una lista fija de cosas que ninguna regla puede callar, con pruebas que fallan a propósito si alguien la acorta.
1. **¿Por qué una regla que casa con todo no puede esconder un fallo grave?** Porque antes de mirar las reglas se mira la lista fija de lo que nunca se calla (memoria, disco, servicios caídos, entradas, copias y temperatura). Además, las alertas de app caída, web caída, disco, memoria y temperatura salen de otras vías que las reglas ni ven. Una prueba pone una regla con solo un asterisco y comprueba que todo eso sigue sonando.
2. **¿Por qué aprobar pide un código y rechazar o quitar no?** Aprobar hace a Vigía más callada, y eso es lo peligroso: lo hace una persona con un código reciente. Rechazar o quitar solo hacen a Vigía más ruidosa, así que no hay riesgo en dejarlo sin código.
3. **¿Por qué el patrón no es una expresión regular?** Una expresión mal escrita puede tardar minutos con un texto largo y dejar el servidor parado. Aquí el asterisco vale por cualquier trozo y se comprueba de una pasada; hay una prueba con un patrón malicioso contra 4096 letras que acaba en menos de 100 milisegundos.

## V2 · Bloque 3 · Paso 5 — Pantallas del ruido
**Qué y por qué:** lo callado tiene que poder verse y deshacerse, si no el ruido solo se esconde. Problemas ahora enseña cuatro grupos (reales, de prueba, del arranque y callados), y cada uno dice por qué está ahí. Ajustes deja aprobar varias reglas con un solo código, rechazarlas o quitarlas, y ver cuánto ha callado cada una. La demo cuenta lo mismo en la luz y en la lista.
1. **¿Por qué el grupo «Reales» no pone `scope=real` en la dirección?** Porque es lo que el servidor ya responde si no se dice nada. Así la dirección de siempre sigue valiendo y solo cambia cuando se elige otro grupo; además las pruebas viejas no se rompen.
2. **¿Por qué un código malo de una regla no cierra la sesión?** El cliente cierra la sesión ante cualquier 401 salvo los de códigos de acciones o conexiones. Una regla con el código mal escrito devolvía el mismo 401, así que habría echado al usuario del panel por equivocarse de cifra. Se añadió el prefijo de las reglas a esa excepción y una prueba lo fija.
3. **¿Cómo se comprueba que el número de Inicio, la luz y la lista dicen lo mismo?** Con una prueba de navegador sobre la demo real: la luz dice «3 problemas sin resolver» y la lista, con «Reales» y «Abierto», tiene 3 filas. Para eso la demo dejó de tener una luz fija en verde y ahora la calcula con los mismos problemas que enseña la lista.

## V2 · Bloque 3 · Paso 6 — Avisos de entrada
**Qué y por qué:** Vigía ahora avisa cuando entra un aparato que no conoce, por el panel o por SSH, y los intentos fallidos suenan como mucho una vez al día. El panel reconoce cada navegador con una galleta propia (solo se guarda su huella); SSH reconoce una dirección ya vista en la línea de tiempo. El resumen de cada mañana cuenta cuántas entradas hubo y deja fuera lo de prueba, lo del arranque y lo callado.
1. **¿Por qué se guarda la huella de la galleta y no la galleta?** Si alguien leyera la base de datos, con la galleta podría hacerse pasar por un aparato conocido y entrar sin avisar. Con la huella (un resumen que no se puede deshacer) la base no sirve para eso. Es la misma idea que con las sesiones.
2. **¿Cómo se evita avisar de todas las entradas viejas por SSH al actualizar?** Las 608 entradas que ya estaban guardadas se saltan al llegar de nuevo, porque su clave ya existe. Solo se comprueba si una dirección es nueva para las entradas que de verdad entran por primera vez. Además, dos entradas del mismo usuario y dirección en un mismo envío suenan una sola vez.
3. **¿Por qué un problema de SSH fallido ya no manda «problema nuevo»?** Porque ya tiene su aviso propio (5 fallos en 10 minutos). Con los dos, un solo ataque sonaría dos veces. El problema se sigue guardando y contando; solo se quita el aviso repetido. Y el silencio de una vez al día evita que cada tanda de fallos suene otra vez.

## V2 · Bloque 3 · Paso 7 — Webs lentas y móviles viejos
**Qué y por qué:** una web que tarda mucho en contestar también es un problema, aunque no esté caída. Ahora Vigía avisa si una web tarda más de 3 segundos cinco veces seguidas (los números se pueden cambiar en Avisos). Y en Ajustes cada móvil tiene un botón «Quitar», con una pregunta que lo nombra, para dejar de mandar avisos a móviles viejos.
1. **¿Por qué hacen falta cinco comprobaciones seguidas y no una sola?** Una web puede tardar de más por un momento sin que pase nada. Si avisara a la primera, sonaría por cualquier tropiezo y acabaríamos ignorando el aviso. Con cinco seguidas es una lentitud de verdad. Y una sola comprobación rápida corta la cuenta.
2. **¿Por qué una web caída no cuenta como lenta?** Porque ya tiene su propio aviso, más grave. Solo cuentan las respuestas buenas; si una falla, la cuenta se corta y avisa como caída. Así no suenan dos avisos por lo mismo.
3. **¿Por qué quitar un móvil pide confirmación y dice su nombre?** Porque es fácil pulsar el botón del móvil equivocado, y quitarlo significa que deja de recibir avisos, quizá sin que nadie lo note. La pregunta dice el nombre y el día en que se añadió para reconocerlo. Si algo falla, el móvil sigue en la lista.

## V2 · Bloque 3 · Paso 8 — Los 78 problemas, decidir
**Qué y por qué:** antes de limpiar, se miró cada grupo de los 78 problemas abiertos y se decidió su destino con un motivo escrito: arreglado, resuelto, de prueba o regla de ruido. Se buscó la causa de verdad (por ejemplo, el cierre por memoria del 13 era una app de prueba, y los avisos de `networkctl` los provoca Docker al borrar redes) en vez de callar por callar. Las decisiones quedaron en dos archivos privados que se cargarán en el Paso 9, y se comprobó con un script que los 78 están cubiertos y que ninguna regla toca lo que nunca se calla.
1. **¿Por qué no se puso una regla de ruido para todo?** Una regla calla avisos futuros. Para lo que ya pasó y no volverá (job-ops, consultas a mano) basta con resolverlo; y lo que afecta a accesos, copias, memoria o disco nunca se calla. Las reglas son solo para ruido que seguirá saliendo y no significa nada.
2. **¿Por qué dos líneas de la base temporal de restaurar no tienen regla?** Porque en un patrón el asterisco vale por cualquier texto: una regla hecha de asteriscos taparía todo lo de esa app, incluso un fallo real. Y un patrón vacío no existe. Se resuelven y, si vuelven, se verá.
3. **¿Por qué se marcan «de prueba» los cierres por memoria del 13 y no «resueltos»?** Porque se demostró que los provocó la app de prueba a propósito, y esos números de proceso y contenedor no se repiten. En cambio, el aviso genérico del 16 se resuelve, no se marca de prueba: así, si vuelve de verdad, se reabre y se ve.

## V2 · Bloque 3 · Paso 9 — Ensayo y limpieza
**Qué y por qué:** antes de dar el bloque por bueno se hizo un ensayo en el servidor real: una revisión de código, la suite completa, una versión de prueba instalada, la vuelta atrás a la versión anterior y otra vez adelante, la carga de las 6 reglas y los 70 cierres, y un reinicio. La revisión encontró un fallo real: el aviso de bloqueo por códigos malos compartía el silencio de un día con los intentos fallidos de entrada. Se arregló con prueba.
1. **¿Por qué se prueba la vuelta atrás con datos reales?** Porque las tablas y columnas nuevas solo se añaden, nunca se borran. Al volver a la versión vieja, esa versión tiene que arrancar con una base que tiene cosas que no conoce. Se comprobó: arrancó sana, las columnas siguen y los recuentos no bajan.
2. **¿Por qué los cierres solo se cargan después de aprobar las reglas?** Una regla aprobada ya calla los problemas que casan con ella (8 aquí). El resto se cierra a mano con motivo. Si se cerrara antes, el orden cambiaría qué problema queda callado y cuál resuelto. Al final la cuenta de problemas reales abiertos dio 0 y 70 + 8 = 78.
3. **¿Qué demostró el reinicio?** Que los errores que salen al encender el servidor (Caddy esperando la dirección privada, la base cerrándose) quedan como «del arranque» y no cuentan: 7 problemas nuevos, todos del arranque, 0 reales. Un fallo de memoria o de disco en ese rato sí contaría, porque está en la lista de lo que nunca se calla.

## V2 · Bloque 3 · Paso 10 — Cierre
**Qué y por qué:** el bloque se junta en un solo commit en `main` y se comprueba que el contenido es idéntico al de la rama; solo entonces se sube, se publica como versión de prueba y se instala en el servidor. Así GitHub no se llena de commits de cada paso y, si algo falla, la rama sigue ahí hasta que todo está subido y comprobado.
1. **¿Por qué se compara el contenido de `main` con el de la rama antes de subir?** Juntar los commits en uno puede perder o cambiar algo sin avisar. Comparar el árbol de archivos de las dos (`main^{tree}` y la rama) demuestra que el resultado es exactamente lo que se probó en el ensayo, solo que en un commit.
2. **¿Por qué la rama no se borra hasta que la subida y el servidor están bien?** Es la única copia con los commits de cada paso. Si el servidor o la integración continua fallan, se puede volver a ella y arreglar. Borrarla antes quitaría la vía de vuelta.
3. **¿Por qué la versión se publica como «prerelease» y qué la deshace?** Quien instale Vigía sigue recibiendo la estable `v1.0.0`; solo Arin, a mano, usa la de prueba. Las tablas y columnas nuevas solo se añaden, así que volver a `v2.0.0-beta.2` con `vigia update` arranca sin perder datos (lo callado se vería abierto otra vez).

## V2 · Bloque 4 · Paso 1 — Plan de «Entrada»
**Qué y por qué:** entrar con la cara o la huella es más cómodo y también más seguro que una contraseña, pero solo si no se afloja nada alrededor. Antes de escribir el plan se probó la biblioteca aparte, con una llave simulada y con el navegador de pruebas, para saber qué rechaza de verdad. El plan fija cuánto dura cada sesión, qué pasa al quitar un aparato y qué cosas siguen pidiendo el código de 6 cifras.
1. **¿Por qué una página falsa no puede robar una llave de acceso?** La llave está ligada al dominio del panel: el navegador solo la ofrece ahí y firma también la dirección en la que está. El servidor guarda la parte pública, que no sirve para entrar. Con una contraseña y un código, en cambio, una copia de la página podría pedirlos y usarlos al momento.
2. **¿Por qué quitar un aparato cierra su sesión en vez de dejarla terminar?** Se quita un aparato sobre todo porque se ha perdido, y una sesión de 90 días seguiría abierta en manos de otro. Cada sesión guarda con qué llave nació y la base borra las dos juntas, así que no depende de que nadie se acuerde de cerrarla. Las conexiones en vivo también se cortan al momento.
3. **¿Por qué la sesión dura 90 días con la cara y 30 minutos sin uso con la contraseña?** La entrada con la cara demuestra dos cosas a la vez: que se tiene el aparato y que la persona es la dueña. Una contraseña puede escribirse en un ordenador ajeno, por eso dura poco. Y aun con la sesión larga, reiniciar una app, aprobar reglas o añadir otro aparato piden el código.

## V2 · Bloque 4 · Paso 2 — Login del faro
**Qué y por qué:** la pantalla de entrada pasa a ser la del boceto aprobado: un faro cuya luz cambia entre claro y oscuro, el formulario sobre el promontorio, seis cajas para el código y un botón amarillo que solo existe aquí. Se hizo sin tocar el resto del panel: sus colores llevan el prefijo `faro-`, y la comparación con el boceto se midió (324 parejas de elementos a 2 píxeles o menos) en vez de mirarla a ojo.
1. **¿Por qué las seis cajas del código son dibujo y hay un solo campo de verdad encima?** Así el móvil puede rellenar el código solo, se puede pegar y el lector de pantalla encuentra un único campo con su etiqueta. Si fueran seis campos, cada uno tendría que pasar el foco al siguiente y se romperían el pegado y el relleno automático.
2. **¿Por qué los colores claros no pueden ir «detrás» de la pantalla de entrada?** Si solo existen cuando la pantalla está montada, al cargar en modo claro los colores pasan de oscuro a claro y se ve un fundido de casi un segundo cada vez. Se vio con una prueba que salió en rojo (17 transiciones al cargar). Los colores van siempre definidos; solo el fondo y el fundido dependen de la pantalla.
3. **¿Por qué el botón «Entrar» no se desactiva mientras envía?** Un botón desactivado pierde el foco y el lector de pantalla se queda sin saber dónde está. Se marca como ocupado (`aria-busy`) y cambia su texto a «Entrando». El formulario ya ignora un segundo envío, así que no hace falta apagarlo.

## V2 · Bloque 4 · Paso 3 — Icono y número rojo
**Qué y por qué:** el icono de la app pasa a ser el faro y, con la app instalada, lleva encima el número de problemas reales abiertos, como el de los correos sin leer. Con la app abierta el número sale del semáforo en vivo, que ya llega por la conexión abierta: no se hace ninguna petición, así que no se alarga la sesión de contraseña. Con la app cerrada lo trae el propio aviso al móvil, contado una vez por tanda.
1. **¿Por qué el número no hace peticiones al servidor?** Porque en este panel una petición renueva la sesión. Si el número preguntara cada pocos segundos, una sesión de contraseña de 30 minutos no caducaría nunca. El semáforo en vivo ya llega solo y trae los mismos motivos que ve la persona, así que el número coincide con la luz y con la lista.
2. **¿Por qué un fallo al poner el número no puede tapar el aviso?** El número es un detalle; el aviso es lo que importa. En el trabajador del aviso, el número se pone en una promesa aparte con su propio `catch`, y se prueba que, sin soporte o con rechazo del móvil, el aviso sale igual. Sin campo `badge` el icono no se toca, para que un aviso viejo no borre el número.
3. **¿Por qué se cuenta una sola vez por tanda y no por aviso?** Todos los avisos de una tanda salen en el mismo instante, así que comparten el mismo número. Contar una vez ahorra consultas a la base y evita que dos avisos seguidos lleven números distintos. Con la cola vacía no se cuenta nada; se probó con un espía que ejecuta el conteo real.

## V2 · Bloque 4 · Paso 4 — Cara o huella: el servidor
**Qué y por qué:** el servidor aprende a aceptar una llave de acceso (la cara o la huella del móvil) además de la contraseña. Añadir una llave pide el código de 6 cifras; entrar con ella no. La sesión dura 90 días desde el último uso, y quitar la llave cierra al instante sus sesiones y sus conexiones en vivo. Todo se probó con una llave simulada, sin navegador, y se comprobó que cada prueba falla cuando se rompe la regla que vigila.
1. **¿Por qué se exige siempre que se compruebe a la persona, y no solo que el aparato tenga la llave?** Sin esa comprobación, quien robe el móvil desbloqueado o con el PIN visto entraría al panel, que puede reiniciar apps. Exigir cara, huella o PIN en el alta y en cada entrada hace que la llave valga como «tengo el aparato y soy yo». Se probó que una respuesta sin esa comprobación se rechaza y no abre sesión.
2. **¿Por qué el reto se guarda en memoria, vale 5 minutos y se tira al usarlo?** El reto es un número que el aparato firma. Si pudiera reutilizarse, quien copiara una respuesta entraría de nuevo. Con un solo uso (también si dos envíos llegan a la vez), caducidad y un dueño (la sesión que pidió el alta), una respuesta vieja no sirve. Si el servidor se reinicia solo hay que pedirlo otra vez.
3. **¿Por qué la sesión de llave renueva su galleta y la de contraseña no?** El iPhone borra las galletas sin fecha cuando se cierra la app, y entonces la comodidad se pierde. La de llave lleva 90 días de vida y se renueva en cada visita. La de contraseña sigue muriendo con el navegador y a los 30 minutos sin uso, porque una contraseña puede haberse escrito en un ordenador ajeno.

## V2 · Bloque 4 · Paso 5 — Cara o huella: las pantallas
**Qué y por qué:** el servidor ya sabía entrar con una llave; ahora la persona la ve. La entrada ofrece la cara primero solo cuando sirve de algo (hay aparatos dados de alta y el navegador puede), y en cualquier duda enseña la contraseña, para no dejar a nadie fuera. En Ajustes se añade un aparato en dos toques para que el iPhone vea siempre un toque justo antes de pedir la cara. Las pantallas hablan con el aparato por una sola puerta que se puede cambiar, así la demo y las pruebas no necesitan un móvil de verdad.
1. **¿Por qué si no se puede saber si hay llaves sale la contraseña y no un error?** La pregunta «¿hay llaves?» es solo una comodidad. Si el servidor tarda o falla, lo peor que puede pasar es que la persona vea el formulario de siempre, que funciona sin ella. Mostrar un error cerraría la única puerta que sí tiene.
2. **¿Por qué añadir un aparato se hace en dos toques (código y luego «Usar cara o huella») y no en uno?** El iPhone solo deja pedir la cara justo después de un toque de la persona. El código ya trae las opciones del servidor, pero tras esa espera el toque «se ha enfriado». El segundo botón da un toque fresco, y si la cara falla se repite con las mismas opciones, sin gastar otro código de 6 cifras.
3. **¿Por qué un fallo con nombre propio (aparato desconocido, ya existe, cancelado) en vez de un mensaje general?** Cada uno se arregla de forma distinta: si el aparato se quitó del panel conviene pasar a la contraseña y avisar que se puede añadir otra vez; si ya existe no hay nada que repetir; si se canceló basta probar de nuevo. El mensaje general obliga a adivinar. Además ninguno culpa a la persona y todos dicen qué hacer.

## V2 · Bloque 4 · Paso 6 — Cerrar todas las sesiones
**Qué y por qué:** si se pierde un aparato o se sospecha de una sesión, hace falta un botón que cierre todas las demás de golpe. Pide el código de 6 cifras, cierra todas menos la que se está usando y dice cuántas había abiertas. Las conexiones en vivo de las sesiones cerradas se cortan al momento, y las llaves de acceso no se tocan: si el aparato perdido tenía una, se quita aparte de la lista.
1. **¿Por qué «cerrar todas» pide el código y «quitar un aparato» no?** Quitar un aparato solo resta acceso, como quitar un móvil de los avisos. Cerrar todas las sesiones también resta acceso, pero es una acción que se pide desde una sesión que podría ser la robada; el código demuestra que quien la pide tiene la app de códigos. Además usa el mismo bloqueo por códigos malos que las otras acciones sensibles.
2. **¿Por qué se cuentan solo las sesiones vivas aunque se borren también las caducadas?** Las caducadas ya no daban acceso: contarlas haría pensar que se cerró algo que ya estaba cerrado. Se borran igual para limpiar la tabla. La prueba pone tres sesiones vivas y una caducada y exige que salga «2».
3. **¿Por qué el foco va a la lista después de cerrar?** El diálogo del código, al desaparecer, devuelve el foco al botón que lo abrió. Quien usa teclado o lector de pantalla necesita ir al siguiente paso lógico (quitar el aparato perdido). El foco se mueve en un efecto que corre cuando el diálogo ya se ha ido, así nadie se lo quita.

## V2 · Bloque 4 · Paso 7 — Ensayo
**Qué y por qué:** antes de publicar se probó todo de verdad: una revisión del código de la rama, la suite completa y una versión de prueba instalada en el servidor real, con ida y vuelta a la anterior, y después todo el recorrido en el iPhone de Arin. Así los fallos salen con la copia de seguridad hecha y con vuelta atrás, no con la versión ya publicada. La revisión halló cinco fallos pequeños y ciertos; se arreglaron y el de la espera larga lleva una prueba que falla sin el arreglo.
1. **¿Por qué se instala una versión de prueba en el servidor antes de publicarla?** Porque el servidor tiene lo que un ordenador de pruebas no tiene: los datos reales, las migraciones de verdad y el iPhone. La versión de prueba lleva un nombre (`v0.0.0-dev.<commit>`), no se sube a ningún sitio y se puede quitar con una orden. Se comprobó la ida y la vuelta: la base solo se añade, así que volver a la versión anterior no pierde nada.
2. **¿Por qué se miran los recuentos de la base antes y después?** Es la forma más simple de saber que ir y volver no borró nada. Si los problemas, los errores, las medidas o la auditoría salen iguales o mayores, la base sobrevivió. Si bajara un número, se pararía.
3. **¿Por qué se pide la prueba del iPhone de una en una y se comprueba cada una en la base?** Arin dice qué ve y la base dice qué pasó (una llave, una sesión de llave, un móvil con avisos). Si solo se fiara de lo que se ve, una pantalla bonita podría esconder que no se guardó nada. Una cosa cada vez también hace que, si algo falla, se sepa exactamente en qué punto.

## V2 · Bloque 4 · Paso 8 — Cierre
**Qué y por qué:** el Bloque 4 (entrada con el faro, cara o huella, icono con número rojo y «cerrar todas las sesiones») se junta en un solo commit en `main`, se sube con el sí de Arin, se publica como `v2.0.0-beta.4` y se instala en el servidor. Un solo commit deja la historia de `main` limpia (un bloque, un commit) y la rama de trabajo se borra al final, solo cuando se ha comprobado que el contenido es idéntico.
1. **¿Por qué se comprueba que el árbol de `main` y el de la rama son idénticos antes de borrar la rama?** Al juntar los commits en uno, la historia cambia pero el contenido debe ser exactamente el mismo. Comparar los árboles (`main^{tree}` contra `rama^{tree}`) prueba que no se perdió ni se coló nada. Si difieren, la rama es la única copia buena y no se borra.
2. **¿Por qué se espera el sí de Arin antes de subir y se deja la vuelta atrás escrita?** Subir a GitHub es público y difícil de deshacer. Pedir el sí deja la decisión en la persona. La vuelta atrás (`vigia update v2.0.0-beta.3`) está escrita antes de instalar, porque en un fallo no hay tiempo de pensarla; las llaves quedan guardadas y se entra con contraseña.
3. **¿Por qué se miran fugas de secretos, IP y dominio privado en el diff de todo el bloque y no solo en cada commit?** El repositorio es público. Los commits sueltos ya pasaron el candado, pero el diff completo contra `origin/main` es lo que de verdad se publica: es la última revisión de lo que verá el mundo.

## V2 · Bloque 5 · Paso 1 — Plan de «Más claro»
**Qué y por qué:** antes de dibujar ni programar se decidió qué es una «visita», cómo se organiza Info y dónde va el «?». Las dos piezas con más riesgo (el reloj de las visitas y el cambio suave de colores) se probaron aparte con ejemplos pequeños. Así quien ejecuta el plan no tiene que inventar nada.
1. **¿Por qué una sola orden SQL decide si empieza una visita nueva?** Si primero se lee y después se escribe, dos pestañas abiertas a la vez pueden leer lo mismo y pisarse: la segunda borraría el hueco y el resumen desaparecería. Con una sola orden, la base las pone en fila: la primera abre la visita y la segunda ve que ya está abierta.
2. **¿Por qué no se manda una señal cada minuto para saber si la persona sigue ahí?** Cada petición cuenta como uso y alargaría la sesión de contraseña, que debe cerrarse a los 30 minutos sin uso. Basta con apuntar lo que hace la persona: abrir, volver o cambiar de pantalla.
3. **¿Por qué parar una app a propósito no debe salir como caída?** El servidor solo ve que la app dejó de funcionar. Si el resumen lo cuenta como fallo, la persona deja de creerlo. Se mira la última acción sobre esa app: si fue «parar», no fue una caída.

## V2 · Bloque 5 · Paso 2 — Dibujo de Info
**Qué y por qué:** antes de programar se dibujó la página Info, el «?» de la barra, el idioma y el modo en el pie del menú y el resumen «Mientras no estabas». Es una página dividida: el índice a un lado y un solo tema al otro; en el móvil, el índice o el tema, nunca los dos. Dibujar primero deja a Arin corregir con un cambio barato y deja al programador un contrato claro (medidas, estados y textos).
1. **¿Por qué se nombra el patrón de página antes de dibujar?** Porque decide la estructura: si el trabajo de la persona es leer un tema entre muchos, es un panel dividido, y no una lista ni una página larga. Nombrarlo evita mezclar piezas (por ejemplo, un buscador, tarjetas y ajustes en una sola pantalla).
2. **¿Por qué se probó el dibujo en siete anchos, dos modos y dos idiomas?** Porque los fallos de diseño salen en los bordes: a 320 px una línea no cabía, y en inglés la insignia de la barra se salía. Si se encuentran en el dibujo, arreglarlos cuesta una línea; en el código ya hecho, cuestan pruebas y retoques.
3. **¿Por qué el texto «corte» y no «corte de red»?** La regla era que cada línea del resumen cupiera sin partirse a 320 px. Se midió: no cabía. Elegir la palabra corta, y escribirlo en el diseño, evita que el programador lo descubra más tarde y cambie el texto por su cuenta.


## V2 · Bloque 5 · Paso 3 — Idioma y modo en el menú, y «Mientras no estabas»
**Qué y por qué:** el idioma y el modo ya existían, pero una vez dentro del panel no se podían cambiar; ahora viven en el pie del menú y el cambio de modo es suave (0,9 s). Además, Inicio dice qué pasó mientras la persona no estaba: caídas, cortes de internet, problemas y copias. Una sola orden en la base decide si empieza una visita nueva (una hora o más sin usar el panel) y guarda el hueco; otra cuenta lo ocurrido dentro de ese hueco, sin contar apps de prueba ni lo que la propia persona paró.
1. **¿Por qué el cambio de modo es suave solo mientras dura, y no siempre?** Los 20 colores se registran con `@property` para poder animarlos, pero la transición solo existe mientras `<html>` lleva la clase `theme-fade`. Así la página no se anima al cargar ni al abrir, y con «reducir movimiento» el cambio es inmediato. La prueba compara la lista de colores de `tokens.css` con la registrada: si alguien añade un color y se olvida, falla.
2. **¿Por qué las gráficas se dibujan otra vez cuando acaba el cambio de modo?** La gráfica lee la paleta solo al crearse; sin esto se quedaría con los colores viejos. Se dibuja de nuevo cuando el modo ya es el definitivo (`paintCount`), no a mitad del fundido, para no leer un color a medias. Un solo lugar (`theme-store`) dice cuál es el modo, así el menú, la luz del faro y la barra de la demo nunca se contradicen.
3. **¿Por qué parar una app a propósito no cuenta como caída, y cómo se sabe?** El servidor solo ve que dejó de funcionar. Se mira la última acción sobre esa app hasta un minuto después de la caída: si fue «parar», o si hubo cualquier acción en los 2 minutos anteriores, la caída es de la persona y no se cuenta. Un fallo una hora después de un reinicio sí cuenta. La prueba `an app the user stopped is not an outage` lo fija.

## V2 · Bloque 5 · Paso 4 — Info: la página y las apps
**Qué y por qué:** se creó la página Info, con un índice y un tema cada vez. La lista de apps sale de lo que el servidor informa y la ficha de cada app (su etiqueta) da la descripción, así que una app nueva aparece sin tocar el código. Los textos son cortos y en los dos idiomas.
1. **¿Por qué Info lee las apps una sola vez en el marco y las pasa a cada tema?** Así el índice y el tema ven los mismos datos, no se piden dos veces y, si el servidor falla, los dos lo saben a la vez. Cada tema solo se ocupa de explicar.
2. **¿Por qué en el móvil el tema sustituye al índice y no se muestran juntos?** En 375 px no caben las dos cosas. La persona viene a leer un tema: se le enseña entero y con «Volver al índice». En el ordenador sí caben y se ven lado a lado.
3. **¿Por qué el nombre de una app se escribe con `encodeURIComponent` en la dirección?** Un nombre con «/» o espacios rompería la ruta. Codificado, la dirección sigue siendo una sola pieza y al leerla se recupera el nombre exacto; hay una prueba con `a/b c`.

## V2 · Bloque 5 · Paso 5 — Info: las pantallas y el «?»
**Qué y por qué:** Info ya explica cada pantalla del menú y un botón «?» en la barra lleva al tema de la pantalla donde estás. Los nombres de los botones en los textos no se escriben a mano: se toman de las mismas claves que los botones, así Info y la pantalla nunca dicen cosas distintas. Un solo «?» arriba sirve para toda pantalla nueva sin tocarla.
1. **¿Por qué los textos de Info piden el nombre del botón en vez de escribirlo?** Si alguien cambia «Reiniciar» por «Volver a arrancar» en la pantalla, un texto escrito a mano seguiría diciendo lo viejo. Con `{{restart}}` se lee la misma clave que el botón y una prueba exige que todo nombre usado exista en el tema.
2. **¿Por qué `screenIdOf` compara por tramos y no con «empieza por»?** Porque `/appsx` empieza por `/apps` y no es esa pantalla. Cortar la dirección en tramos y mirar el primero evita ayudas falsas en direcciones desconocidas.
3. **¿Por qué una prueba recorre el menú y exige un tema por cada entrada?** Así una pantalla nueva sin explicación hace fallar la prueba en vez de quedar sin ayuda sin que nadie lo note, y un tema sin pantalla también falla.

## V2 · Bloque 5 · Paso 6 — Ensayo
**Qué y por qué:** antes de publicar se revisó el código del bloque, se corrieron todas las pruebas y se instaló una versión de ensayo en el servidor real: sube, vuelve a la anterior y sube otra vez sin perder datos. Después Arin probó en su móvil sin ayuda; lo que no encontró (cómo reiniciar una app) se arregló en el texto de la pantalla.
1. **¿Por qué se ensaya en el servidor real si ya pasan todas las pruebas?** Las pruebas usan una base nueva y vacía; el servidor tiene datos de verdad, 15 migraciones por aplicar y límites de memoria. Subir, bajar y subir otra vez demuestra que la migración solo añade y que la vuelta atrás no pierde nada: los recuentos de las tablas son iguales o mayores.
2. **¿Por qué se pide a una persona que busque algo «sin decirle dónde»?** Quien hizo la pantalla ya sabe dónde está todo. Si Arin no encuentra «reiniciar», el fallo es del diseño, no de él: se apunta en qué punto se perdió y se arregla donde mirará la próxima vez.
3. **¿Por qué se atrasó a mano el reloj de la visita en vez de esperar una hora?** Porque lo que se comprueba es el texto del resumen, no el paso del tiempo (eso ya lo prueba una prueba automática con 59 y 60 minutos). Se pidió permiso, se cambió una sola fila y se comparó lo que Arin leyó con la línea de tiempo de ese hueco.

## V2 · Bloque 5 · Paso 7 — Cierre
**Qué y por qué:** los nueve commits de la rama se juntan en uno solo sobre `main`, se comprueba que el contenido es idéntico, se pide el sí de Arin, se sube, se publica `v2.0.0-beta.5` y se instala en el servidor. La rama solo se borra cuando todo eso está hecho.
1. **¿Por qué se comparan los árboles antes de borrar la rama?** Al juntar commits la historia cambia, pero el contenido debe ser el mismo. Si `main^{tree}` y `rama^{tree}` coinciden, no se perdió ni se coló nada; si no, la rama es la única copia buena.
2. **¿Por qué se pregunta a Arin antes de subir?** Subir a GitHub es público y difícil de deshacer. El sí deja la decisión en la persona, y la vuelta atrás (`vigia update v2.0.0-beta.4`) queda escrita antes de instalar.
3. **¿Por qué se buscan fugas en el diff de todo el bloque y no solo en cada commit?** El repositorio es público y lo que se publica es el diff completo contra `origin/main`: es la última revisión de lo que verá el mundo.
