# BITÁCORA — HomeLab / Vigía

**Resumen del proyecto:** panel propio («Vigía») para vigilar el portátil-servidor de casa (i3 5.ª gen, 2 núcleos, 4 GB RAM, SSD 256 GB, Ubuntu Server). Traduce los errores a lenguaje humano con IA, avisa al móvil y permite acciones simples con segundo factor. Cero puertos abiertos a internet. Proyecto estrella del portafolio para trabajo backend/fullstack en España (teletrabajo).
PRD: `docs/superpowers/specs/2026-11-29-panel-homelab-design.md` (atajo en `PRD.md`).

---

## CONTINUAR AQUÍ

**Dónde estamos:** terminado el **Bloque 1 · Paso 2 de 12** (repo con gitleaks y `ssh homelab` sin contraseña por la red de casa). Siguiente: **Bloque 1 · Paso 3 de 12** — comprobador de conexión, Lynis «antes», nombre `homelab` y tapa cerrada.

**Qué debe hacer Arin:** estar delante del portátil-servidor (encendido, con pantalla y teclado). Tener la contraseña de `sudo` del Mint-Arin a mano, la frase de paso de la llave a mano (cargarla con `ssh-add ~/.ssh/homelab_ed25519` si el Mint se reinició) y cerrar la tapa 10 minutos al final del paso. Instalar antes en el Mint: `sudo apt install shellcheck bats` (si no se hizo).

**Prompt para pegar en la ventana nueva:**

```
Modelo: Sonnet, esfuerzo medio.
Proyecto HomeLab / Vigía. Bloque 1 · Paso 3 de 12: comprobador de conexión, Lynis «antes», nombre y tapa cerrada.
Lee CLAUDE.md y, del plan docs/superpowers/plans/2026-11-29-bloque-1-blindaje.md, las secciones «Cómo se ejecutan los comandos con sudo», «Reglas de todos los pasos», «Archivos del bloque» y «Paso 3 de 12». No leas los otros pasos.
Usa la skill superpowers:executing-plans y, para cerrar, superpowers:verification-before-completion.
Haz solo el Paso 3. Estoy delante del portátil-servidor. Las contraseñas y la frase de paso las escribo yo; tú nunca las pides ni las ves. Dime en cada orden quién la teclea: [Portátil], [Mint-Arin], [Manos] o tú. Yo no sé teclear mucho: dame cada orden en una sola línea lista para pegar.
Al terminar: comprueba bats en verde, checklist L en PASS tras reiniciar y conexión viva con la tapa cerrada; entrada en BITACORA.md y en docs/aprendizaje/APRENDIZAJE.md, commit, reescribe «CONTINUAR AQUÍ» con el prompt del Paso 4 y cierre corto estilo WhatsApp.
```

---

## Historial

### 2026-11-29 — Bloque 1 · Paso 1: plan detallado del blindaje
- **Hecho:** plan del Bloque 1 en `docs/superpowers/plans/2026-11-29-bloque-1-blindaje.md` (skill writing-plans), 12 pasos: plan · repo + llave · comprobador + Lynis antes + tapa · cuentas + GitHub · Tailscale · Tailnet Lock · SSH endurecido · sistema · Docker · firewall · BIOS + router + emergencia · comprobación final. Cada paso dice quién teclea cada orden y cómo se comprueba.
- **Decidido por Arin:** los comandos con `sudo` van en scripts del repo; Claude los copia al servidor y Arin los lanza en una terminal del Mint con `ssh -t homelab "sudo bash …"`, escribiendo él la contraseña; Claude comprueba después leyendo el log, sin sudo. Vale también para los bloques siguientes.
- **Decidido por Claude (dentro del plan):** cada punto tiene su comprobación en `checklist.sh` que se escribe antes del script (primero falla, luego pasa); vuelta atrás automática de 10 minutos al tocar SSH y firewall; SSH escucha solo en la IP de Tailscale con arranque seguro tras reinicio; Docker publica por defecto solo en 127.0.0.1 y sus contenedores tampoco llegan a la red de casa; valores de casa (IPs, usuario) en `local.env` del servidor, fuera del repo; correo `noreply` de GitHub en los commits.
- **Pendiente para Arin en el Paso 4:** repo público ya (recomendado: la protección de rama solo es gratis en públicos) o privado hasta el Bloque 10.
- **Idea apuntada fuera del plan:** limitar la carga de la batería al 80 % (`docs/IDEAS.md`).
- **Verificación:** repaso del plan contra F0, §9.5 A–F y el «Terminado cuando» del mapa: cada punto tiene paso y comprobación. No se tocó el servidor.

### 2026-11-29 — Mapa completo de la v1
- **Hecho:** mapa de los 10 bloques en `docs/superpowers/plans/2026-11-29-vigia-v1-mapa.md` (skill writing-plans): qué consigue cada bloque, qué necesita y entrega, pasos aproximados (unos 87), qué hace Arin y cuándo está terminado. Sin v2 y sin detalle paso a paso.
- **Decidido por Arin:** orden plan → servidor (Bloque 1) → diseño (Bloque 2) → código. Mint Cinnamon como ordenador de trabajo; portátil con Ubuntu Server como servidor, por cable. Claude toca el servidor con `ssh homelab "comando"` y Arin aprueba cada uno; no se trabaja dentro del servidor. Bloque 1 incluye el nombre `homelab`, llave con frase de paso, script de comprobación y funcionar con la tapa cerrada (aviso de calor y batería). Gustos de interfaz para `DESIGN.md`: menú hamburguesa, interruptores, pasos guiados y control segmentado; bocetos vistos en el navegador antes de programar.
- **Decidido por Claude (dentro del mapa):** primer despliegue en el servidor al final del Bloque 2; contenedor de prueba pequeño desde el Bloque 3; máquina virtual en el Mint para probar la instalación (Bloque 9); el repo y gitleaks nacen en el Bloque 1.
- **Pendiente para el Bloque 1 · Paso 1:** cómo se ejecutan los comandos con `sudo` sin que Claude vea la contraseña (recomendación en el mapa).
- **Idea apuntada fuera del plan:** ver en el panel si la tapa está abierta o cerrada (`docs/IDEAS.md`).
- **Verificación:** repaso del mapa contra cada requisito del PRD (F0–F14, §9.5, §10, §14); se añadieron tres puntos que faltaban (aviso de aparato nuevo en Tailscale, auto-vigilancia del panel, arranque solo tras reinicio). Comprobado que el archivo tiene los 10 bloques.

### 2026-11-29 — Revisión 4 del PRD: pantallas, idiomas y utilidades
- Decidido por Arin: diseñar todas las pantallas de una vez al empezar el Bloque 2; panel en español e inglés; diez utilidades de solo mirar y avisar (F13); regla de «ideas para después» (`docs/IDEAS.md`, regla 9 de `CLAUDE.md`).
- La v1 pasa a unas 12 semanas.

### 2026-11-29 — Revisión 3 del PRD: seguridad reforzada
- Añadida §9.5: cuentas con passkey sin SMS (Google como raíz), Tailnet Lock y reglas de Tailscale, SSH endurecido, Docker sin puertos en 0.0.0.0, Lynis, BIOS, router (UPnP off), hoja de emergencia, cabeceras del panel, cadena de suministro, copias con prueba de restauración.
- Riesgo aceptado: disco sin cifrar. Fuera de v1: passkey para el panel. En v2: firma de imágenes.
- Añadido también: router Digi (sin reenvíos ni DMZ, WPS off, gestión remota off, red de invitados), servidor que no confía en la red de casa y que no puede hablar con los demás aparatos de casa.
- Confirmado por Arin: el portátil va por cable LAN al router; se apagan wifi y Bluetooth del servidor.
- El Bloque 1 crece (unos 2 pasos más). El prompt de «CONTINUAR AQUÍ» sigue valiendo.

### 2026-11-29 — Revisión 2 del PRD aprobada
- Método de trabajo de Arin escrito como ley en `CLAUDE.md` (bloques y pasos numerados, /estado, cierre corto y no técnico).
- Decidido por Arin: Vigía debe poder instalarlo otra persona en su servidor (instalador + asistente de primera vez).
- Propuesto por Claude: la clave de Groq se pega desde Ajustes → Conexiones, con botón «Probar», en vez de un archivo escondido.
- Decidido por Arin: primero Vigía (v1) y después «tu propio Render» (v2); sus apps se suben a mano en el Bloque 8.
- Decidido por Arin: mapa completo ahora y plan detallado de cada bloque en su Paso 1.
- PRD actualizado: F11 (instalación), F12 (Conexiones), 10 bloques, dominio configurable, nuevas amenazas.

### 2026-11-29 — PRD aprobado
- **Hecho:** conversación de diseño (brainstorming) y PRD completo en `docs/superpowers/specs/2026-11-29-panel-homelab-design.md`. Un revisor independiente lo leyó como si fuera a construirlo; sus dudas se resolvieron con Arin.
- **Decisiones de Arin:** todo el esfuerzo en un panel propio; mirar + acciones simples; IA dentro del panel; apps de prueba privadas con simulador de visitas; mercado España/teletrabajo; v1 (blindaje + Vigía) y después v2 (despliegue tipo Render); semáforo y dos niveles de explicación; alertas por PWA (iPhone); IA Groq; dominio mimbri.com para todo (panel.mimbri.com privado, vigia.mimbri.com demo, alertas@mimbri.com).
- **Decisiones de Claude (aprobadas con el PRD):** TypeScript en todo; «portero» (gatekeeper) separado del panel; PostgreSQL + pg-boss (sin Redis); Tailscale + Caddy; PWA con notificaciones push + vigilante externo; IA con adaptador: Groq gratis como principal, Claude de respaldo; código en inglés; repo público; retención 30 días / 1 año.
- **Descartado:** instalar ECC (github.com/affaan-m/ecc). Se solapa con superpowers, gasta contexto y no aporta nada para este proyecto.
- **Verificación:** revisión independiente del PRD hecha; sin código todavía.
- **Pendiente:** aún no hay repositorio git; se crea en el plan.

### 2026-11-29 — Agentes `lector` (Haiku) y `programador` (Sonnet)
- Decidido por Arin: orquestador planifica, Haiku lee, Sonnet programa, para ahorrar tokens.
- Hecho: `.claude/agents/lector.md` y `.claude/agents/programador.md`; sección «Agentes de ahorro» en `CLAUDE.md`. El prompt de «CONTINUAR AQUÍ» (mapa de la v1) no cambia.
- Verificación: archivos creados; se cargan al abrir un chat nuevo en esta carpeta.
- Descartado: ub-mode (choca con el método, gasta tokens, manda borrar y hacer push).

### 2026-11-29 — Bloque 1 · Paso 2: repo con gitleaks y llave SSH
- **Hecho:** repo con `.gitignore`, candado `.githooks/pre-commit` (gitleaks) y `README.md`; llave `ed25519` con frase de paso; `ssh homelab` entra sin contraseña; carpeta `~/blindaje/logs/` en el servidor; `infra/blindaje/ssh-config.example`; `docs/seguridad/blindaje.md`.
- **Cómo se verificó:** commit con token falso `ghp_…` rechazado por gitleaks; `ssh -o BatchMode=yes homelab "whoami && hostname"` devuelve usuario y `homelab` sin pedir nada; `git log` con el primer commit.
- **Decidido:** gitleaks ya estaba (8.30.1), no se instaló por apt (traía 8.16). Se usó un programa de una orden para crear/copiar la llave porque a Arin le costaba teclear; no está en el repo (lleva IP y usuario). Pendiente en el Mint: `sudo apt install shellcheck bats` antes de escribir scripts del Paso 3. Se vio que el servidor sale por wifi (`wlo1`), no por el cable: se revisa en el Paso 10 (firewall) y en el Paso 3 si el cable no se usa.
