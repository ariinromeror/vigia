# Mi guía básica (Vigía / HomeLab)

Cada vez que abro un chat nuevo: escribo `/estado`, pego el prompt que me da, y Claude lo hace. Una ventana = un paso.

## Los 5 pasos grandes, en orden

**1. Escribir el plan** (solo documentos, no se toca nada)
- Skill: `writing-plans`
- Servidor: apagado

**2. Preparar el servidor** (dejarlo seguro y que funcione con la tapa cerrada)
- Skill: `executing-plans`
- Servidor: encendido, con pantalla, teclado y cable. Yo estoy delante.

**3. Diseñar cómo se ve** (colores, menús, pantallas dibujadas en el navegador)
- Skill: `web-design-system` y `page-patterns`
- Servidor: no hace falta
- Yo: miro los dibujos y digo «me gusta» o «cámbialo». Sin mi OK no se pasa al siguiente.

**4. Escribir el código** (se hace en bloques pequeños, probando cada uno)
- Skill: `test-driven-development`
- Yo: pruebo y apruebo.

**5. Comprobar y terminar cada paso**
- Skill: `verification-before-completion`
- Claude me dice cómo lo comprobó.

## Nota sobre el orden
Decidido (2026-11-29): primero el servidor (Bloque 1), después el diseño de pantallas (Bloque 2) y después el código. El mapa completo está en `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md`.

## Reglas
- Nunca se pasa al siguiente paso en la misma ventana.
- Ideas nuevas: van a `docs/IDEAS.md`, no al plan.
- Las claves y contraseñas nunca van en el chat.
- Si me pierdo: `/estado`.
