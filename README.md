<img src="docs/img/portada.png" alt="Vigía, un panel para cuidar un servidor casero sin abrir ni un puerto a internet" width="100%">

<p align="center">
  <a href="docs/superpowers/specs/2026-11-29-panel-homelab-design.md">Diseño completo</a> ·
  <a href="docs/adr">Decisiones</a> ·
  <a href="docs/seguridad/blindaje.md">Cómo se protegió el servidor</a> ·
  <a href="docs/DESPLIEGUE.md">Instalación</a>
</p>

<p align="center">
  <a href="https://github.com/ariinromeror/vigia/actions/workflows/ci.yml"><img src="https://github.com/ariinromeror/vigia/actions/workflows/ci.yml/badge.svg?branch=main" alt="Estado de las pruebas"></a>
  <img src="https://img.shields.io/badge/estado-en_desarrollo-4fb3c8" alt="En desarrollo">
  <img src="https://img.shields.io/badge/TypeScript-estricto-3178C6?logo=typescript&logoColor=white" alt="TypeScript estricto">
  <img src="https://img.shields.io/badge/PostgreSQL-18-316192?logo=postgresql&logoColor=white" alt="PostgreSQL 18">
  <img src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white" alt="Docker">
</p>

## Un portátil viejo, cuidado como un servidor de verdad

Vigía corre en un portátil con 4 GB de memoria que hace de servidor en casa. Cuando esté terminado, dirá si todo va bien, juntará los errores y los explicará con palabras sencillas.

La primera regla es la seguridad: **desde internet no hay ninguna puerta**. Solo entran los dispositivos de una red privada, con contraseña y un código del móvil.

> **En desarrollo.** El acceso al panel ya funciona en el servidor. Ahora estoy construyendo la parte que lee el estado del equipo.

## Cómo se protege

```mermaid
flowchart LR
    I((Internet)) -. sin puertos abiertos .-x C
    M[Móvil u ordenador<br>de casa] -->|Tailscale| C[Caddy]
    subgraph S[El portátil]
      C --> A[API]
      A --> D[(PostgreSQL)]
      A ==>|peticiones firmadas| P[Portero]
      P -->|solo lectura| H[Estado del equipo]
    end
    style P stroke-dasharray: 5 5
```

El **portero** es la pieza clave, y la que está en construcción. Es el único programa que puede mirar el equipo por dentro. Por eso es muy pequeño: tiene una lista cerrada de cosas que sabe hacer y rechaza todo lo demás. Si alguien robara el acceso a la web, no podría dar órdenes al servidor.

- Cada petición va firmada (HMAC), caduca a los 30 segundos y no se puede repetir.
- Solo acepta peticiones desde la dirección de la API.
- No ejecuta comandos: solo lee archivos.

[Por qué se hizo así](docs/adr/0003-gatekeeper-host-access.md)

## Así se ve

| Entrada, en claro | Aviso de sesión caducada, en oscuro |
|---|---|
| ![Pantalla de entrada en tema claro](docs/img/entrar-claro.png) | ![Sesión caducada en tema oscuro](docs/img/sesion-caducada.png) |

En español e inglés, para móvil y ordenador.

## Medido en el servidor

| | Resultado |
|---|---|
| Consumo de todo el panel | **243 MB** de memoria en reposo (264 de pico con carga), con un límite de 500, y **2 %** de la máquina de CPU de media con carga (6 % de pico), con un límite de 10 %; [medición](docs/medicion/consumo.md) |
| Nota de seguridad del equipo (Lynis) | de **60** a **70** |
| Comprobaciones de seguridad | **34** bien, **0** mal |

Quedan por hacer las pruebas que piden estar delante del portátil, como un reinicio completo.

## Por dónde va

- [x] **1. Proteger el servidor**
- [x] **2. Diseño, acceso y base del panel**
- [ ] **3. El portero y el estado en vivo** (ahora)
- [ ] **4. Errores agrupados**
- [ ] **5. Avisos al móvil**
- [ ] **6. Reiniciar una app desde el panel**
- [ ] **7. IA que explica los errores**
- [ ] **8. Apps reales y copias de seguridad**
- [ ] **9. Que otra persona pueda instalarlo**
- [ ] **10. Demo pública**

## ¿Por qué no usar Grafana?

Para solo mirar gráficas, Grafana es mejor. Vigía existe para construir algo seguro de principio a fin: separar permisos, medir lo que gasta y explicar cada decisión.

## Verlo por dentro

| Carpeta | Qué hay |
|---|---|
| [`apps/api`](apps/api) | El servidor del panel |
| [`apps/web`](apps/web) | Las pantallas |
| [`apps/gatekeeper`](apps/gatekeeper) | El portero |
| [`packages/shared`](packages/shared) | Las reglas comunes y las firmas |
| [`infra`](infra) | La protección del servidor y la instalación |

<details>
<summary><b>Pasar las pruebas en tu ordenador</b></summary>

Necesitas Node 26 y pnpm.

```bash
pnpm install
pnpm typecheck
pnpm test
```

</details>

---

Hecho por **Arin Romero**, aprendiendo por su cuenta y con IA como herramienta · [GitHub](https://github.com/ariinromeror)
