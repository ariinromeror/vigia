# PRD / Diseño — Panel de vigilancia seguro para homelab (nombre de trabajo: «Vigía»)

Fecha: 2026-11-29 · Autor del pedido: Arin · Estado: **APROBADO por Arin (2026-11-29)** · Revisión 2 aprobada el 2026-11-29 (instalable por otras personas, clave de IA desde el panel, plan por bloques) · Revisión 3 aprobada el 2026-11-29 (medidas de seguridad reforzadas, §9.5) · Revisión 4 aprobada el 2026-11-29 (diseño de pantallas, dos idiomas, utilidades F13, ideas para después)

> «Vigía» es un nombre provisional (decisión mía); se puede cambiar.

---

## 1. Resumen

Un panel web hecho a mano, en TypeScript, que vigila un servidor casero: un **portátil** con i3 de 5.ª gen, 2 núcleos, 4 GB RAM y Ubuntu Server recién instalado. Muestra el estado del equipo y de las apps que corren en él, junta **todos los errores** en un solo sitio, los agrupa y los explica con IA, avisa al móvil cuando algo falla y permite **acciones simples** (reiniciar / parar / arrancar una app) protegidas con un segundo factor.

La seguridad es la prioridad número uno: el servidor no expone **ningún puerto a internet**; solo Arin entra, por una red privada (Tailscale). Para el portafolio existe una **demo pública separada** con datos simulados que no toca el servidor real.

## 2. Por qué existe (la intención)

- **Objetivo real:** conseguir trabajo de **backend o fullstack**, en **España, preferiblemente en teletrabajo** (Arin vive en Talavera de la Reina). Este es el proyecto estrella del portafolio.
- **Lo que debe demostrar:** que Arin sabe diseñar y construir un sistema completo y seguro de punta a punta, con decisiones razonadas, pruebas, documentación y funcionamiento real durante semanas — «pensado como lo haría un senior», sin pretender que el proyecto convierta a nadie en senior.
- **Respuesta a la pregunta de entrevista «¿por qué no usaste Grafana?»:** el panel no compite con Grafana; demuestra construir un sistema seguro de extremo a extremo, con separación de privilegios, IA integrada de forma segura y presupuesto de recursos medido. Grafana no agrupa ni explica errores con IA.
- **Contexto de Arin:** trabaja con IA («vibecode»), no domina arquitectura. Por eso: (a) la seguridad no puede depender de que Arin sepa configurarla — debe venir de serie y estar automatizada; (b) cada fase termina con una explicación en palabras de Arin (ver §14) para que pueda defender el proyecto en una entrevista.

## 3. Usuarios y audiencias

| Quién | Qué hace | Qué necesita |
|---|---|---|
| **Arin (operador, único usuario real)** | Vigila el servidor desde móvil o portátil, recibe alertas, reinicia apps | Entrar fácil pero seguro; ver de un vistazo si todo va bien |
| **Reclutador** | Mira el portafolio 2–5 minutos | Demo pública que funcione, README claro, video corto |
| **Entrevistador técnico** | Lee el código y pregunta | Decisiones documentadas (ADR), modelo de amenazas, pruebas, medición de memoria |

Solo hay **un usuario operador**. No hay registro público ni multiusuario (ver no-objetivos).

## 4. Objetivos, no-objetivos y anti-objetivos

### Objetivos
1. Ver en tiempo real CPU, RAM, disco, temperatura, red y tiempo encendido del servidor.
2. Ver todas las apps (contenedores Docker) con su estado, consumo y reinicios.
3. Recoger **todos los errores**: de las apps (logs de contenedores) y del sistema (journald: servicios caídos, disco lleno, intentos de acceso SSH fallidos).
4. Agrupar errores repetidos en «problemas» (misma huella = mismo problema) con contador, primera y última vez.
5. Explicar cada problema con IA en lenguaje simple + causa probable + sugerencia.
6. Alertas al móvil (notificaciones push de la PWA del panel en el iPhone de Arin) cuando algo importante pasa, y un vigilante externo que avisa por email si el servidor muere.
7. Acciones simples: reiniciar, parar, arrancar una app — cada una con código TOTP del móvil y registrada en auditoría.
8. Servidor blindado y documentado antes de instalar nada.
9. Demo pública con datos simulados.
10. Todo el stack del panel usa **menos de 500 MB de RAM** en reposo (medido y publicado).
11. **Instalable por otra persona** en su propio servidor: un solo comando y un asistente de primera vez (ver F11). Lo pidió Arin.
13. **Más utilidad sin más riesgo:** comprobaciones de que las webs responden, porcentaje de tiempo funcionando, modo mantenimiento, línea de tiempo, tendencias, notas, estado de copias, caducidades y cortes de internet (F13).
14. **Panel en español e inglés** (F14).
12. **Configuración intuitiva desde el panel:** las claves de servicios externos (Groq, Claude) se pegan en una pantalla, sin editar archivos del servidor (ver F12).

### No-objetivos (no entra, a propósito)
- **En v1:** desplegar apps (llega en v2, §20, y nunca como botón libre ni consola).
- Consola/terminal web y editar archivos del servidor (nunca, en ninguna versión).
- Multiusuario, roles, registro de cuentas.
- Vigilar varios servidores en la v1 (el diseño lo permite después; ver §7.5).
- Administrador completo del servidor (instalar programas, consola, cambiar archivos). Vigía **ve todo y toca poco**: si alguien robara el acceso, no podría hacer gran cosa. Decisión confirmada por Arin.
- Sustituir herramientas profesionales (Grafana, Prometheus, Sentry).
- Modelo de IA local (no cabe bien en 4 GB).
- App móvil nativa (la web es responsive; basta).

### Anti-objetivos (si pasa esto, fracasó aunque funcione)
- Que el panel o el servidor tengan **cualquier puerto abierto a internet**.
- Que la IA pueda **ejecutar** acciones o tenga acceso a herramientas.
- Que se envíen contraseñas, tokens o datos personales a la IA.
- Que el panel tenga acceso directo al socket de Docker (ver §7.2).
- Que el stack se coma la RAM y tumbe las apps que vigila.
- Que Arin no sepa explicar cómo funciona una parte.
- Secretos en el repositorio o en el chat.

## 5. Restricciones

- **Hardware:** portátil, 2 núcleos, 4 GB RAM, **SSD de 256 GB** (rápido y con espacio de sobra: el sistema + Docker + panel + apps ocupan ~30–40 GB; retención en §10). Sin GPU. Arin tiene acceso físico (pantalla y teclado propios del portátil); ahora está apagado en otra habitación.
- **Particularidades de portátil:** cerrar la tapa no debe suspenderlo (logind `HandleLidSwitch=ignore`); la batería hace de SAI ante cortes de luz; vigilar temperatura y salud de batería; conectado por **cable LAN** al router (confirmado por Arin); wifi y Bluetooth apagados (§9.5 E).
- **Red:** conexión doméstica; sin IP fija asumida; el router no se toca (no se abren puertos).
- **Dinero:** todo gratis. La IA principal es Groq (plan gratuito; Arin ya tiene API key). Si se activa una IA de pago (respaldo), tope de gasto mensual de 5 € (decisión mía, ajustable).
- **Tiempo:** 25 h/semana → unas 12 semanas para la v1.
- **Persona:** Arin aprende sobre la marcha; plan muy guiado, español, sin jerga innecesaria.
- **Forma de trabajo:** un paso por ventana de chat, con bitácora (`BITACORA.md`, sección «CONTINUAR AQUÍ»).

## 6. Enfoques considerados

### 6.1 Qué construir
| Opción | Qué es | Veredicto |
|---|---|---|
| A. Panel propio («mini Render») | Construirlo todo | **Elegida (con alcance: mirar + acciones simples)** |
| B. Usar Coolify/Portainer y centrarse en apps | Rápido, pero el homelab no demuestra código | Descartada: no muestra habilidad propia |
| C. Por fases (primero apps en línea, luego panel) | Mezcla | Descartada: Arin quiere todo el esfuerzo en el panel |

### 6.2 Qué puede hacer el panel
| Opción | Veredicto |
|---|---|
| Solo mirar | Más seguro, menos útil e impresionante |
| **Mirar + acciones simples con 2.º factor** | **Elegida por Arin** |
| Control total (desplegar, consola) | Descartada: es justo la puerta que se quiere cerrar |

### 6.3 Lenguaje
| Opción | A favor | En contra | Veredicto |
|---|---|---|---|
| **A. TypeScript en todo** (Node + React + PostgreSQL) | Un lenguaje de punta a punta; tipos compartidos entre API y web (estabilidad); tiempo real natural; muy pedido en ofertas fullstack | Algo más de RAM que Go | **Elegida (decisión mía; Arin delegó)** |
| B. Go + React | Mínima RAM (~30 MB backend) | Dos lenguajes; más difícil de defender para Arin | Descartada |
| C. Python (FastAPI) + React | Cómodo para IA | Dos lenguajes; más RAM; menos peso fullstack. La IA va por API, igual de fácil en TS | Descartada |

### 6.4 IA
| Opción | Veredicto |
|---|---|
| Modelo local | Descartada: no cabe en 4 GB con rendimiento usable |
| Atarse a un solo proveedor | Descartada: si cambia precio o calidad, hay que reescribir |
| **Adaptador común de IA («enchufe»): Groq como principal (gratis, rápido, modelos abiertos), Claude como respaldo opcional. Solo lectura, redacción de secretos, caché y tope de gasto** | **Elegida** (Groq: Arin; adaptador y respaldo: decisión mía) |

### 6.6 Canal de alertas
| Opción | Veredicto |
|---|---|
| Bot de Telegram | Descartada: poco que mostrar en portafolio y los mensajes quedan en servidores de Telegram |
| **PWA propia con Web Push** (Arin usa iPhone y ya tiene PWAs) | **Elegida**: todo hecho por Arin, payload cifrado de extremo a extremo según el estándar Web Push |
| + **Vigilante externo** (tipo Healthchecks.io, plan gratis) | **Elegida** (decisión mía): el servidor le manda «sigo vivo» cada minuto; si deja de hacerlo, email a Arin. Cubre el caso que la PWA no puede cubrir: servidor apagado o sin internet |

### 6.5 Cola de trabajos en segundo plano (decisión mía)
| Opción | Veredicto |
|---|---|
| BullMQ + Redis | Descartada: añade ~50–100 MB y otro servicio que proteger |
| **pg-boss sobre PostgreSQL** | **Elegida**: reutiliza la base de datos, menos piezas |

## 7. Arquitectura

### 7.1 Vista general

```
           (sin puertos abiertos a internet)
Arin (móvil/portátil) ──Tailscale──▶ [Caddy :443 solo en interfaz tailscale0]
                                           │
                                           ▼
                                  [API + Web (Fastify)] ◀──▶ [PostgreSQL]
                                     │        ▲                  ▲
                    peticiones firmadas│        │ eventos          │
                                     ▼        │                  │
                                  [Portero] ──┘            [Worker (pg-boss)]
                                     │                       │      │
                      socket Docker  │  /proc, journald     │      └──▶ Web Push (PWA en el iPhone)
                      (único dueño)  ▼  (solo lectura)      └──▶ IA vía adaptador: Groq (principal) / Claude (respaldo)
                              Docker + apps vigiladas
```

Demo pública (aparte, sin conexión al servidor): build estática de la web con datos simulados, alojada en Cloudflare Pages en **`vigia.mimbri.com`** (decisión mía).

### 7.2 Componentes

**Portero (`apps/portero`)** — la pieza clave de seguridad.
- Único componente con acceso al socket de Docker y a `/proc` / journald del host.
- Expone una **lista cerrada** de operaciones: `estadoHost`, `listarApps`, `metricasApp`, `leerLogs` (streaming), `reiniciarApp`, `pararApp`, `arrancarApp`. Nada más; cualquier otra petición se rechaza.
- Las acciones solo se permiten sobre apps con la etiqueta Docker `vigia.gestionable=true` (el portero, la base de datos y el propio panel **no** se pueden parar desde el panel).
- Solo acepta peticiones **firmadas** (HMAC-SHA256 con secreto compartido + marca de tiempo + nonce, ventana 30 s, anti-repetición) desde la red interna de Docker. No escucha en ninguna interfaz pública.
- Muy pequeño a propósito (objetivo < 60 MB RAM), con pruebas exhaustivas.
- Empuja métricas y líneas de log hacia la API (ingesta interna), con lotes y reintentos.

**API + Web (`apps/api`, `apps/web`)**
- Fastify (API REST + WebSocket para tiempo real). Sirve la web compilada (React + Vite).
- Login, sesiones, TOTP, auditoría, consulta de métricas/errores, orquesta acciones (pide al portero).
- **No** tiene acceso a Docker ni al host.

**Worker (`apps/worker`)**
- Tareas en segundo plano con pg-boss: agrupar errores, evaluar reglas de alerta, llamar a la IA, enviar notificaciones push, latido al vigilante externo, limpiar datos viejos, copias de seguridad.

**PostgreSQL** — datos: usuarios, sesiones, métricas (agregadas), errores, problemas, explicaciones IA, auditoría, configuración de alertas.

**Caddy** — proxy inverso con HTTPS (certificado de Tailscale / `tailscale cert`), escucha **solo** en la IP de Tailscale. Cabeceras de seguridad.

**Paquete compartido (`packages/shared`)** — tipos y esquemas Zod usados por API, web, portero y worker (un solo contrato).

### 7.3 Flujo de un error
1. App escribe un error en su log → el portero lo lee del stream de Docker.
2. Portero manda la línea a la API (ingesta interna firmada).
3. API guarda el evento crudo y encola «agrupar».
4. Worker calcula la **huella** (mensaje normalizado: quita números, IDs, fechas, rutas variables → hash) y lo suma a un «problema» existente o crea uno nuevo.
5. Si es problema nuevo o supera umbral → regla de alerta → notificación push.
6. Si es problema nuevo → encola «explicar»: redacción de secretos → IA (adaptador) → guarda explicación (una vez por huella; caché).
7. La web recibe el cambio por WebSocket.

### 7.4 Flujo de una acción (reiniciar app)
1. Arin pulsa «Reiniciar» → la web pide el código TOTP.
2. API verifica sesión + TOTP (re-autenticación) + límite de frecuencia.
3. API escribe en auditoría «solicitado» → pide al portero (petición firmada).
4. Portero comprueba lista blanca + etiqueta → ejecuta → responde.
5. API escribe en auditoría «resultado» → notificación push «Arin reinició X».

### 7.5 Cómo escala (sin sobre-diseñar)
- Un portero por servidor. Añadir un segundo equipo = instalar otro portero y registrarlo en el panel (cada uno con su secreto). En v1 hay uno solo, pero el modelo de datos ya lleva `servidor_id`.
- Las métricas se guardan agregadas (por minuto) para que el volumen no crezca sin control.
- No hay Kubernetes, microservicios extra ni colas externas: explicar por qué no es parte del valor (ADR).

### 7.6 Dominio: `mimbri.com` (de Arin, en Cloudflare; decisión de Arin: usarlo para todo)
| Nombre | Para qué | Visible desde internet |
|---|---|---|
| `server.mimbri.com` | Panel real (y origen de la PWA) | **No.** El registro DNS apunta a la IP de Tailscale del servidor (rango 100.x, no enrutable desde internet); solo abre dentro de la red privada |
| `vigia.mimbri.com` | Demo pública con datos simulados | Sí (Cloudflare Pages, sin conexión al servidor) |
| `alertas@mimbri.com` | Destino del vigilante externo | Reenvío gratis de Cloudflare Email Routing al Gmail de Arin |
| `*.mimbri.com` (v2) | Apps públicas opcionales vía Cloudflare Tunnel | Solo en v2, §20 |

- **HTTPS sin abrir puertos:** Caddy obtiene el certificado de Let's Encrypt por desafío DNS, con un token de API de Cloudflare **limitado a editar DNS de la zona mimbri.com** (nada más). El token es un secreto (§9.3).
- **Elegir el origen una vez:** la PWA y sus suscripciones push quedan atadas a `server.mimbri.com`; cambiarlo después obliga a reinstalar la PWA. No se cambia. (2026-11-30: `panel` ya lo usa otro proyecto de Arin, así que el origen pasa a ser `server.mimbri.com` antes del primer despliegue.)
- **No romper lo existente:** mimbri.com es la marca de negocio de Arin y puede tener ya web o correo. Antes de tocar DNS, el constructor **lista los registros actuales** (sobre todo MX: si ya hay correo en el dominio, Email Routing no puede activarse sin conflicto; en ese caso se usa un alias en el correo existente o un subdominio). Ningún registro existente se modifica sin que Arin lo apruebe.
- El README explica la relación: Vigía es un proyecto de Arin, que también tiene el negocio Mimbri.
- **El dominio no va escrito en el código.** mimbri.com es la configuración de la instalación de Arin. Otra persona que instale Vigía (F11) usa su propio dominio o, si no tiene, el nombre que Tailscale da al servidor (`<equipo>.<red>.ts.net`, con certificado de Tailscale). El asistente pregunta cuál.

## 8. Requisitos funcionales

### F0 — Blindaje del servidor (antes de todo)
- Usuario no-root con sudo; login root por SSH desactivado; solo llaves SSH (sin contraseñas).
- Tailscale instalado; SSH accesible **solo** por Tailscale.
- Firewall (UFW): denegar todo lo entrante salvo por `tailscale0`.
- Actualizaciones de seguridad automáticas (unattended-upgrades) con reinicio programado.
- fail2ban (defensa extra aunque no haya puertos públicos).
- Docker instalado de forma oficial; usuario de Arin **no** en el grupo docker (el grupo docker equivale a root).
- **Cuentas blindadas:** verificación en dos pasos activada en Cloudflare (controla el dominio), GitHub, Tailscale y Groq. Quien controla estas cuentas controla el proyecto.
- **Medidas reforzadas de §9.5** que tocan al Bloque 1: cuentas, Tailscale, SSH, sistema, portátil físico, router y hoja de emergencia.
- Script reproducible (`infra/blindaje/`) + checklist verificable (comandos que prueban cada punto).
- Documento `docs/seguridad/blindaje.md` con qué se hizo y por qué.

### F1 — Acceso y sesiones
- Un único usuario creado por comando de instalación (no hay registro web).
- Contraseña (argon2id) + TOTP obligatorio.
- Sesión en cookie `HttpOnly`, `Secure`, `SameSite=Strict`; caducidad por inactividad (30 min) y absoluta (12 h).
- Protección CSRF, límite de intentos de login (bloqueo progresivo), aviso push de login nuevo.
- Re-autenticación con TOTP para cada acción.

### F2a — Semáforo (lo primero que se ve)
- Al abrir el panel: un color y **una frase en lenguaje humano** que resume el estado de todo. 🟢 «Todo bien» · 🟡 «Una app va lenta, nada grave» · 🔴 «Tu app de pagos está caída desde hace 5 minutos».
- Reglas deterministas calculan el color (no la IA, para que sea fiable y gratis); la frase se arma con plantillas a partir de los problemas abiertos y las métricas. Los números van debajo, para quien quiera verlos.
- El mismo semáforo aparece en la demo pública y en el título de las notificaciones push.

### F2 — Estado del servidor
- CPU, RAM, swap, disco, temperatura, carga, red, tiempo encendido, **batería (nivel, enchufado o no, salud)**; refresco cada 5 s en vivo, histórico agregado por minuto.
- Gráficas de 1 h / 24 h / 7 días / 30 días / 1 año.
- **Salud del disco** (SMART: desgaste del SSD, sectores dañados, temperatura) con alerta antes de que falle.

### F3 — Apps (contenedores)
- Lista con estado, salud, CPU/RAM, reinicios, tiempo encendido, imagen.
- Detalle: logs en vivo (con filtro), métricas, problemas asociados.

### F4 — Errores y problemas
- Fuentes: logs de contenedores (stderr + niveles error/fatal detectados en JSON o texto) y journald (servicios fallidos, OOM killer, disco, SSH fallidos).
- Agrupación por huella; vista de problemas con contador, primera/última vez, apps afectadas, estado (abierto / resuelto / ignorado).
- Búsqueda y filtros (app, fuente, fecha, estado).
- Si un problema «resuelto» reaparece → se reabre y alerta.

### F5 — Alertas
- **Canal principal: notificaciones push de la PWA** (Web Push con claves VAPID). Requisitos iPhone: iOS 16.4+ y la PWA instalada en la pantalla de inicio. Tocar la notificación abre el detalle (requiere Tailscale activo en el móvil; la notificación en sí llega sin él, porque viaja por el servicio push de Apple).
- El contenido de la notificación no incluye secretos ni detalles sensibles: título con el semáforo + frase corta; el detalle se ve dentro del panel.
- Prueba de notificación desde Ajustes («Enviar notificación de prueba»).
- **Canal de emergencia: vigilante externo** (latido cada minuto; si falta 3 minutos → email a `alertas@mimbri.com`). Configurado en la Fase 4.
- Reglas por defecto: **corte de luz (el portátil pasa a batería) y batería baja**; app caída o reiniciando en bucle; problema nuevo; RAM > 90 % 5 min; disco > 85 %; temperatura alta; login en el panel; acción ejecutada; intentos SSH fallidos.
- Anti-ruido: agrupación y silencio mínimo por regla (no repetir la misma alerta en X minutos).
- Reglas editables desde el panel (umbrales y activar/desactivar).

### F6 — IA dentro del panel
- Explicación de cada problema: qué significa en lenguaje simple, causa probable, pasos sugeridos, nivel de confianza.
- **Dos niveles de explicación por problema:** botón «Explícamelo simple» (para cualquiera, sin jerga, con una analogía si ayuda) y «Versión técnica» (para un programador: causa probable, componente, pasos concretos). Ambas se generan en la misma llamada y se guardan en caché.
- Resumen diario opcional («hoy: 3 problemas nuevos, el más importante es…»).
- Reglas de seguridad de la IA: ver §9.4.

### F7 — Acciones simples
- Reiniciar, parar, arrancar apps etiquetadas como gestionables. Con TOTP, auditoría y aviso push.

### F8 — Auditoría
- Registro de solo-añadir (la API no tiene permiso de UPDATE/DELETE sobre esa tabla) de: logins, fallos de login, acciones, cambios de configuración.
- Vista en el panel.

### F9 — Demo pública
- Misma web compilada en «modo demo»: datos simulados realistas (incluye errores y explicaciones IA de ejemplo), acciones simuladas.
- Sin ninguna conexión al servidor real. Aviso visible «Demo con datos simulados».

### F11 — Instalación por otra persona (bloque propio)
- **Un comando** en un servidor Linux limpio (Ubuntu Server LTS y Debian estable soportados; otros, sin garantía) descarga e instala todo con Docker Compose.
- Antes de instalar, **comprueba** el servidor (memoria, disco, Docker, Tailscale) y revisa los puntos del blindaje (F0). Si falta algo, avisa en lenguaje claro con cómo arreglarlo. No cambia la seguridad del servidor de otra persona por su cuenta (decisión mía: blindar un equipo ajeno sin preguntar podría dejarle sin acceso); el script de blindaje queda disponible y documentado para quien quiera usarlo.
- Crea solo los secretos internos (firma del portero, llave maestra, claves de notificaciones) en un archivo con permisos 600. Nunca los muestra.
- **Asistente de primera vez** en el navegador, por este orden: elegir dominio o nombre de Tailscale → crear el usuario → escanear el QR del código TOTP → pegar la clave de IA y pulsar «Probar» (se puede saltar) → instalar la PWA y enviar una notificación de prueba → configurar el vigilante externo (opcional) → listo, semáforo en verde.
- El asistente solo se puede usar **una vez** y **solo desde la red privada**; después queda cerrado.
- Documentación de instalación en inglés (`docs/install.md`) con capturas, y un apartado «desinstalar».
- Actualizar: un comando que descarga la versión nueva, guarda copia y vuelve atrás si falla (§13).

### F12 — Ajustes → Conexiones (claves de servicios)
- Pantalla para pegar la clave de Groq (y la de Claude, opcional) con botón **«Probar»** que confirma si funciona.
- La clave se guarda **cifrada** en la base de datos con una llave maestra que solo existe en el archivo protegido del servidor (F11). Tras guardarla, nunca se vuelve a enviar al navegador: solo se ven sus **últimos 4 caracteres**. Se puede reemplazar o borrar.
- Cambiar una clave pide el código TOTP y queda en la auditoría.
- Lo usan la IA (F6) y, si la persona quiere, el vigilante externo.

### F13 — Utilidades (revisión 4, aprobadas por Arin)
Todas son de **solo mirar y avisar**: ninguna añade acciones sobre el servidor.
1. **Comprobación de que una web responde** (no solo que el contenedor está encendido): petición HTTP periódica a una ruta configurable por app (p. ej. `/health`), con tiempo de respuesta y código. Configurable desde el panel.
2. **Vigilar las apps de Arin en Render** con la misma comprobación, desde casa hacia sus URL públicas. Cuidado: las apps gratis de Render se duermen; la comprobación distingue **«dormida»** de **«caída»** y su frecuencia es configurable para no mantenerlas despiertas sin querer (el constructor revisa las condiciones de Render).
3. **Porcentaje de tiempo funcionando** por app (24 h / 7 días / 30 días), calculado con las comprobaciones.
4. **Modo mantenimiento:** silenciar los avisos de una app o de todo durante un tiempo elegido; se acaba solo; queda en la auditoría; el semáforo lo muestra («en mantenimiento hasta las 18:00»).
5. **Línea de tiempo de incidentes:** qué pasó y cuándo (caídas, problemas nuevos, acciones, cortes de internet, mantenimientos) en una sola vista por días.
6. **Tendencias** con reglas fijas, no con IA: comparar esta semana con la anterior por app (memoria, CPU, errores, tiempo de respuesta) y avisar si algo empeora poco a poco (p. ej. memoria +30 %, posible fuga).
7. **Notas por problema:** Arin escribe cómo lo arregló; si el problema vuelve, la nota aparece al lado de la explicación de la IA. Las notas son texto de Arin y **no se envían a la IA** (pueden contener datos sensibles).
8. **Estado de las copias de seguridad** en el panel: última copia, tamaño, si salió fuera del servidor y fecha de la última prueba de restauración. Aviso si falla o se retrasa.
9. **Avisos de caducidad:** certificado HTTPS, dominio (si se puede consultar) y actualizaciones del sistema pendientes o reinicio pendiente.
10. **Registro de cortes de internet de casa:** el servidor comprueba la salida a internet; los cortes quedan en la línea de tiempo con su duración, para distinguir «falló mi app» de «falló la conexión». Se avisa al volver la conexión.

### F14 — Pantallas, estilo e idiomas
- **Idiomas:** español e inglés con selector en el panel; el idioma por defecto lo detecta el navegador. Todos los textos en archivos de traducción, ninguno escrito dentro del código. Fechas y números con formato de cada idioma. Las explicaciones de la IA salen en el idioma elegido. La demo pública también es bilingüe.
- **Pantallas (lista cerrada de la v1):** entrar · asistente de primera vez · inicio (semáforo) · servidor · apps · detalle de app · problemas · detalle de problema · línea de tiempo · alertas y reglas · copias · auditoría · ajustes (cuenta, conexiones, notificaciones, idioma, mantenimiento).
- **Cómo se diseña (aprobado por Arin): todo de una vez, al empezar el Bloque 2**, antes de construir pantallas:
  1. Un paso para el **sistema de diseño** con la skill `website-design:web-design-system` → `DESIGN.md` (colores con su función, tipografía, espacios, bordes, sombras y componentes, en claro y oscuro). Los colores del semáforo tienen que distinguirse también para quien no distingue colores (icono + texto, no solo color).
  2. Un paso para **dibujar todas las pantallas** de la lista, con la skill de patrones de página y bocetos que Arin ve en el navegador y aprueba. Quedan fijas.
- **Al construir:** se siguen las skills de interfaz instaladas (`vectorlab-ux-skills`: espacios, tipografía, color, móvil, formularios, errores, estados vacíos, cargas, movimiento; `dataviz` para gráficas; `frontend-design`). Cada bloque que crea pantallas termina con `vectorlab-ux-skills:ux-audit`.

### F10 — Apps de prueba y simulador de visitas
- Las apps de prueba son **privadas** (solo por Tailscale, nunca públicas). Las versiones públicas siguen en Render.
- 2–3 apps propias de Arin (tiene en TypeScript, Python y React) desplegadas en el homelab. Que haya varios lenguajes es una ventaja: demuestra que el panel vigila cualquier app en Docker.
- Al empezar la fase se hace inventario (lenguaje, base de datos, RAM medida) y se eligen las que quepan en el presupuesto (§10); si ninguna cabe, se usa una app sencilla propia.
- **Simulador de visitas** (`tools/traffic-sim`): genera uso realista y provoca errores controlados (fallos de base de datos, rutas rotas, picos de memoria, caídas) con escenarios programables. Así hay incidentes que detectar y mostrar en el video sin abrir nada a internet.

## 9. Seguridad (el corazón del proyecto)

### 9.1 Principios
- Cero puertos públicos. Mínimo privilegio. Separación de privilegios (panel ≠ portero). Defensa en capas. Todo registrado. Secretos fuera del repo.

### 9.2 Modelo de amenazas (resumen; versión completa en `docs/seguridad/modelo-amenazas.md`)
| Amenaza | Defensa |
|---|---|
| Alguien en internet escanea la IP | No hay puertos abiertos; todo vía Tailscale |
| Roban la contraseña del panel | TOTP obligatorio; aviso push de login nuevo |
| Roban una sesión | Cookies seguras, caducidad, re-TOTP para acciones |
| Fallo en la API permite ejecutar algo | La API no tiene Docker; el portero solo acepta lista cerrada firmada |
| Un log contiene texto malicioso («ignora tus instrucciones…») — *inyección de prompt* | La IA no tiene herramientas ni puede actuar; su salida se muestra como texto plano escapado |
| Se filtran secretos a la IA | Redacción automática antes de enviar (patrones de tokens, claves, emails, IPs, cabeceras Authorization, cadenas de conexión) + pruebas |
| Dependencia npm comprometida | Lockfile, `pnpm audit` en CI, Dependabot, imágenes fijadas por versión |
| Contenedor comprometido escala a host | Contenedores no-root, sistema de archivos de solo lectura, `cap_drop: ALL`, `no-new-privileges`, límites de memoria/CPU |
| Roban la cuenta de Cloudflare o el token DNS | 2FA en la cuenta; token limitado a DNS de una zona; rotación documentada |
| Roban la cuenta de Google o de Tailscale | Passkey sin SMS; Tailnet Lock impide meter aparatos nuevos aunque tengan la cuenta |
| Roban el iPhone | Face ID + código largo; quitar el aparato de Tailscale y cerrar sesiones según la hoja de emergencia |
| Correo falso que imita a Google/GitHub (phishing) | Passkeys, que no funcionan en webs falsas |
| Alguien entra en el wifi de casa o en el router | El servidor no acepta nada que no venga por Tailscale; el tráfico va cifrado |
| Entran en el servidor y saltan a otros aparatos de casa | Firewall de salida: el servidor no puede hablar con la red local |
| Algo en casa abre un puerto en el router solo | UPnP desactivado; escaneo externo |
| Docker publica un puerto saltándose el firewall | Ningún contenedor publica en 0.0.0.0; comprobado en el checklist |
| Roban el portátil físicamente | BIOS con contraseña y sin arranque USB; disco sin cifrar (riesgo aceptado); rotar todas las claves según la hoja de emergencia |
| El DNS público revela la IP de Tailscale | Riesgo bajo aceptado: el rango 100.x no es accesible desde internet; anotado en el modelo de amenazas |
| Roban la sesión y cambian o leen la clave de IA | La clave nunca vuelve al navegador (solo últimos 4); cambiarla pide TOTP y queda auditado |
| Alguien en la red privada usa el asistente de primera vez antes que el dueño | El asistente se cierra tras usarse; solo responde por la red privada; la instalación muestra en la terminal un código de un solo uso que el asistente pide al empezar (decisión mía) |
| Pérdida de datos | Copia diaria cifrada de PostgreSQL, guardada también fuera del servidor (decisión del constructor dónde; ver §16) |
| Gasto de IA descontrolado | Tope mensual, caché por huella, límite de llamadas por hora |

### 9.3 Secretos
- **Secretos internos** (firma del portero, llave maestra, contraseña de la base de datos, claves VAPID): los genera el instalador en un archivo `.env` fuera del repo con permisos 600 (o Docker secrets). `.env.example` sin valores en el repo.
- **Claves de servicios externos** (Groq, Claude): se pegan en Ajustes → Conexiones (F12), se guardan cifradas con la llave maestra y nunca vuelven al navegador.
- El token DNS de Cloudflare (solo si se usa dominio propio) lo pide el asistente y se guarda igual que las claves externas.
- Escaneo de secretos en CI (gitleaks). Nunca en el chat.

### 9.4 IA segura
- Solo lee y sugiere; nunca ejecuta; sin herramientas/tool use.
- Redacción de secretos con pruebas unitarias.
- **Adaptador de IA:** una interfaz común (`explainProblem`, `summarizeDay`) con dos implementaciones: Groq (principal, modelo abierto configurable) y Claude (respaldo opcional, el modelo más económico vigente). Se elige por configuración; el resto del sistema no sabe cuál hay detrás.
- Límites del plan gratuito de Groq: cola con frecuencia máxima, reintentos con espera y, si se agota, el panel sigue funcionando sin explicación hasta que haya cupo (o pasa al respaldo si está activado).
- Los datos van a un tercero (Groq): por eso la redacción de secretos es obligatoria y probada. El constructor revisa la política de datos de Groq en la Fase 6 y la anota en el modelo de amenazas.
- Tope de gasto mensual + caché + cola con límite de frecuencia. Si se alcanza el tope, el panel sigue funcionando sin IA.

### 9.5 Medidas reforzadas (revisión 3, aprobada por Arin)

Principio: el servidor ya es difícil de atacar; lo débil son **las cuentas y los aparatos de Arin**. Por eso se protege primero lo que da acceso a todo lo demás. El objetivo no es «100 % seguro», que no existe, sino que entrar cueste más de lo que vale y que cualquier intento **se note**.

**A. Cuentas (Bloque 1; las hace Arin con guía paso a paso)**
- Google (Gmail) es la **raíz de confianza**: recupera las demás cuentas. Llave de acceso (passkey) o app de códigos; **sin SMS**; revisión de métodos de recuperación y sesiones abiertas.
- Tailscale, GitHub, Cloudflare y Groq: passkey o app de códigos, sin SMS. Tailscale inicia sesión con la cuenta ya protegida.
- Códigos de recuperación **en papel**, guardados en casa; nunca en el chat, en el repo ni en fotos en la nube.
- GitHub: protección de la rama principal y avisos de seguridad activados.

**B. Tailscale (Bloque 1)**
- **Tailnet Lock:** ningún aparato nuevo entra sin la firma de un aparato de confianza de Arin. Protege aunque roben la cuenta de Tailscale.
- **Reglas de acceso:** solo los aparatos de Arin (ordenador de trabajo e iPhone) llegan al servidor, y solo a SSH (22) y al panel (443). Todo lo demás, denegado por defecto. Las reglas se guardan como archivo en el repo (`infra/tailscale/policy.hujson`).
- Servidor con **etiqueta** propia; caducidad de llave activa en los aparatos personales.
- Funnel y Serve **desactivados** (son formas de publicar a internet).
- Aprobación manual de aparatos y aviso de aparato nuevo si el plan gratis lo permite (el constructor lo comprueba).

**C. SSH (Bloque 1)**
- Solo llaves ed25519 **con frase de paso**; sin contraseña; sin root; solo el usuario de Arin (`AllowUsers`); escucha solo en la interfaz de Tailscale.
- `sudo` pide contraseña.
- Vigía avisa de **cada entrada SSH correcta**, no solo de los fallos (Bloque 4 o 5).

**D. Sistema (Bloque 1)**
- Quitar o apagar servicios que no hacen falta (impresión, descubrimiento de red, etc.); AppArmor activo; ajustes de núcleo de red seguros.
- **Docker se salta el firewall** cuando publica puertos: regla del proyecto, ningún contenedor publica en `0.0.0.0`; solo en `127.0.0.1` o en la IP de Tailscale. El checklist lo comprueba.
- Auditoría con **Lynis**: nota antes y después del blindaje, publicada en `docs/seguridad/blindaje.md` (cifra medible para el portafolio).
- Escaneo externo de puertos documentado (ya en §16).

**E. Portátil físico y router (Bloque 1; Arin con sus manos)**
- BIOS/UEFI con contraseña, arranque desde USB desactivado, Secure Boot activo si el equipo lo admite.
- **Cifrado de disco: riesgo aceptado, no se cifra.** Motivo: tras cada reinicio (corte de luz largo) habría que escribir la contraseña delante del portátil. Está en casa de Arin; se anota en el modelo de amenazas.
- Router: contraseña de administración cambiada (no la de fábrica), **UPnP desactivado** (impide que algo abra puertos solo) y firmware actualizado. Es la única vez que se toca el router, y solo para cerrar; Arin lo aprueba.
- Router de casa (Digi): además, revisar que **no haya ningún reenvío de puertos ni DMZ**, desactivar **WPS**, wifi con WPA2/WPA3 y contraseña larga, **gestión remota desactivada** si el menú lo permite (la que usa el propio operador puede no poder apagarse: riesgo aceptado, porque el servidor no confía en la red de casa). Si el router tiene **red de invitados**, las visitas y los aparatos de casa poco fiables (tele, enchufes inteligentes) van ahí.
- **Conexión por cable LAN al router (confirmado por Arin).** Con el cable comprobado, el **wifi y el Bluetooth del portátil se apagan** (menos puertas). Si el cable falla, Vigía no puede avisar por sí mismo: avisa el vigilante externo por email.
- **El servidor no confía en la red de casa:** desde ella no se llega a nada (firewall: solo `tailscale0`), aunque alguien esté en el wifi o entre en el router.
- **Aislamiento al revés:** el servidor **no puede hablar con los demás aparatos de casa** (firewall de salida: bloqueado todo el rango de la red local salvo el router para salir a internet y DNS). Si algún día entrasen en el servidor, no podrían saltar a los móviles u ordenadores de la familia.
- El tráfico entre los aparatos de Arin y el servidor va **cifrado por Tailscale**: ni el operador ni quien esté en el wifi puede leerlo.

**F. Hoja de emergencia (`docs/seguridad/emergencia.md`, Bloque 1)**
- Qué hacer, paso a paso, si: roban o pierden el iPhone; roban el portátil-servidor; se filtra una clave (Groq, token DNS, firma del portero); alguien entra en una cuenta; Vigía avisa de un acceso que Arin no reconoce. Cada caso: quitar acceso → cambiar claves → revisar auditoría.

**G. Panel (Bloques 2 a 7)**
- Cabeceras estrictas: política de contenido (CSP) sin scripts externos, HSTS, sin incrustar en otras webs.
- Aviso push de: login nuevo, login fallido repetido, cambio de clave en Conexiones, aparato nuevo en Tailscale (si se puede detectar), entrada SSH.
- Llave de acceso (Face ID) para entrar al panel: **fuera de la v1** (anotado como mejora futura); TOTP basta dentro de la red privada.

**H. Cadena de suministro (Bloques 2 y 10)**
- Acciones de GitHub fijadas por versión exacta y con permisos mínimos; gitleaks también antes de cada commit en local; escaneo de imágenes (Trivy) en CI; imágenes fijadas por versión exacta.
- Firma de imágenes y verificación en el servidor antes de actualizar: se deja para la v2, donde el servidor descarga código solo.

**I. Copias (Bloque 8)**
- Cifradas antes de salir del servidor; **prueba de restauración** documentada una vez al mes.

## 10. Requisitos no funcionales

| Área | Requisito |
|---|---|
| Memoria | Stack del panel (Caddy + API/Web + portero + worker + PostgreSQL) < 500 MB en reposo; cada contenedor con límite de memoria |
| CPU | < 10 % de media en reposo |
| Disco | Logs crudos **30 días**; problemas y métricas agregadas **1 año** (permite comparar mes contra mes); copias de seguridad locales 14 días; limpieza automática; alerta si el uso total del disco supera el 85 % |
| Tiempo real | Un error aparece en el panel en < 5 s |
| Presupuesto total | Sistema ~0,4 GB + panel < 0,5 GB + apps de prueba ≤ 1,2 GB + simulador < 0,1 GB; resto de margen |
| Disponibilidad | Arranca solo tras reinicio del servidor (`restart: unless-stopped`); comprobaciones de salud |
| Auto-vigilancia | El panel vigila su propio consumo; si el portero cae, alerta |
| Calidad | Pruebas unitarias e integración (Vitest), E2E de los flujos clave (Playwright); cobertura ≥ 80 % en portero y seguridad |
| CI | GitHub Actions: tipos, lint, pruebas, audit, gitleaks, build de imágenes |
| Accesibilidad / móvil | Usable en móvil desde 375 px; modo oscuro |

## 11. Tecnología (decisiones mías, Arin delegó)

| Capa | Elección |
|---|---|
| Lenguaje | TypeScript (estricto) en todo |
| Runtime | Node.js LTS vigente |
| Monorepo | pnpm workspaces |
| API | Fastify + WebSocket |
| Web | React + Vite (+ librería de gráficas ligera) |
| Validación | Zod (esquemas compartidos) |
| Base de datos | PostgreSQL + Drizzle ORM + migraciones versionadas |
| Cola | pg-boss |
| Proxy/HTTPS | Caddy |
| Red privada | Tailscale |
| Alertas | PWA + Web Push (librería `web-push`); vigilante externo tipo Healthchecks.io |
| IA | Adaptador propio: Groq (API compatible con OpenAI) principal; Claude (SDK oficial) respaldo opcional |
| Pruebas | Vitest, Playwright |
| Contenedores | Docker Compose |
| CI | GitHub Actions |
| Demo | Cloudflare Pages en `vigia.mimbri.com` |
| Dominio | `mimbri.com` (Cloudflare): panel privado, demo, correo de alertas |

## 12. Idioma y repositorio
- Mercado: España, teletrabajo (abre también empresas europeas). **Código, nombres, commits, README y ADRs en inglés**, que es la norma y sirve para cualquier empresa; además un `README.es.md` en español. La bitácora y las notas de aprendizaje, en español (decisión mía).
- Por eso los nombres de código van en inglés: el «portero» es `gatekeeper`, la etiqueta es `vigia.manageable=true`, operaciones `getHostStatus`, `listApps`, etc. En este documento se mantiene «portero» para que se lea en español.
- Repositorio **público** en GitHub (decisión mía; un portafolio privado no se ve). Consecuencia: el modelo de amenazas asume que el atacante conoce el código; la seguridad no depende de esconderlo.

## 12b. Estructura del repositorio (propuesta)

```
vigia/
├─ apps/
│  ├─ api/        # Fastify: auth, consultas, acciones, ingesta
│  ├─ web/        # React: panel y modo demo
│  ├─ gatekeeper/ # «portero»: agente privilegiado mínimo
│  └─ worker/     # pg-boss: agrupar, alertas, IA, limpieza, copias
├─ packages/
│  └─ shared/     # tipos + esquemas Zod
├─ infra/
│  ├─ blindaje/   # scripts del servidor + checklist
│  ├─ compose/    # docker-compose y Caddyfile
│  └─ test-apps/
├─ tools/
│  └─ traffic-sim/ # simulador de visitas y errores
├─ docs/
│  ├─ adr/        # registros de decisiones (por qué TS, por qué portero, por qué pg-boss…)
│  ├─ seguridad/  # blindaje.md, modelo-amenazas.md
│  ├─ aprendizaje/# APRENDIZAJE.md: lo que Arin entendió por fase
│  └─ superpowers/specs/
├─ BITACORA.md
└─ README.md
```

## 13. Despliegue
- GitHub Actions construye y prueba; publica imágenes en GitHub Container Registry.
- Como el servidor no tiene puertos públicos, el despliegue se hace **desde dentro**: comando en el servidor (vía SSH por Tailscale) que descarga y aplica la nueva versión, con migraciones y comprobación de salud; si falla, vuelve a la versión anterior. (El constructor decide si automatizarlo con la acción de Tailscale para GitHub o dejarlo manual.)

## 14. Bloques (≈ 25 h/semana)

**Método de trabajo (ley de Arin, completa en `CLAUDE.md`):** el trabajo va en bloques y pasos numerados («Bloque 3 · Paso 2 de 7»), un paso por ventana, retomando con `/estado`. Cada paso termina con verificación, entrada en `BITACORA.md`, sección en `docs/aprendizaje/APRENDIZAJE.md` (qué se hizo, por qué y 3 preguntas de entrevista con respuesta) y el prompt del paso siguiente en «CONTINUAR AQUÍ».

**Cómo se escribe el plan (aprobado por Arin):**
- Un **mapa completo** (`docs/superpowers/plans/`) con los 10 bloques: qué consigue cada uno, qué necesita del anterior, qué entrega al siguiente y cómo se comprueba que está terminado.
- El **plan detallado de cada bloque** se escribe con `superpowers:writing-plans` en el **Paso 1** de ese bloque, leyendo el mapa, la bitácora y el código ya hecho. El **último paso** de cada bloque comprueba que funciona y deja el prompt del Paso 1 del bloque siguiente.

**Regla contra cambios a mitad de camino:** durante la ejecución no entran funciones nuevas. Cualquier idea va a `docs/IDEAS.md` («ideas para después») y se revisa al terminar la v1.

| Bloque | Fase | Contenido | Semana aprox. |
|---|---|---|---|
| 1 | 0 | Blindaje del servidor + Tailscale + Docker + checklist verificado + medidas reforzadas de §9.5 (cuentas, Tailnet Lock, reglas, BIOS, router, Lynis, hoja de emergencia). Orden seguro: primero llaves SSH probadas, después Tailscale probado, y solo al final el firewall, comprobando el acceso en cada paso; Arin tiene el portátil delante como salida de emergencia. Comandos: los primeros, Arin en el propio portátil; después, Claude por SSH desde el ordenador de trabajo, con Arin aprobando cada comando (decisión mía) | 1 |
| 2 | 1 | Diseño de pantallas primero (F14: `DESIGN.md` + todas las pantallas aprobadas), después monorepo, CI, PostgreSQL, esqueleto API/web con dos idiomas, login + TOTP + sesiones | 2–3 |
| 3 | 2 | Portero (lista cerrada, firmas) + métricas host y apps en vivo + comprobaciones de webs propias y de Render, tiempo funcionando, cortes de internet (F13: 1, 2, 3, 10) | 3–5 |
| 4 | 3 | Recogida de errores (Docker + journald), agrupación por huella, vistas, línea de tiempo y notas por problema (F13: 5, 7) | 5–6 |
| 5 | 4 | PWA instalable + notificaciones push + reglas + anti-ruido + vigilante externo + modo mantenimiento, tendencias y caducidades (F13: 4, 6, 9) | 6–7 |
| 6 | 5 | Acciones simples + re-TOTP + auditoría | 7–8 |
| 7 | 6 | IA: Ajustes → Conexiones (F12), redacción, explicación en dos idiomas, caché, tope de gasto, resumen diario | 8–9 |
| 8 | 7 | Apps de prueba de Arin subidas a mano al servidor, medición de memoria, copias de seguridad con su pantalla de estado (F13: 8), endurecimiento de contenedores | 9–10 |
| 9 | 7b | Instalación por otra persona (F11): comando de instalación, comprobaciones, asistente de primera vez, prueba en un servidor limpio | 10–11 |
| 10 | 8 | Demo pública bilingüe, README, ADRs, modelo de amenazas final, video | 11–12 |

## 15. Entregables de portafolio
- README con: qué es, captura, diagrama, decisiones clave, cómo se protegió, cifras de memoria medidas.
- Demo pública enlazada.
- Video de 2–3 minutos (error real → alerta → explicación IA → reinicio con TOTP).
- ADRs en `docs/adr/`.
- Modelo de amenazas.
- Informe de consumo (memoria/CPU medidos).

## 16. Métricas de éxito
- 0 puertos públicos (verificado con escaneo externo documentado).
- Stack < 500 MB medido.
- 4 semanas seguidas funcionando con apps reales, con al menos un incidente real detectado y explicado.
- Pruebas y CI en verde; cobertura objetivo alcanzada en portero y seguridad.
- Arin puede explicar cada componente (APRENDIZAJE.md completo).

## 17. Riesgos
| Riesgo | Mitigación |
|---|---|
| Alcance crece («vigilar todo») | No-objetivos firmes; fases cerradas |
| 4 GB se quedan cortos | Límites por contenedor; presupuesto medido desde fase 2 |
| Arin no entiende el código | APRENDIZAJE.md por fase; portero pequeño |
| Detección de errores en texto libre es imprecisa | Empezar por stderr + JSON + palabras clave; mejorar con datos reales |
| Hardware viejo falla (disco) | Copias fuera del servidor; alerta de salud de disco (SMART si disponible) |

## 18. Lo que se deja al constructor
- Librería concreta de gráficas y de componentes UI.
- Formato exacto de la huella de errores y patrones de redacción (con pruebas).
- Dónde guardar las copias fuera del servidor (p. ej. almacenamiento gratuito en la nube, cifrado).
- Automatizar o no el despliegue (§13).
- Detalles visuales que no fije `DESIGN.md` ni los bocetos aprobados (F14).

## 19b. Cómo se le explica a un no técnico (para README y entrevistas)
| Pieza | En simple | Qué demuestra |
|---|---|---|
| 1. Cerraduras (blindaje) | Cerrar puertas y ventanas antes de mudarte | Responsabilidad con datos y sistemas |
| 2. Vigía (vigilar) | Cámaras y alarma: ves todo, te avisa y te explica qué pasó | Saber enterarse de problemas antes que los clientes |
| 3. Tu propio «Render» (desplegar, v2) | Tener local propio en vez de alquilar | Entender cómo llega el código a producción |
| IA | Un mecánico que escucha el motor en marcha | Integrar IA en un producto de forma segura, útil y con coste controlado |

## 19. Decisiones tomadas por Claude (para que Arin las revise)
- Apps de prueba privadas + simulador de visitas (respuesta de Arin); código y README en inglés + `README.es.md`; repo público; orden y forma de ejecutar la Fase 0; reglas de batería/corte de luz.
- TypeScript en todo; pg-boss en vez de Redis; Caddy; Cloudflare Pages para la demo; nombres `panel.`/`vigia.`/`alertas@` en mimbri.com (usar mimbri.com: Arin); PWA push + vigilante externo para alertas (PWA: Arin); Groq principal (Arin) con adaptador y Claude de respaldo; tope 5 €/mes solo si hay IA de pago; nombre «Vigía»; caducidad de sesión 30 min / 12 h; retención 30 días / 1 año; etiqueta `vigia.gestionable`.
- Dividir en v1 (blindaje + Vigía) y v2 (despliegue propio), aprobado por Arin en conversación.
- Semáforo, dos niveles de explicación, retención 30 días / 1 año y salud del disco: propuestos por Claude, aprobados por Arin.
- **Revisión 2 (aprobada por Arin):** instalable por otra persona (Arin); claves de IA desde Ajustes → Conexiones con «Probar» (Claude); mapa completo + plan detallado por bloque (Claude); primero v1 y después v2 (Arin).
- **Revisión 4 (aprobada por Arin):** diseño de pantallas de una vez al empezar el Bloque 2; español e inglés; utilidades de F13 (las diez); regla de «ideas para después». Decisiones mías dentro de ella: lista cerrada de pantallas; semáforo legible sin color; notas que no van a la IA; tendencias con reglas fijas y no con IA; distinguir «dormida» de «caída» en Render; dónde cae cada utilidad en los bloques.
- **Revisión 3 (aprobada por Arin):** medidas reforzadas de §9.5. Decisiones mías dentro de ella: no cifrar el disco (riesgo aceptado); passkey para el panel fuera de la v1; firma de imágenes en la v2; tocar el router solo para cerrar (UPnP, contraseña, firmware).
- **Decisiones mías dentro de la revisión 2:** sistemas soportados Ubuntu LTS y Debian; el instalador comprueba el blindaje pero no lo aplica solo; código de un solo uso para abrir el asistente; dominio configurable con alternativa del nombre de Tailscale; instalación como Bloque 9, antes de la demo.

## 20. Versión 2 — Despliegue propio («mi propio Render»), siguiente etapa

Se empieza **solo cuando la v1 está terminada y enseñable** (orden confirmado por Arin: primero Vigía, después «tu propio Render»; mientras tanto las apps de Arin se suben a mano en el Bloque 8). Tendrá su propio documento de diseño antes de construirse; esto es el alcance acordado, no el diseño final.

- **Objetivo:** subir código a GitHub → la app se construye y se despliega sola en el servidor, como en Render, con variables de entorno por app.
- **Cómo, sin abrir puertas:** GitHub Actions construye la imagen; el servidor la descarga y la aplica (el servidor «tira», nadie «empuja» desde fuera). El panel **no** gana un botón de desplegar libre.
- **Vigía relaciona errores con versiones:** cada despliegue queda registrado; si un problema aparece justo después, el panel lo marca («empezó con la versión de las 14:32»).
- **Volver atrás:** nueva acción simple «volver a la versión anterior», con TOTP y auditoría como las demás.
- **IA en v2:** lee **solo el cambio de código** (diff) del despliegue sospechoso y señala el «posible culpable» con su nivel de confianza. Solo lectura, misma redacción de secretos, mismo tope de gasto. El código enviado nunca incluye archivos `.env` ni secretos.
- **Apps públicas (opcional):** si alguna app debe verse en internet, se hace con Cloudflare Tunnel (sin abrir puertos), en una red separada del panel y del portero, con su propio modelo de amenazas.
- **Bases de datos:** la del panel siempre local. Las de apps públicas pueden seguir en Neon/Supabase; las de prueba, locales (una instancia PostgreSQL compartida, una base por app). Vigía vigila las bases de datos (estado, memoria, errores) pero no las administra.
- **Duración estimada:** semanas 13–17.
