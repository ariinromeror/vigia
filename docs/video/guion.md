# Guion del video de Vigía (2–3 min)

Idioma: español. Dónde subirlo: YouTube «no listado» (GitHub limita el tamaño de los videos). Enlazarlo desde los dos README.
Se graba con el móvil de Arin (la app instalada). Lo que hace Claude no sale en pantalla: se ve en el móvil. Ensayo completo hecho el 2026-12-15 (ver «Lo que pasó en el ensayo»).

## Lista de privacidad (antes de grabar)

- iPhone en modo Concentración con solo Vigía permitido (que no salgan avisos de otras apps ni mensajes).
- Grabar la app instalada desde el icono (sin barra de dirección de Safari).
- Nada de IP, correos ni nombres de equipos en pantalla: ni en la app ni en la terminal. Si hay terminal, ensayada y sin historial a la vista.
- Los avisos de ensayo y de prueba se borran del centro de notificaciones antes de empezar.
- Cada conexión de Claude al servidor genera un aviso «acceso al servidor» en el móvil. Para que no ensucie la grabación: Claude se conecta una sola vez, antes de empezar (escena 1), y Arin apaga la regla «acceso al servidor» en Ajustes, Avisos, durante la grabación y la vuelve a encender después.
- Comprobar al terminar el video, fotograma a fotograma en las escenas 4 a 6, que no se ve ninguna IP ni correo.

## Escenas

| # | Qué se ve | Qué hace Arin | Qué hace Claude | Dura |
|---|---|---|---|---|
| 1 | Inicio de la app con el semáforo en verde | Abre Vigía desde el icono y enseña el semáforo | Nada | 15 s |
| 2 | Móvil bloqueado a la vista | Deja el móvil sobre la mesa y espera | Ya lanzó en la escena 1 un contenedor de usar y tirar que, a los 30 s, escribe 10 errores con un texto que nunca se ha visto (ver «Comando del error»). Un texto nuevo es un problema nuevo: no lo frena la regla de 60 min | 20 s |
| 3 | Llega el aviso al iPhone bloqueado | Enseña el aviso y lo pulsa | Nada | 20 s |
| 4 | El problema nuevo y la explicación de la IA | Lee en voz alta el título y la explicación en lenguaje llano | Nada | 35 s |
| 5 | Acción «Reiniciar» sobre `sample-app` con el código de 6 cifras | Entra en Apps, sample-app, pulsa Reiniciar, escribe el código de su app de códigos y confirma | Comprueba que `sample-app` vuelve a estar sano (tarda unos segundos en estar «healthy») | 30 s |
| 6 | Línea de tiempo y auditoría | Abre la línea de tiempo y luego la auditoría: se ven el error, el aviso y el reinicio | Nada | 25 s |
| — | Cierre: semáforo en verde otra vez | Dice la frase de cierre | Nada | 10 s |

Total: unos 2 min 35 s.

## Texto de voz (guía, no hay que leerlo palabra por palabra)

1. «Esto es Vigía, el panel de mi servidor de casa. Verde: todo bien.»
2. «Voy a provocar un fallo de verdad en una aplicación del servidor.»
3. «A los pocos segundos me llega el aviso al móvil. Sin abrir nada.»
4. «Al abrirlo, el error no es un montón de letras: la IA me lo explica en lenguaje normal y me dice qué probar.»
5. «Reinicio una de mis aplicaciones desde aquí. Pide un código de 6 cifras de mi app de códigos: nadie reinicia nada sin él.»
6. «Todo queda apuntado: la línea de tiempo cuenta qué pasó y la auditoría, quién lo hizo.»

## Comando del error (lo lanza Claude, una sola conexión)

Un contenedor de alpine sin red y con 16 MB que espera 30 s y escribe 10 líneas `ERROR ...` con un texto inventado cada vez (que no se parezca a ninguno de los problemas que ya existen) y se borra solo a los 2 minutos. Es lo mismo que hace `infra/compose/provoke-error.sh`, que siempre escribe el mismo texto: una vez que ese problema existe, repetirlo no crea un problema nuevo (según el código, solo avisan los problemas nuevos o los reabiertos). `traffic-sim errors` tiene el mismo límite (no se probó en el ensayo).

## Lo que pasó en el ensayo (2026-12-15, servidor en `v1.0.0-rc.2`)

- El error nuevo apareció como problema 1,5 s después de la primera línea; el aviso salió al móvil 2 s más tarde, y la explicación de la IA estaba lista 3 s después del problema.
- El aviso de prueba y el de «problema nuevo» llegaron al iPhone. Llegaron también varios avisos de acceso al servidor (los de las conexiones de Claude).
- El reinicio de `job-ops` con el código quedó en la línea de tiempo (`restart job-ops`) y en la auditoría (`action.requested` y `action.done`, resultado `ok`).
- Ese día `sample-app` no se podía reiniciar desde el panel (la guarda bloqueaba todo nombre que empieza por `vigia-`). La v2 cambia esa protección (Bloque 1) y job-ops ya no está: por eso la escena 5 usa `sample-app`. Grabar con la v2 ya instalada.
- Lo que el ensayo no comprobó: el tiempo real de cada escena grabando, y que Arin vea toda la escena 4 en el móvil con calma.
