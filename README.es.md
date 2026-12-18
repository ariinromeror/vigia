<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

<img src="docs/img/portada.png" alt="Vigía, un panel para cuidar un servidor casero sin abrir ni un puerto a internet" width="100%">

# Vigía

**Un panel que vigila un servidor de casa, explica sus errores con palabras sencillas y avisa al móvil cuando algo va mal, sin ningún puerto abierto a internet.**

Vigía corre en un portátil viejo (4 GB de memoria) que hace de servidor en casa. Enseña un semáforo verde, ámbar o rojo, junta los errores en problemas, explica cada uno con IA y deja reiniciar una app con un código del móvil. La primera regla es la seguridad: desde internet no se llega a él, solo entran tus propios dispositivos de una red privada.

<p align="center">
  <a href="https://vigia.mimbri.com/?lang=es"><b>Prueba la demo</b></a> (datos simulados, no se conecta a ningún servidor real) ·
  <a href="docs/install.md">Instalación</a> (en inglés) ·
  <a href="docs/seguridad/modelo-amenazas.md">Modelo de amenazas</a> (en inglés) ·
  <a href="docs/adr">Decisiones</a> (en inglés)
</p>

<p align="center">
  <a href="https://github.com/ariinromeror/vigia/actions/workflows/ci.yml"><img src="https://github.com/ariinromeror/vigia/actions/workflows/ci.yml/badge.svg?branch=main" alt="Estado de las pruebas"></a>
  <img src="https://img.shields.io/badge/versión-v1.0.0-4fb3c8" alt="Versión v1.0.0">
  <img src="https://img.shields.io/badge/TypeScript-estricto-3178C6?logo=typescript&logoColor=white" alt="TypeScript estricto">
  <img src="https://img.shields.io/badge/PostgreSQL-18-316192?logo=postgresql&logoColor=white" alt="PostgreSQL 18">
  <img src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white" alt="Docker">
</p>

## Así se ve

Capturas sacadas de la [demo pública](https://vigia.mimbri.com/?lang=es), que usa datos simulados.

| Inicio, ordenador, claro | Un problema con su explicación de la IA, ordenador, claro |
|---|---|
| ![Pantalla de inicio en ordenador con tema claro: todo bien, memoria, disco y temperatura](docs/img/readme/es-home-desktop-light.png) | ![Detalle de un problema en ordenador con tema claro y la explicación sencilla](docs/img/readme/es-problem-desktop-light.png) |

| Inicio, móvil, oscuro | Un problema con su explicación de la IA, móvil, oscuro |
|---|---|
| <img src="docs/img/readme/es-home-mobile-dark.png" alt="Pantalla de inicio en el móvil con tema oscuro" width="300"> | <img src="docs/img/readme/es-problem-mobile-dark.png" alt="Detalle de un problema en el móvil con tema oscuro y la explicación sencilla" width="300"> |

Funciona en español e inglés, en móvil y ordenador, en claro y oscuro.

## Cómo está hecho

```mermaid
flowchart LR
    I((Internet)) -. sin puertos abiertos .-x C
    M[Tu móvil u ordenador<br>de la red privada] -->|Tailscale| C[Caddy]
    subgraph S[El portátil]
      C --> A[API y web]
      A --> D[(PostgreSQL)]
      A ==>|peticiones firmadas| P[Portero]
      P -->|lista cerrada,<br>solo lectura| H[Estado del equipo,<br>Docker, diario]
      W[Worker] --> D
      B[Copias] --> D
    end
    W -->|texto sin secretos| G[Groq<br>explicaciones de la IA]
    W -->|avisos| F[Aviso al móvil]
    B -->|copias cifradas| R[(Cloudflare R2)]
```

El **portero** es la pieza clave. Es el único programa que puede mirar el equipo por dentro, y por eso es muy pequeño: tiene una lista cerrada de cosas que sabe hacer y rechaza todo lo demás. Cada petición va firmada (HMAC), caduca a los 30 segundos y no se puede repetir. Si alguien robara la sesión de la web, no podría dar órdenes al servidor. Reiniciar una app pide además un código de un solo uso del móvil del dueño, y cada acción queda en un registro de auditoría que solo se puede añadir, nunca borrar.

## Decisiones clave

Cada una tiene una ficha corta (ADR, en inglés) con las opciones que se descartaron.

| Decisión | Ficha |
|---|---|
| Un solo repositorio en TypeScript, con un contrato común entre todas las partes | [0001](docs/adr/0001-monorepo-typescript.md) |
| Caddy escucha solo en la dirección de Tailscale; los certificados no necesitan puerto de entrada | [0002](docs/adr/0002-caddy-host-network.md) |
| Un portero aparte es lo único que toca el equipo | [0003](docs/adr/0003-gatekeeper-host-access.md) |
| Comprobaciones web, y cómo distinguir un servicio gratuito dormido de una caída real | [0004](docs/adr/0004-render-checks.md) |
| El diario del sistema se lee por un socket de solo lectura, sin código en el equipo | [0005](docs/adr/0005-journald-relay.md) |
| Los errores se juntan en problemas al llegar, con un único escritor | [0006](docs/adr/0006-problems-grouping.md) |
| Los avisos pasan por una bandeja en la base de datos; la API no guarda la clave de avisos | [0007](docs/adr/0007-alerts-outbox.md) |
| Los datos del equipo salen de un temporizador con permisos de administrador; caducidades y tendencias en el worker | [0008](docs/adr/0008-host-facts-expiry-trends.md) |
| La auditoría solo se puede añadir, garantizado por un rol de la base y un disparador | [0009](docs/adr/0009-audit-append-only.md) |
| Qué se manda al proveedor de IA y qué nunca (antes se quitan los secretos) | [0010](docs/adr/0010-ai-data-policy.md) |
| Copias nocturnas cifradas con `age`, en local y fuera de casa | [0011](docs/adr/0011-backups.md) |
| Instalador de un solo comando, con actualizaciones y vuelta atrás | [0012](docs/adr/0012-installer.md) |
| Una demo pública que es la misma web con una red simulada | [0013](docs/adr/0013-public-demo.md) |
| Las versiones fijan las imágenes por huella y llevan una atestación | [0014](docs/adr/0014-release-integrity.md) |
| Las piezas del panel no se pueden parar desde el panel: una lista, comprobada dos veces | [0015](docs/adr/0015-panel-protection-list.md) |
| Cada app se presenta con etiquetas de Docker, validadas en un solo sitio | [0016](docs/adr/0016-app-card-labels.md) |
| Las reglas de ruido callan errores repetidos solo tras una aprobación, y nunca uno crítico | [0017](docs/adr/0017-noise-rules.md) |

## Cómo se protegió

- [Diario del blindaje del servidor](docs/seguridad/blindaje.md): cortafuegos, SSH solo con claves, bloqueo de la red privada, actualizaciones automáticas, Lynis antes y después.
- [Modelo de amenazas](docs/seguridad/modelo-amenazas.md): un apartado por área, con lo que frena cada amenaza, dónde comprobarlo y el riesgo que queda, incluido lo que **no** se hizo.
- [Escaneo externo](docs/seguridad/escaneo-externo.md): **sin resultado guardado.** El autor hizo uno desde otra red, pero no guardó la salida, así que no se afirma nada a partir de él. La página lo dice y apunta lo que se comprobó desde dentro.
- [Cadena de suministro](docs/seguridad/cadena-suministro.md): versiones fijadas, imágenes analizadas, versiones fijadas por huella con atestación.
- Hay una hoja de emergencia (móvil perdido, servidor robado, clave filtrada…), que se guarda en privado.

## Cifras medidas

| | Resultado | De dónde sale |
|---|---|---|
| Memoria de todo el panel | **243 MB** en reposo, **264 MB** de pico con carga (límite: 500 MB) | [consumo](docs/medicion/consumo.md) |
| CPU de todo el panel | **2 %** de la máquina de media con carga, **6 %** de pico (límite: 10 %) | [consumo](docs/medicion/consumo.md) |
| Nota de seguridad del equipo (Lynis) | de **60** a **70**, sin avisos | [diario del blindaje](docs/seguridad/blindaje.md) |
| Comprobaciones de seguridad | **34 de 34** bien al terminar el blindaje; las dos del cable fallan mientras el servidor va solo por WiFi | [diario del blindaje](docs/seguridad/blindaje.md) |
| Pruebas automáticas | **1.774** pruebas de código en 335 archivos, más **111** pruebas del instalador | hechas el 2026-12-15 |
| Puertos abiertos a internet | ninguno por parte del servidor, comprobado desde dentro (cortafuegos y puertos que escuchan); no hay resultado guardado de un escaneo desde fuera | [escaneo externo](docs/seguridad/escaneo-externo.md) |

Memoria y CPU se midieron 10 minutos en el portátil real de 4 GB, una vez en reposo y otra con tráfico simulado. La página explica los límites de ese método.

## Instalarlo

Hace falta un servidor Linux (Ubuntu o Debian), Docker y Tailscale. La guía lleva un solo comando y un asistente corto de primer uso: [docs/install.md](docs/install.md) (en inglés).

Estado: **v1.0.0**. Se cerró antes de cumplir algunas de sus metas: todavía no lleva cuatro semanas seguidas funcionando, nadie más que el autor ha seguido la guía de instalación y aún no hay video. [Cómo quedó la v1 frente a sus metas](docs/v1-success-metrics.md) (en inglés).

## Tecnología

TypeScript (estricto) sobre Node 26 · Fastify · React 19 y Vite · PostgreSQL 18 · pg-boss · Caddy · Tailscale · Docker Compose · Groq para las explicaciones de la IA · age y Cloudflare R2 para las copias · Cloudflare Pages para la demo · Vitest, Playwright y bats para las pruebas · GitHub Actions con Trivy, gitleaks y atestaciones de compilación.

## Verlo por dentro

| Carpeta | Qué hay |
|---|---|
| [`apps/api`](apps/api) | El servidor del panel |
| [`apps/web`](apps/web) | Las pantallas y la entrada de la demo |
| [`apps/gatekeeper`](apps/gatekeeper) | El portero, lo único que toca el equipo |
| [`apps/worker`](apps/worker) | Avisos, comprobaciones web, tendencias y explicaciones de la IA |
| [`apps/backup`](apps/backup) | Copias de seguridad cifradas |
| [`packages/shared`](packages/shared) | El contrato común, las firmas y la limpieza de secretos |
| [`infra`](infra) | Protección del servidor, instalador y archivos de compose |
| [`docs`](docs) | Decisiones, seguridad, mediciones y guía de instalación |

<details>
<summary><b>Pasar las pruebas en tu ordenador</b></summary>

Necesitas Node 26 y pnpm.

```bash
pnpm install
pnpm typecheck
pnpm test
```

</details>

## ¿Por qué no usar Grafana?

Para solo mirar gráficas, Grafana es mejor. Vigía existe para construir algo seguro de principio a fin: separar permisos, medir lo que gasta y explicar cada decisión.

---

Hecho por **Arin Romero**, aprendiendo por su cuenta y con IA como herramienta · [GitHub](https://github.com/ariinromeror)
