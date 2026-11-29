# Reglas del proyecto HomeLab / Vigía

## LEY NO NEGOCIABLE: método de trabajo de Arin

1. **Los planes se dividen en bloques y pasos.** Cada bloque es una parte grande del proyecto. Cada paso cabe en UNA ventana de chat. Cada paso lleva su número: «Bloque 2 · Paso 3 de 7».
2. **Los planes se escriben con la skill `superpowers:writing-plans`.** Para ejecutarlos, Claude elige la skill que convenga en cada paso y la nombra en el prompt.
3. **Una ventana = un paso.** Nunca se avanza al paso siguiente en la misma ventana.
4. **Cómo empieza cada ventana:** Arin abre un chat nuevo en esta carpeta y escribe `/estado`. Claude lee «CONTINUAR AQUÍ» de `BITACORA.md`, dice dónde estamos y entrega el prompt del paso. Arin lo pega y entonces Claude lo ejecuta.
5. **Cómo termina cada paso:**
   - Se verifica que funciona (pruebas o comprobaciones) y se dice cómo se ha verificado.
   - Se añade a `BITACORA.md` una entrada con fecha que diga qué se hizo, cómo se verificó y qué se decidió.
   - Se añade a `docs/aprendizaje/APRENDIZAJE.md` qué se hizo y por qué, más 3 preguntas de entrevista con su respuesta.
   - Se reescribe «CONTINUAR AQUÍ» con el número de bloque y paso, el prompt listo para pegar y lo que tiene que hacer Arin.
   - Se entrega el mismo prompt en el chat.
   - Se cierra diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
6. **El cierre de cada paso es corto, directo y no técnico**, para ahorrar tokens. Solo dice qué se hizo en palabras simples (2 o 3 líneas), luego da el prompt y luego la frase de cierre. No se explica el cómo ni el porqué técnico: eso ya va en `APRENDIZAJE.md`.
7. **Siempre en español, corto y sin jerga** cuando se habla con Arin. El código, los nombres, los commits y el README van en inglés.
8. **Los secretos nunca van en el chat ni en el repo.**
9. **Nada nuevo a mitad de camino.** Durante la ejecución no se añaden funciones al plan. Si surge una idea (de Arin o de Claude), se apunta en `docs/IDEAS.md` y se sigue con el paso tal como estaba. Se revisa al terminar la v1.

## LEY NO NEGOCIABLE: código fácil de leer y de depurar

El objetivo es que cualquier error se encuentre rápido. Los archivos pequeños son el medio, no el fin.

1. **Saber dónde mirar.** Por el nombre de la carpeta y del archivo se sabe dónde está cada cosa (ej.: el menú lateral está en `sidebar/`).
2. **Una cosa por archivo.** Cada archivo tiene una sola tarea y un nombre que la dice (`sidebar`, `login-form`, `session-service`).
3. **Carpetas por tema, no por tipo.** Todo lo de una función vive junto (componente, estilos, pruebas).
4. **Tamaño:** ideal 100–150 líneas; tope 200. Si se pasa, se parte por tareas con sentido, nunca por cortar.
5. **No dividir por dividir.** Si seguir un error obliga a saltar por muchos archivos, está mal organizado aunque cada uno sea corto.
6. **Errores con nombre.** Cada fallo dice qué pasó y en qué parte.
7. **Pruebas junto a lo que prueban**, mismo orden y mismo tope.
8. **Vale para todo:** front, back, pruebas, estilos y bocetos. El lint avisa si un archivo pasa de 200 líneas.
9. **No cuentan:** archivos generados, lockfiles, documentos (`.md`) y `design/preview.html` (muestrario ya aprobado).

## Agentes de ahorro (dentro de un paso, no cambian el método)

- `lector` (Haiku, solo lectura): el orquestador lo usa para buscar/leer en el proyecto y recibir un resumen corto con rutas y líneas.
- `programador` (Sonnet): solo recibe un paso del plan ya detallado y escribe código y pruebas. El orquestador (la ventana principal) planifica, decide, verifica y cierra el paso.
- Siguen valiendo: una ventana = un paso, `/estado`, bitácora, aprendizaje y cierre corto. Los agentes trabajan DENTRO del paso.
