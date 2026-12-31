# V3 · Bloque 1 — Cimientos: plan detallado

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Each step of this plan is one chat window and carries its own complete prompt.
>
> **Ley de Arin (`CLAUDE.md`):** cada «Paso N de 12» es **una ventana**. Nunca dos pasos en la misma ventana. Al terminar: comprobación, commit local por ruta, `BITACORA.md`, `docs/aprendizaje/APRENDIZAJE.md` (3 preguntas), «CONTINUAR AQUÍ» con el prompt siguiente y cierre corto.
>
> **Quién ejecuta:** Sonnet, esfuerzo alto. El Paso 10 (Ataque), Opus, esfuerzo extra alto. El prompt de cada paso es lo que se pega: se entiende solo y manda sobre este documento si hay duda.

**Goal:** saber que la firma y gVisor sirven, dejar el servidor preparado y tener un instalador que comprueba todo y todavía no instala nada.

**Architecture:** las piezas del servidor viven en `infra/host/programs/` (bash y systemd, como `infra/host/repairs/`): actualización de Docker, disco aparte, tabla propia del cortafuegos y el socket del instalador. El instalador es un paquete nuevo, `apps/installer` (TypeScript, un contenedor de un solo uso): lee una petición de 16 KB como mucho, comprueba su propio código de 6 cifras, los hechos del servidor que le pasa el envoltorio (cortafuegos, disco, espacio), el dueño y la firma de GitHub, y contesta una línea. En este bloque termina siempre en `NOT_READY` y no recibe el enchufe de Docker.

**Tech Stack:** bash, systemd, nftables, LVM, bats y shellcheck; TypeScript en Node 26, Zod 4, Vitest, `@sigstore/verify` 4.1.5, `@sigstore/bundle` 5.0.1, `@sigstore/tuf` 5.0.2, `otpauth` 9.6.0, `qrcode` 1.5.4; Python 3 con GTK 3 (ya están en el ordenador de Arin) para la ventana del alta.

**Spec:** [2026-12-22-vigia-v3-instalar-programas-design.md](../specs/2026-12-22-vigia-v3-instalar-programas-design.md), §6, §12 y §16. Mapa: [2026-12-23-vigia-v3-mapa.md](2026-12-23-vigia-v3-mapa.md), «Diferencias con el diseño», «Reglas para todos los pasos» y «Bloque 1».

## Decisiones (lo que el diseño dejaba a quien construye)

1. **Firma: biblioteca y sitio.** `@sigstore/verify` con las raíces de confianza de `@sigstore/tuf`: 15 paquetes, 3 MB, sin avisos de `npm audit` el 2026-12-23. La firma se lee del registro, de la etiqueta `sha256-<huella>`, sin cuenta. Probado desde el ordenador de Arin con `renovatebot/renovate`; una copia manipulada da `TLOG_BODY_ERROR`.
2. **Qué se mira en la firma:** los datos del certificado de GitHub: flujo que firmó (SAN), rama (`…57264.1.14`), tipo de máquina (`.11`), número del dueño (`.17`), repositorio (`.12`) y qué la disparó (`.20`). Solo valen `push`, `schedule` y `workflow_dispatch`: `pull_request_target` corre con la rama `main` y colaría lo de un extraño.
3. **Flujo aceptado, fijo en el código:** `ariinromeror/vigia/.github/workflows/program-delivery.yml` en una etiqueta `delivery-vX.Y.Z`. Nace en el Bloque 2; hasta entonces ninguna firma real pasa entera, y eso se usa como prueba negativa.
4. **Cortafuegos: tabla propia `inet vigia_programs`,** enganchada antes que las reglas de Tailscale, `ufw` y Docker. Un corte en `DOCKER-USER` no frena Tailscale, porque `ts-forward` acepta antes: probado. La tabla aguanta `ufw reload` y reiniciar Docker: probado. Con `br_netfilter` (habitual con Docker), el tráfico entre dos contenedores de la misma red pasa por la cadena `forward` y se cortaba: una segunda tabla, `bridge vigia_programs`, marca lo que reenvía el propio puente y solo eso pasa (corregido en el Paso 5). Lo que sale de una red con una dirección que no es suya se corta (`fib`, añadido en el Paso 10; manda `programs.nft`, no la copia del Paso 5).
5. **Rango de los programas: `10.201.0.0/16`.** `10.201.0.0/18` sin internet, `10.201.64.0/18` con internet, `10.201.128.0/18` para las puertas (Bloque 4). Cada red es un `/27` y su interfaz se llama `vg…`. Lo del rango que no tenga regla se corta.
6. **Comprobar el cortafuegos** es comparar lo que hay puesto con lo que daría el archivo cargado en una red vacía (`unshare -n`). No hace falta guardar nada y detecta una sola regla quitada: probado.
7. **gVisor se da de alta en Docker** (`runtimes.runsc` en `daemon.json`, y recargar; nunca reiniciar). Llamarlo por el nombre largo (`--runtime io.containerd.runsc.v1`) evita ese cambio, pero **pierde los registros y el código de salida**: probado. Con el alta salen, el tope de memoria se respeta y la recarga no reinicia ningún contenedor: probado.
8. **Docker se actualiza a las 04:40 UTC,** dentro de la ventana del diseño y después del posible reinicio de las 04:30 y de la copia de las 04:00. Solo dentro de la misma versión grande (Docker, containerd y, desde el Paso 10, Compose); una grande la decide Arin. Un contenedor en marcha sin `--restart` es un trabajo a medias (copia, instalador): se espera, y si no acaba, esa noche no se actualiza.
9. **Disco:** volumen `vigia-programs` de 40 GB en `/var/lib/vigia-programs`, con `nofail`: si falta, el servidor arranca igual y el instalador se niega.
10. **El envoltorio del servidor no decide:** mide y pasa los hechos al contenedor. Decide `run-job.ts`, que tiene pruebas. Un hecho que falta cuenta como malo. `close-public` no los necesita.
11. **El fallo del código se apunta antes de comparar.** Matar el contenedor a mitad cuenta como fallo.
12. **La preparación se corre a mano una vez** (`prepare-programs.sh`). Sin `/etc/vigia/programs.conf`, `vigia update` no pone nada de esto: en otras instalaciones queda apagado.

## Global Constraints

- Rama local `v3/bloque-1-cimientos`. Un commit local por paso, sin subir. Un solo commit en `main` al cerrar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con el sí de Arin.
- Repositorio público: ni IP, ni correos, ni nombres de equipos, ni dominios reales. Secretos nunca en el chat ni en el repositorio.
- Nada se abre a internet. Ningún contenedor publica puertos.
- La regla de no seguir sin firma válida no se afloja, tampoco para probar.
- Petición: 16.384 bytes como mucho. Código: 5 fallos, 15 minutos. Memoria del instalador: 128 MB. Espacio libre: más de 10 GB. Disco: 40 GB.
- Archivos de 200 líneas como mucho. Código, commits, ADR y comentarios en inglés.
- `shellcheck -x` limpio con la lista de `.github/workflows/ci.yml:40`, que ya cubre `infra/host/*/*.sh`.
- Lint: `NODE_OPTIONS=--max-old-space-size=5120 pnpm lint`.
- Cambios del servidor: copia en `/root/vigia-v3/` y la orden para deshacer en la bitácora.

## Review Focus

1. **Alguien conecta al enchufe y no manda nada, o corta a mitad:** a los 10 segundos contesta `REQUEST_NOT_JSON` y queda libre. → Paso 8 (`a caller that sends nothing gets an answer and frees the socket`).
2. **El registro o Sigstore no responden:** nombre propio en menos de 60 segundos y nada aceptado. → Paso 7 (`a registry that never answers ends as REGISTRY_UNAVAILABLE`).
3. **El reloj del servidor se atrasa:** un código ya usado no vuelve a valer. → Paso 6 (`a used code stays used when the clock goes back`).
4. **Arin cierra la ventana a mitad del alta, o la repite:** la clave anterior sigue valiendo y la nueva se tira. → Paso 9 (`closing the window keeps the old key`).
5. **El servidor arranca sin el disco aparte o sin la tabla del cortafuegos:** arranca, Vigía funciona y el instalador se niega. → Paso 4 (arranque sin disco) y Paso 8 (`FIREWALL_RULES_MISSING`, `PROGRAMS_DISK_MISSING`).

## Archivos del bloque

| Archivo | Qué hace | Paso |
|---|---|---|
| `infra/host/programs/docker-update.sh`, `vigia-docker-update.{service,timer}` | Docker al día con vuelta atrás | 3 |
| `infra/host/programs/disk.sh` | Disco aparte: plan, crear, comprobar | 4 |
| `infra/host/programs/programs.nft`, `firewall-apply.sh`, `firewall-check.sh`, `vigia-programs-firewall.service` | La tabla propia | 5 |
| `infra/host/programs/installer-run.sh`, `installer-ask.py`, `vigia-installer.socket`, `vigia-installer@.service`, `prepare-programs.sh` | El enchufe y la preparación | 8 |
| `infra/host/programs/installer-code.sh` | Alta de la clave, lado del servidor | 9 |
| `infra/host/programs/install-programs.sh` | Pone las piezas; crece en 3, 5, 8 y 9 | 3 |
| `infra/install/tests/programs-*.bats` | Pruebas de lo anterior, con los falsos de `stubs/` | 3 a 9 |
| `tools/vm/server-like.sh`, `tools/vm/firewall-probe.sh` | La máquina de ensayo parecida al servidor | 3 y 5 |
| `packages/shared/src/totp/` | El código de 6 cifras, compartido con la API | 6 |
| `apps/installer/src/{request,config,code,registry,attestation,enroll}/` | El instalador, una carpeta por tema | 6, 7 y 9 |
| `tools/installer-code/` | La ventana del ordenador de Arin | 9 |
| `docs/adr/0023-program-firewall.md`, `docs/adr/0024-installer.md` | Por qué así | 5 y 8 |

---

## Paso 1 de 12 — la firma, desde el servidor

Lo primero, porque puede tumbar el diseño. Depende de: nada. Arin: nada. Deshacer: `rm -rf /root/vigia-v3/firma` en el servidor.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 1 de 12: la firma, desde el servidor.

QUÉ CONSIGUE
Saber si el servidor puede comprobar la firma de GitHub de una imagen pública sin ninguna cuenta. Si no puede, se para la V3 y lo decido yo.

LEE
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: solo «Decisiones» 1, 2 y 3.
- docs/superpowers/plans/2026-12-23-vigia-v3-mapa.md: solo «Resultados de las pruebas del Bloque 1» (al final).
Skill: superpowers:executing-plans.

QUÉ HACER
1. Rama: git switch -c v3/bloque-1-cimientos main. git status --short debe enseñar solo los tres archivos ajenos.
2. En la carpeta temporal de la sesión, fuera del proyecto, crea firma/ y dentro:
   npm init -y && npm i --ignore-scripts --no-fund --no-audit @sigstore/verify@4.1.5 @sigstore/bundle@5.0.1 @sigstore/tuf@5.0.2 @sigstore/protobuf-specs@0.5.2
   npm audit → «found 0 vulnerabilities».
3. Escribe firma/check.mjs tal cual:
```js
import { bundleFromJSON } from '@sigstore/bundle';
import { Verifier, toSignedEntity, toTrustMaterial } from '@sigstore/verify';
import { getTrustedRoot } from '@sigstore/tuf';
const [repo, digest] = process.argv.slice(2);
const accept = 'application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json';
const { token } = await (await fetch(`https://ghcr.io/token?scope=repository:${repo}:pull`)).json();
const get = async (path) => {
  const r = await fetch(`https://ghcr.io/v2/${repo}/${path}`, { headers: { authorization: `Bearer ${token}`, accept } });
  if (!r.ok) { console.log('REGISTRY', r.status, path); process.exit(1); }
  return r.json();
};
const index = await get(`manifests/${digest.replace(':', '-')}`);
const verifier = new Verifier(toTrustMaterial(await getTrustedRoot({ cachePath: '/tmp/tuf' })));
const text = (v) => { const b = Buffer.from(v); return b.subarray(b[1] & 0x80 ? 2 + (b[1] & 0x7f) : 2).toString(); };
const slsa = (m) => m.annotations?.['dev.sigstore.bundle.predicateType'] === 'https://slsa.dev/provenance/v1';
for (const m of index.manifests.filter(slsa)) {
  const json = await get(`blobs/${(await get(`manifests/${m.digest}`)).layers[0].digest}`);
  const bundle = bundleFromJSON(json);
  const { identity } = verifier.verify(toSignedEntity(bundle));
  const oid = Object.fromEntries(identity.oids.map((o) => [o.oid.id.join('.'), o.value]));
  const f = (n) => text(oid[`1.3.6.1.4.1.57264.1.${n}`]);
  const st = JSON.parse(bundle.content.dsseEnvelope.payload.toString());
  console.log('SIGNATURE OK', { subject: st.subject.some((s) => `sha256:${s.digest.sha256}` === digest), signer: identity.subjectAlternativeName, runner: f(11), ref: f(14), ownerId: f(17), trigger: f(20) });
  const bad = structuredClone(json);
  const p = JSON.parse(Buffer.from(bad.dsseEnvelope.payload, 'base64'));
  p.subject[0].digest.sha256 = '0'.repeat(64);
  bad.dsseEnvelope.payload = Buffer.from(JSON.stringify(p)).toString('base64');
  try { verifier.verify(toSignedEntity(bundleFromJSON(bad))); console.log('TAMPERED ACCEPTED'); } catch (e) { console.log('TAMPERED REJECTED', e.code); }
}
```
4. Huella de la imagen de prueba (pública, firmada y ajena):
   T=$(curl -s 'https://ghcr.io/token?scope=repository:renovatebot/renovate:pull' | python3 -c 'import json,sys;print(json.load(sys.stdin)["token"])')
   D=$(curl -sI -H "Authorization: Bearer $T" -H 'Accept: application/vnd.oci.image.index.v1+json' https://ghcr.io/v2/renovatebot/renovate/manifests/latest | tr -d '\r' | awk 'tolower($1)=="docker-content-digest:"{print $2}')
   Si esa imagen no tuviera firma, vale la que se vio el 2026-12-23: sha256:cb475323d907789cc149f251593f6dc3ef8c78f472014efbdd8592d637b11994.
5. En este ordenador: node check.mjs renovatebot/renovate "$D". Esperado:
   SIGNATURE OK { subject: true, signer: 'https://github.com/renovatebot/renovate/.github/workflows/…@refs/heads/main', runner: 'github-hosted', ref: 'refs/heads/main', ownerId: '38656520', trigger: 'push' }
   TAMPERED REJECTED TLOG_BODY_ERROR
6. Lleva firma/ al servidor, a /root/vigia-v3/firma (tar por ssh, como root, legible por todos). El servidor no tiene node: usa la imagen de la API que ya está allí, en un contenedor que se borra:
   IMG=$(docker inspect -f '{{.Image}}' vigia-api-1)
   docker run --rm --entrypoint node --user 65534:65534 --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges --memory 128m --memory-swap 128m -v /root/vigia-v3/firma:/w:ro -w /w "$IMG" check.mjs renovatebot/renovate <huella>
7. En el servidor, además:
   a) Sin cuenta: test ! -e /root/.docker/config.json, y dentro del contenedor ninguna variable que contenga TOKEN.
   b) Sin firma: la misma orden con ariinromeror/vigia-api y su huella (docker inspect -f '{{index .RepoDigests 0}}' "$IMG") → REGISTRY 404 …
   c) Sin red: la misma orden del punto 6 con --network none → falla y no sale «SIGNATURE OK».
   d) Tiempo del punto 6 (time).

CÓMO SE COMPRUEBA
Punto 6: las mismas dos líneas que en este ordenador. 7a, 7b y 7c como se describe. docker ps igual que antes y Vigía sana.

DECISIÓN
- Todo bien: apúntalo en «Resultados de las pruebas del Bloque 1» del mapa, con el tiempo.
- «SIGNATURE OK» no sale en el servidor tras dos intentos, o sale «TAMPERED ACCEPTED»: PARA. No busques otra forma más floja. Dímelo en una frase con el error, y se decide conmigo.

QUÉ HAGO YO
Nada.

CÓMO DESHACER
En el servidor: rm -rf /root/vigia-v3/firma. Hazlo al acabar, y borra también la carpeta temporal de aquí.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "docs: v3 block 1 step 1, attestation checked from the server". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 2 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 2 de 12 — gVisor con HorecaSO

Depende de: Paso 1. Arin: su sí para poner gVisor, y decidir si alguna cifra no cumple. Deshacer: quitar el paquete `runsc`.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 2 de 12: gVisor con HorecaSO.

QUÉ CONSIGUE
Saber con cifras si lo público puede llevar la pared extra (gVisor) en el servidor. De paso, si HorecaSO pasa sus pruebas con PostgreSQL 18.

LEE
- El diseño docs/superpowers/specs/2026-12-22-vigia-v3-instalar-programas-design.md: el párrafo «Una pared más para lo público (gVisor)» de la sección 6 y la sección 14.
- docs/superpowers/plans/2026-12-23-vigia-v3-mapa.md: las filas de gVisor de «Lo que ya se miró».
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» 7.
- ../horecaso/backend/tests/conftest.py líneas 1-60, tests/db_guard.py, scripts/neon_apply.py y scripts/seed_demo_datos.py líneas 1-40. Solo leer: ese repositorio no se toca, ni sus ramas.
Skill: superpowers:executing-plans.

QUÉ HACER
1. Imágenes, en este ordenador (Docker va con sudo). Copia el código a la carpeta temporal sin claves:
   cd ../horecaso/backend && git ls-files -z --cached --others --exclude-standard | tar --null -T - -cf - | tar -xf - -C <temporal>/hso
   Comprueba que no hay ningún .env con valores. Construye hso-app:prueba con su Dockerfile, y hso-test:prueba con este:
```dockerfile
FROM hso-app:prueba
USER root
COPY requirements-dev.txt pytest.ini ./
COPY tests ./tests
COPY scripts ./scripts
COPY sql ./sql
RUN pip install --no-cache-dir -r requirements-dev.txt
USER 10001
```
   (Su .dockerignore excluye tests, scripts y sql: para la segunda, quítalo de la copia temporal.) Apunta de qué commit y rama sale.
2. Llévalas al servidor: guárdalas con docker save en un archivo de la carpeta temporal y después { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat hso.tar; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" docker load'.
3. gVisor. Escribe en la carpeta temporal un solo guion, gvisor-on.sh, con las órdenes de abajo y su vuelta atrás: si falla la comprobación, repone la copia de daemon.json y recarga Docker. Córrelo primero en la máquina de ensayo (con Docker puesto), también con el archivo estropeado a propósito para ver la vuelta atrás. Después enséñame en una frase que añade un programa de Google y una línea a la configuración de Docker, sin cortar nada, y espera mi sí. Antes, en el servidor: copia de /etc/docker/daemon.json y salida de docker ps en /root/vigia-v3/.
   curl -fsSL https://gvisor.dev/archive.key | gpg --dearmor -o /usr/share/keyrings/gvisor-archive-keyring.gpg
   echo "deb [arch=amd64 signed-by=/usr/share/keyrings/gvisor-archive-keyring.gpg] https://storage.googleapis.com/gvisor/releases release main" > /etc/apt/sources.list.d/gvisor.list
   apt-get update -qq && NEEDRESTART_SUSPEND=1 DEBIAN_FRONTEND=noninteractive apt-get install -y runsc
   python3: añade "runtimes": {"runsc": {"path": "/usr/bin/runsc"}} a /etc/docker/daemon.json sin perder lo que ya tiene (ip, log-driver, log-opts).
   dockerd --validate --config-file /etc/docker/daemon.json → «configuration OK». Solo entonces: systemctl reload docker. Nunca restart.
   docker run --rm --runtime runsc --network none postgres@sha256:0115267ab5a509022df9319c77be365cef335adb71556c75f60f5360ee247e71 uname -r → termina en «-gvisor».
   Esa línea tiene que verse: con --runtime io.containerd.runsc.v1 los registros salen vacíos. No uses esa forma.
   Ningún contenedor de Vigía se reinició (docker inspect, StartedAt igual que antes). infra/blindaje/checklist.sh, la línea D3, sigue bien.
4. Red y base de usar y tirar (todo con el prefijo gvt-):
   docker network create --internal --subnet 10.201.60.0/27 gvt-net
   docker run -d --name gvt-db --network gvt-net --ip 10.201.60.5 --memory 256m -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=horecaso_test postgres@sha256:0115267ab5a509022df9319c77be365cef335adb71556c75f60f5360ee247e71
5. Las pruebas de HorecaSO, primero normal y luego con --runtime runsc. Todo lo demás idéntico:
   docker run --rm [--runtime …] --network gvt-net --add-host db:10.201.60.5 --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges --pids-limit 100 --memory 384m --memory-swap 384m -e TEST_DATABASE_URL=postgresql://postgres@db:5432/horecaso_test -e HORECASO_TEST_DB_HOSTS=db hso-test:prueba python -m pytest -q -p no:cacheprovider
   Esperado: el mismo número de «passed» en las dos y 0 «failed». Si falla igual en las dos, es de PostgreSQL 18: apúntalo para el Bloque 2 y sigue.
6. Velocidad. Base nueva «horeca» en gvt-db; prepárala con hso-test:prueba (python scripts/neon_apply.py y python scripts/seed_demo_datos.py --confirmar-remoto, con DATABASE_URL). Arranca dos hso-app:prueba con los límites y el --add-host del punto 5 en 10.201.60.11 (normal) y 10.201.60.12 (gVisor), con DATABASE_URL, SECRET_KEY_AUTH al azar, DEMO_MODE=true, GROQ_API_KEY vacío y CLIENT_IP_HEADER=CF-Connecting-IP.
   Mide desde un contenedor hso-test:prueba en gvt-net con un guion de Python (urllib): 5 tandas alternadas de 100 peticiones por ruta y versión, con una CF-Connecting-IP distinta cada 40 peticiones para no topar con su freno. Rutas: la entrada de demo y cuatro lecturas de las pantallas más usadas con esa sesión (busca las rutas con el agente lector en ../horecaso/backend/routers). Da p50 y p95 de cada una.
7. Memoria: docker stats --no-stream de las dos en reposo y tras la medida. Tope: un contenedor con gVisor, --memory 64m --memory-swap 64m, que reserve 300 MB en Python → docker inspect da exit=137 y oom=true.

CÓMO SE COMPRUEBA
Tabla con: pruebas (normal y gVisor), p50 y p95 por ruta y su relación, memoria en reposo, tope. En la máquina de ensayo se vio 30 MB frente a 11 MB y 2,7 veces en una respuesta vacía (1,82 y 0,68 ms, 1.000 peticiones): por eso se mide con rutas reales. docker logs de la de gVisor enseña sus líneas.

DECISIÓN (las tres cosas a la vez)
- Mismas pruebas en verde, tope respetado y p50 y p95 por debajo del doble en las cinco rutas: gVisor se usa en lo público. Déjalo puesto.
- Si alguna no se cumple: PARA, dame la tabla en palabras simples y decido yo. No cambies el criterio.
Escríbelo en «Resultados de las pruebas del Bloque 1» del mapa: las dos filas que faltan.

QUÉ HAGO YO
Decir sí a poner gVisor. Decidir si alguna cifra no cumple.

CÓMO DESHACER
Al acabar, siempre: borra contenedores y red gvt-, las imágenes hso-*:prueba aquí y allí, y la copia temporal. Para quitar gVisor: repón la copia de daemon.json, systemctl reload docker, apt-get purge -y runsc; rm /etc/apt/sources.list.d/gvisor.list /usr/share/keyrings/gvisor-archive-keyring.gpg; apt-get update.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

MÁQUINA DE ENSAYO (carpeta y llave propias; necesita 4 GB libres; con ella encendida no se corren pruebas pesadas)
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-v3" VIGIA_VM_KEY="$HOME/.cache/vigia-vm-v3/key.pub"; mkdir -p "$VIGIA_VM_DIR"
[ -f "$VIGIA_VM_DIR/key" ] || ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
[ -S "$VIGIA_VM_DIR/agent.sock" ] || { ssh-agent -a "$VIGIA_VM_DIR/agent.sock" >/dev/null; SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" ssh-add -q "$VIGIA_VM_DIR/key"; }
vm() { SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" tools/vm/start-test-vm.sh "$@"; }   # vm --fresh · vm ssh 'sudo bash -s' < guion.sh · vm stop
Al acabar el paso: vm stop.

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "docs: v3 block 1 step 2, gVisor measured with HorecaSO". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 3 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 3 de 12 — Docker al día y solo

Depende de: Paso 1. Arin: su sí; el panel se corta alrededor de un minuto. Deshacer: el propio guion vuelve atrás si algo no arranca.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 3 de 12: Docker al día y solo.

QUÉ CONSIGUE
Docker al día, y que siga al día sin que nadie se acuerde. Es la pieza que sostiene la jaula. Además, el usuario del servidor fuera del grupo lxd.

LEE
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» 8 y 12, «Global Constraints».
- infra/host/repairs/install-repairs.sh (modelo de instalador), infra/install/tests/repairs-host.bats líneas 1-50, infra/install/tests/helper.bash, infra/install/tests/stubs/docker y stubs/systemctl.
- infra/install/lib/uninstall.sh líneas 7-11. tools/vm/start-test-vm.sh. infra/blindaje/checklist.sh línea 112 y alrededores.
Skill: superpowers:test-driven-development.

ARCHIVOS
Crea infra/host/programs/docker-update.sh, vigia-docker-update.service, vigia-docker-update.timer, install-programs.sh; infra/install/tests/programs-docker-update.bats y los falsos que falten en stubs/ (apt-get, apt-cache, dpkg-query); tools/vm/server-like.sh.
Cambia infra/install/lib/uninstall.sh (listas de las líneas 7-11), infra/blindaje/checklist.sh y CHECKLIST.md (el usuario no está en lxd ni en docker), docs/seguridad/modelo-amenazas.md línea 92.

QUÉ HACE docker-update.sh (en inglés, menos de 200 líneas; errores por stderr con el prefijo <3>, para que Vigía abra un problema)
- Paquetes, solo los que estén instalados: docker-ce docker-ce-cli docker-ce-rootless-extras containerd.io docker-buildx-plugin docker-compose-plugin.
- Espera hasta 20 min si vigia-backup.service está en marcha o si hay algún contenedor en marcha sin política de reinicio (RestartPolicy «no»: es un trabajo a medias); si sigue, DOCKER_UPDATE_BUSY y código 1. Si existe /run/systemd/shutdown/scheduled, lo mismo.
- apt-get update. Sin versión nueva: DOCKER_UPDATE_NONE, código 0. Si docker-ce o containerd.io cambian de versión grande: DOCKER_UPDATE_MAJOR, no toca nada, código 0 y aviso <3>.
- Apunta versiones y contenedores en marcha. Actualiza con --only-upgrade, -o DPkg::Lock::Timeout=300, NEEDRESTART_SUSPEND=1 y DEBIAN_FRONTEND=noninteractive.
- Hasta 180 s: los mismos contenedores en marcha y ninguno unhealthy o starting. Bien: DOCKER_UPDATE_DONE <antes> -> <después>.
- Si no: vuelve a las versiones apuntadas (--allow-downgrades), espera otra vez, DOCKER_UPDATE_ROLLED_BACK con los que faltan, código 1.
- Variables para pruebas: VIGIA_EUID, VIGIA_WAIT_S, VIGIA_RUN_DIR.
Servicio: oneshot, root, TimeoutStartSec=45min. Reloj: OnCalendar=*-*-* 04:40:00, Persistent=false.
install-programs.sh: como install-repairs.sh, con VIGIA_EUID, VIGIA_SYSTEMD_DIR y VIGIA_HOST_LIB_DIR; copia a /usr/local/lib/vigia y enciende el reloj. Los Pasos 5, 8 y 9 lo amplían.

PRUEBAS PRIMERO (bats; en rojo antes de escribir el guion)
"nothing new changes nothing" · "a new patch version is installed and reported" · "a new major version is left for the owner" · "it waits for the backup and gives up as busy" · "a running container with no restart policy is a job in progress" · "a scheduled reboot stops it" · "a container that does not come back brings the old version back" · "an unhealthy container counts as not back" · "it only touches packages that are installed" · "uninstall removes the docker update pieces".
bats infra/install/tests/programs-docker-update.bats infra/install/tests/uninstall.bats → todo ok.
shellcheck -x infra/host/*/*.sh infra/install/lib/*.sh infra/install/tests/stubs/* tools/vm/*.sh → sin salida.

EN LA MÁQUINA DE ENSAYO
tools/vm/server-like.sh (se corre dentro, idempotente) la deja parecida al servidor: Docker del repositorio oficial en la penúltima versión (apt-cache madison docker-ce), ufw con la entrada cerrada menos ssh, la cadena ts-forward con «-o tailscale0 -j ACCEPT» puesta la primera de FORWARD y un tailscale0 hecho con un par veth: el otro extremo, en un espacio de red «tsdev» con 100.64.0.99 y un servidor web de prueba.
a) Tres contenedores con --restart unless-stopped, uno con healthcheck. Corre docker-update.sh → DOCKER_UPDATE_DONE, versión nueva y los tres en marcha.
b) Vuelve a la penúltima versión y añade uno con --restart unless-stopped cuyo healthcheck busque un archivo de su /tmp (tmpfs) que creas a mano: al reiniciarse, ya no está y queda unhealthy → DOCKER_UPDATE_ROLLED_BACK, código 1, versión antigua otra vez.
c) Uno sin --restart en marcha y VIGIA_WAIT_S corto → DOCKER_UPDATE_BUSY y nada cambia.

EN EL SERVIDOR
1. Copia: versiones y docker ps en /root/vigia-v3/docker-antes.txt; systemctl start vigia-backup.service y espera a que acabe bien.
2. Enséñame de qué versión a cuál va y que el panel se corta un minuto. Espera mi sí.
3. Copia infra/host/programs a /root/vigia-v3/programs, corre bash docker-update.sh y después install-programs.sh.
4. gpasswd -d <usuario del servidor> lxd. Una sesión ssh nueva: id -nG no enseña lxd ni docker.

CÓMO SE COMPRUEBA
docker version da la nueva (el 2026-12-23 era 29.10.2). Los seis contenedores de Vigía en marcha, y sanos los que tienen prueba de salud; la salud de la API, 200 (orden en la nota final de «CONTINUAR AQUÍ»). iptables -S DOCKER-USER igual que antes. systemctl list-timers enseña vigia-docker-update a las 04:40 UTC. Sin problemas reales nuevos en el panel.

QUÉ HAGO YO
Decir sí al cambio de Docker.

CÓMO DESHACER
apt-get install -y --allow-downgrades con las versiones de docker-antes.txt; systemctl disable --now vigia-docker-update.timer; gpasswd -a <usuario> lxd.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

MÁQUINA DE ENSAYO (carpeta y llave propias; necesita 4 GB libres; con ella encendida no se corren pruebas pesadas)
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-v3" VIGIA_VM_KEY="$HOME/.cache/vigia-vm-v3/key.pub"; mkdir -p "$VIGIA_VM_DIR"
[ -f "$VIGIA_VM_DIR/key" ] || ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
[ -S "$VIGIA_VM_DIR/agent.sock" ] || { ssh-agent -a "$VIGIA_VM_DIR/agent.sock" >/dev/null; SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" ssh-add -q "$VIGIA_VM_DIR/key"; }
vm() { SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" tools/vm/start-test-vm.sh "$@"; }   # vm --fresh · vm ssh 'sudo bash -s' < guion.sh · vm stop
Al acabar el paso: vm stop.

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "feat(host): nightly docker updates with a way back (v3 block 1 step 3)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 4 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 4 de 12 — disco aparte

Depende de: Paso 3 (usa `server-like.sh`). Arin: su sí. Deshacer: con el disco vacío, quitarlo no pierde nada.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 4 de 12: disco aparte.

QUÉ CONSIGUE
40 GB solo para las bases de los programas. Si un extraño llena una demo, el disco de Vigía no se entera.

LEE
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» 9 y «Global Constraints».
- infra/host/programs/install-programs.sh, infra/install/tests/programs-docker-update.bats y tools/vm/server-like.sh (del Paso 3). tools/vm/start-test-vm.sh, funciones make_disk y cmd_start.
Skill: superpowers:test-driven-development.

ARCHIVOS
Crea infra/host/programs/disk.sh, infra/install/tests/programs-disk.bats y los falsos vgs, lvs, lvcreate, lvremove, blkid, mkfs.ext4, findmnt, mount y umount en stubs/.
Cambia tools/vm/start-test-vm.sh (VIGIA_VM_DATA_GB=60 añade un segundo disco con serial=vigiadata), tools/vm/README.md, tools/vm/server-like.sh (si existe /dev/disk/by-id/virtio-vigiadata, crea ahí el grupo «ubuntu-vg») e install-programs.sh (copia disk.sh; no lo ejecuta).

QUÉ HACE disk.sh plan | create | check
- Fijos: volumen vigia-programs, 40 GB, ext4, montado en /var/lib/vigia-programs, dueño root, permisos 0711. El grupo se saca del disco de / (findmnt y lvs); en pruebas y en la máquina de ensayo, con VIGIA_VG.
- plan: enseña grupo, libre y lo que haría. No cambia nada.
- create: exige root, 50 GB libres en el grupo (40 y 10 de margen), que el volumen no exista y que la carpeta esté vacía. Guarda /etc/fstab.vigia-bak-programs. lvcreate; mkfs.ext4 solo si blkid no ve nada dentro; una línea en fstab:
  /dev/<grupo>/vigia-programs /var/lib/vigia-programs ext4 defaults,nofail,nodev,nosuid,noexec,x-systemd.device-timeout=30s,x-systemd.before=docker.service 0 2
  systemctl daemon-reload, findmnt --verify, mount y check. Si algo falla después de lvcreate, deshace solo lo que creó en esa misma vez y repone fstab: DISK_CREATE_FAILED.
- Si ya está bien puesto, create dice PROGRAMS_DISK_OK y no toca nada. Si el volumen existe con otro contenido, DISK_NOT_EMPTY: nunca se da formato a algo con datos.
- check: montado desde ese volumen, con nodev, nosuid y noexec, y 39 GB o más → PROGRAMS_DISK_OK. Si no, PROGRAMS_DISK_MISSING y código 1.

PRUEBAS PRIMERO (bats, en rojo antes)
"plan changes nothing" · "create refuses with less than 50 GB free" · "create never formats a volume that has data" · "create twice is the same as once" · "a failure after lvcreate leaves fstab and the group as they were" · "the fstab line has nofail and noexec" · "check fails when the folder is not a mount" · "check fails when an option is missing".
bats infra/install/tests/programs-disk.bats → todo ok. shellcheck -x como en el Paso 3 → sin salida.

EN LA MÁQUINA DE ENSAYO (VIGIA_VM_DATA_GB=60 vm --fresh, y server-like.sh)
a) plan, create, check → PROGRAMS_DISK_OK. create otra vez → igual.
b) Reinicia → check sigue en PROGRAMS_DISK_OK.
c) fallocate de 38 GB dentro del disco nuevo → lleno; df -h / no cambia y docker run sigue funcionando. Borra ese archivo.
d) Cambia el nombre del volumen (lvrename) y reinicia → la máquina arranca, responde por ssh en menos de 3 minutos y check da PROGRAMS_DISK_MISSING. Devuélvele el nombre.
Si d) no arranca, para: en el servidor no se hace.

EN EL SERVIDOR
1. vgs, lvs, df -h y copia de /etc/fstab en /root/vigia-v3/fstab.antes.
2. disk.sh plan. Enséñame en una frase lo que hará. Espera mi sí.
3. disk.sh create y disk.sh check.
4. install-programs.sh, para dejar disk.sh en su sitio.
No se reinicia aquí: se ve en el Paso 11.

CÓMO SE COMPRUEBA
PROGRAMS_DISK_OK. df -h / igual que antes. lsblk enseña los dos volúmenes. findmnt --verify sin errores. Vigía sana.

QUÉ HAGO YO
Decir sí a crear el disco.

CÓMO DESHACER
umount /var/lib/vigia-programs; cp /root/vigia-v3/fstab.antes /etc/fstab; systemctl daemon-reload; lvremove ubuntu-vg/vigia-programs. Esto último borra lo que haya dentro: pídeme el sí.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

MÁQUINA DE ENSAYO (carpeta y llave propias; necesita 4 GB libres; con ella encendida no se corren pruebas pesadas)
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-v3" VIGIA_VM_KEY="$HOME/.cache/vigia-vm-v3/key.pub"; mkdir -p "$VIGIA_VM_DIR"
[ -f "$VIGIA_VM_DIR/key" ] || ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
[ -S "$VIGIA_VM_DIR/agent.sock" ] || { ssh-agent -a "$VIGIA_VM_DIR/agent.sock" >/dev/null; SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" ssh-add -q "$VIGIA_VM_DIR/key"; }
vm() { SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" tools/vm/start-test-vm.sh "$@"; }   # vm --fresh · vm ssh 'sudo bash -s' < guion.sh · vm stop
Al acabar el paso: vm stop.

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "feat(host): separate 40 GB disk for program databases (v3 block 1 step 4)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 5 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 5 de 12 — redes y cortafuegos

Depende de: Paso 3. Arin: su sí. Deshacer: una orden quita la tabla; a los 10 minutos se quita sola si no se confirma.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 5 de 12: redes y cortafuegos.

QUÉ CONSIGUE
Las paredes de red de los programas, puestas antes de que exista ninguno: no llegan a Vigía, al servidor, al router, a la casa ni a Tailscale.

LEE
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» 4, 5 y 6.
- El diseño, sección 6, «La jaula de cada programa», lo de redes.
- infra/blindaje/10-firewall.sh (cómo está hoy y cómo programa la vuelta atrás; no se cambia) y docs/adr/0002-caddy-host-network.md (formato de ADR).
- infra/host/programs/install-programs.sh y tools/vm/server-like.sh.
Skill: superpowers:test-driven-development.

ARCHIVOS
Crea infra/host/programs/programs.nft, firewall-apply.sh, firewall-check.sh, vigia-programs-firewall.service; infra/install/tests/programs-firewall.bats y los falsos nft, unshare y systemd-run; tools/vm/firewall-probe.sh; docs/adr/0023-program-firewall.md.
Cambia install-programs.sh e infra/install/lib/uninstall.sh.

programs.nft, tal cual (corregido y probado el 2026-12-29), con un comentario arriba que explique los rangos:
```
table bridge vigia_programs
delete table bridge vigia_programs
table bridge vigia_programs {
  chain forward {
    type filter hook forward priority filter; policy accept;
    meta ibrname "vg*" meta mark set meta mark or 0x01000000
  }
}
table inet vigia_programs
delete table inet vigia_programs
table inet vigia_programs {
  set private4 { type ipv4_addr; flags interval; elements = { 0.0.0.0/8, 10.0.0.0/8, 100.64.0.0/10, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12, 192.168.0.0/16, 224.0.0.0/3 } }
  set resolvers4 { type ipv4_addr; elements = { 1.1.1.1, 9.9.9.9 } }
  chain forward {
    type filter hook forward priority mangle; policy accept;
    ct state established,related accept
    iifname "vg*" oifname "vg*" meta mark and 0x01000000 == 0x01000000 accept
    ip daddr 10.201.0.0/16 counter drop
    ip saddr 10.201.64.0/18 goto internet
    ip saddr 10.201.0.0/16 counter drop
    iifname "vg*" counter drop
  }
  chain internet {
    oifname "tailscale0" counter drop
    ip daddr @private4 counter drop
    tcp dport { 80, 443, 5432 } accept
    ip daddr @resolvers4 meta l4proto { tcp, udp } th dport 53 accept
    counter drop
  }
  chain input {
    type filter hook input priority mangle; policy accept;
    ct state established,related accept
    ip saddr 10.201.0.0/16 counter drop
    iifname "vg*" counter drop
  }
}
```
firewall-check.sh: compara las dos tablas puestas (`nft -s list table inet vigia_programs` y `... table bridge vigia_programs`) con las que da el mismo archivo en una red vacía (`unshare -n`). Igual: FIREWALL_OK. Distinto o ausente: FIREWALL_RULES_MISSING y código 1. Si la comparación no se puede hacer, también código 1.
firewall-apply.sh:
- Sin opciones: se niega si alguna ruta del servidor ya usa 10.201.0.0/16 (FIREWALL_RANGE_IN_USE) o si nft -c rechaza el archivo; lo carga y corre firewall-check.sh.
- --trial: programa antes `systemd-run --on-active=10min --unit=vigia-programs-firewall-rollback nft delete table inet vigia_programs ';' delete table bridge vigia_programs` y luego lo carga.
- --confirm: corre el check y, si está bien, para ese reloj y enciende el servicio.
Servicio: oneshot, RemainAfterExit=yes, Before=docker.service, ExecStart= nft -f del archivo instalado, ExecStartPost= firewall-check.sh, WantedBy=multi-user.target. Sin ExecStop: pararlo no quita las paredes.

PRUEBAS PRIMERO (bats, en rojo antes)
"check is ok when the live table is the file" · "check fails when one rule is gone" · "check fails when the table is gone" · "check fails when it cannot compare" · "apply refuses a range already in use" · "apply refuses a file nft rejects and changes nothing" · "trial schedules the way back before loading" · "confirm does not stop the way back if the check fails" · "uninstall removes the unit and says the table goes at the next restart".
bats infra/install/tests/programs-firewall.bats → todo ok. shellcheck -x → sin salida.

EN LA MÁQUINA DE ENSAYO (server-like.sh)
tools/vm/firewall-probe.sh crea dos redes, corre las pruebas en paralelo desde un contenedor de cada una y borra lo que creó:
  cerrada: --internal, 10.201.0.0/27, opciones com.docker.network.bridge.name=vgc-a y com.docker.network.bridge.gateway_mode_ipv4=isolated
  abierta: 10.201.64.0/27, com.docker.network.bridge.name=vgo-a, contenedor con --dns 1.1.1.1
Esperado con la tabla puesta:
  | destino | cerrada | abierta |
  | otro contenedor de su red | OPEN | OPEN |
  | contenedor de la otra red | blocked | blocked |
  | el servidor (su puerta de red y 100.64.0.10) | blocked | blocked |
  | aparato de Tailscale 100.64.0.99:80 | blocked | blocked |
  | 1.1.1.1:443 | blocked | OPEN |
  | github.com:22 por su IP | blocked | blocked |
  | nombre example.com | blocked | OPEN |
  | IPv6 2606:4700:4700::1111:443 | blocked | blocked |
Repite la tabla tras `ufw reload`, tras `systemctl restart docker` y tras reiniciar la máquina: igual. Desde un contenedor de la red normal de Docker, los de programas salen blocked. Quita una regla a mano → firewall-check.sh da FIREWALL_RULES_MISSING. Prueba --trial con 1 minuto (VIGIA_TRIAL_MIN=1) sin confirmar → la tabla desaparece sola.

EN EL SERVIDOR
1. Guarda en /root/vigia-v3/: nft list ruleset, iptables-save e ip6tables-save.
2. Enséñame en una frase qué corta y que solo afecta a los programas, que aún no existen. Espera mi sí.
3. install-programs.sh y firewall-apply.sh --trial. Abre una sesión ssh nueva y mira la salud de Vigía. Después --confirm.
4. La misma prueba con dos redes temporales y destinos reales: API 172.30.0.10:3000, portero 172.30.0.20:4000, base de Vigía, panel por Tailscale 443, router 53 y 80, un aparato de la casa y este ordenador por Tailscale. No escribas ninguna dirección en la bitácora. Todo blocked. Mira los contadores de `nft list table inet vigia_programs` antes y después: suben, así se ve que corta la tabla y no la casualidad.
5. Borra redes y contenedores de prueba.

CÓMO SE COMPRUEBA
FIREWALL_OK. Las dos tablas como arriba. Vigía sana y el worker sigue leyendo webs. El servicio, enabled. iptables-save igual que antes, salvo contadores.

ADR 0023 (inglés): por qué tabla propia (ts-forward acepta antes que DOCKER-USER; aguanta recargas y un cambio de cortafuegos de Docker), los rangos y qué no cubre: dos contenedores de la misma red se ven entre sí.
Los contenedores de la propia Vigía pueden intentar llegar a la red de Tailscale: ya está apuntado en docs/IDEAS.md y aquí no se toca.

QUÉ HAGO YO
Decir sí a poner la tabla.

CÓMO DESHACER
nft 'delete table inet vigia_programs; delete table bridge vigia_programs'; systemctl disable vigia-programs-firewall.service.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

MÁQUINA DE ENSAYO (carpeta y llave propias; necesita 4 GB libres; con ella encendida no se corren pruebas pesadas)
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-v3" VIGIA_VM_KEY="$HOME/.cache/vigia-vm-v3/key.pub"; mkdir -p "$VIGIA_VM_DIR"
[ -f "$VIGIA_VM_DIR/key" ] || ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
[ -S "$VIGIA_VM_DIR/agent.sock" ] || { ssh-agent -a "$VIGIA_VM_DIR/agent.sock" >/dev/null; SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" ssh-add -q "$VIGIA_VM_DIR/key"; }
vm() { SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" tools/vm/start-test-vm.sh "$@"; }   # vm --fresh · vm ssh 'sudo bash -s' < guion.sh · vm stop
Al acabar el paso: vm stop.

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "feat(host): firewall table for the programs network range (v3 block 1 step 5)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 6 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 6 de 12 — instalador (1), la petición y el código

Depende de: Paso 1. Solo código: el servidor no se toca. Arin: nada. Deshacer: `git reset --hard` al commit del paso anterior.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 6 de 12: instalador (1), la petición y el código.

QUÉ CONSIGUE
La primera mitad del instalador: solo entiende siete trabajos y no hace caso a nadie sin su propio código, que la API nunca ve.

LEE
- El diseño, sección 6: hasta «Reglas que el instalador comprueba por su cuenta», incluida.
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» 10, 11 y 12.
- apps/backup/package.json, tsconfig.json y vitest.config.ts (modelo de paquete); apps/api/src/auth/totp.ts y totp.test.ts; apps/api/src/security/crypto.ts (modelo de reexportar); packages/shared/package.json.
Skill: superpowers:test-driven-development.

ARCHIVOS
Mueve apps/api/src/auth/totp.ts y su prueba a packages/shared/src/totp/ con un index.ts; export "./totp" en packages/shared/package.json y otpauth 9.6.0 en sus dependencias; el de la API queda en: export * from '@vigia/shared/totp';
Crea apps/installer/ (nombre @vigia/installer, zod 4.6.7 y @vigia/shared): package.json, tsconfig.json, vitest.config.ts y en src/:
  errors.ts · main.ts · run-job.ts · answer.ts
  request/request-schema.ts · request/read-request.ts
  config/programs-conf.ts · host/host-facts.ts
  code/code-state.ts · code/check-code.ts
con su .test.ts al lado de cada uno.

CONTRATOS
```ts
// errors.ts
export const INSTALLER_ERRORS = ['REQUEST_TOO_LARGE','REQUEST_NOT_JSON','REQUEST_INVALID','CONF_INVALID','CODE_NOT_ENROLLED','CODE_STATE_UNREADABLE','CODE_LOCKED','CODE_WRONG','FIREWALL_RULES_MISSING','PROGRAMS_DISK_MISSING','DISK_FULL','OWNER_NOT_ALLOWED','REGISTRY_UNAVAILABLE','ATTESTATION_MISSING','ATTESTATION_ROOT_UNAVAILABLE','ATTESTATION_INVALID','ATTESTATION_WRONG_SUBJECT','ATTESTATION_WRONG_OWNER','ATTESTATION_WRONG_REPOSITORY','ATTESTATION_WRONG_WORKFLOW','ATTESTATION_WRONG_REF','ATTESTATION_WRONG_RUNNER','ATTESTATION_WRONG_TRIGGER','NOT_READY','UNEXPECTED'] as const;
export type InstallerErrorCode = (typeof INSTALLER_ERRORS)[number];
export class InstallerError extends Error { constructor(readonly code: InstallerErrorCode, readonly extra: { triesLeft?: number; lockedUntil?: string } = {}) }
// answer.ts — una sola línea JSON por stdout. Nunca lleva lo que se pidió.
export type Answer = { ok: true; requestId: string } | { ok: false; error: InstallerErrorCode; triesLeft?: number; lockedUntil?: string };
// request/request-schema.ts
export const MAX_REQUEST_BYTES = 16_384;
export const JOBS = ['install','update','rollback','configure','remove','restore','close-public'] as const;
export const InstallerRequest: z.ZodDiscriminatedUnion   // por «job»; cada rama z.strictObject
export type InstallerRequest = z.infer<typeof InstallerRequest>;
// request/read-request.ts
export function parseRequest(bytes: Buffer): InstallerRequest;
// config/programs-conf.ts
export interface ProgramsConf { ownerLogin: string; ownerId: string; memoryTotalMb: number; memoryKeepFreeMb: number; diskKeepFreeGb: number }
export function readProgramsConf(path: string, expectedUid?: number): ProgramsConf;
// host/host-facts.ts
export interface HostFacts { firewall: boolean; disk: boolean; freeGb: number }
export function readHostFacts(env: NodeJS.ProcessEnv): HostFacts;   // VIGIA_HOST_FIREWALL=ok, VIGIA_HOST_DISK=ok, VIGIA_HOST_FREE_GB=82
// code/code-state.ts
export interface CodeState { version: 1; confirmed: boolean; lastStep: number | null; failures: number; lockedUntil: number | null }
export function readCodeState(path: string): CodeState;
export function writeCodeState(path: string, state: CodeState): void;   // temporal + fsync + rename, 0600
// code/check-code.ts
export const MAX_FAILURES = 5; export const LOCK_MS = 15 * 60_000;
export function checkCode(input: { code: string | undefined; now: number; keyPath: string; statePath: string }): void;
// run-job.ts
export interface JobDeps { now: () => number; conf: () => ProgramsConf; facts: HostFacts; keyPath: string; statePath: string; checkDelivery: (r: { repository: string; digest: string }, conf: ProgramsConf) => Promise<void> }
export async function runJob(bytes: Buffer, deps: JobDeps): Promise<Answer>;
```
Campos: todos llevan job y requestId (uuid). Con código de 6 cifras, todos menos close-public.
  install: repository (dueño/nombre), delivery (sha256: y 64 hexadecimales en minúscula), id (^[a-z][a-z0-9-]{0,30}[a-z0-9]$), visibility (private | public), settings (como mucho 40; nombre ^[A-Z][A-Z0-9_]{0,63}$; valor de 4.096 caracteres como mucho, sin controles, saltos de línea, U+0085, U+2028 ni U+2029), externalDatabase (booleano, por defecto falso)
  update: id, delivery, databaseChangedOutside (booleano, por defecto falso)
  rollback: id, acceptDataLoss (booleano, por defecto falso)
  configure: id y al menos uno de visibility, settings, nightlyReset
  remove: id · restore: id · close-public: nada más
El código ausente no es REQUEST_INVALID: es CODE_WRONG y cuenta como fallo.
Orden en runJob: tamaño y JSON → esquema → si es close-public, salta a NOT_READY → programs.conf → código → cortafuegos → disco → espacio (más de diskKeepFreeGb) → dueño (en install, ownerLogin sin distinguir mayúsculas) → checkDelivery si hay entrega → NOT_READY. Lo inesperado: UNEXPECTED, sin detalle en la respuesta y con el nombre del error por stderr.
checkCode: sin clave o sin confirmar, CODE_NOT_ENROLLED. Estado ilegible, CODE_STATE_UNREADABLE. Bloqueado, CODE_LOCKED con la hora. Si el bloqueo caducó, fallos a 0. Después **apunta el fallo antes de comparar** (al quinto, también lockedUntil; ese quinto, si es malo, contesta ya CODE_LOCKED), compara con checkTotp de @vigia/shared/totp y, si es bueno, guarda lastStep y fallos a 0. Al bloquear, una línea «<3>INSTALLER_CODE_LOCKED» por stderr.
programs.conf: líneas CLAVE=valor y comentarios con #. OWNER_LOGIN y OWNER_ID (solo cifras) obligatorias; MEMORY_TOTAL_MB=1800, MEMORY_KEEP_FREE_MB=400 y DISK_KEEP_FREE_GB=10 por defecto. Clave desconocida, repetida, dueño del archivo que no sea root o archivo que otros puedan escribir: CONF_INVALID.

PRUEBAS PRIMERO (en rojo antes de cada archivo)
request: "a request of 16385 bytes is refused before parsing" · "an unknown job is refused" · "an extra field is refused in every job" · "an image, a command or a compose file has nowhere to go" · "a setting with a line break or a control character is refused" · "a digest that is a tag is refused" · "close-public needs no code".
código: "a good code passes once" · "the same code again is refused and counts" · "a missing code counts as a failure" · "a code from two steps ago is refused" · "the fifth failure locks for 15 minutes" · "a good code does not open a lock" · "the lock is still there with a new process" · "the failure is written before comparing" · "a used code stays used when the clock goes back" · "an unreadable state refuses everything" · "a key that is not confirmed does not count".
hechos y orden: "a missing host fact counts as bad" · "without firewall rules the job stops" · "without the disk the job stops" · "with 10 GB free the job stops" · "close-public passes without firewall, disk or code" · "a wrong code never reaches the registry" · "another owner is refused" · "the answer never repeats the code or a setting".
conf: "an unknown key is refused" · "a file others can write is refused" · "an owner without its number is refused".

CÓMO SE COMPRUEBA
pnpm install (el lockfile cambia: revisa que solo entran los paquetes de arriba).
pnpm --filter @vigia/installer test --maxWorkers=2 → todo en verde, cobertura de 80 % o más.
pnpm --filter @vigia/api test src/auth src/setup --maxWorkers=2 → igual que antes de mover el archivo.
pnpm --filter @vigia/shared typecheck, pnpm typecheck y NODE_OPTIONS=--max-old-space-size=5120 pnpm lint → sin errores.
echo '{"job":"close-public","requestId":"<uuid>"}' | node apps/installer/src/main.ts → {"ok":false,"error":"NOT_READY"}

QUÉ HAGO YO
Nada.

CÓMO DESHACER
git reset --hard <commit del Paso 5>.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "feat(installer): closed requests and its own 6-digit code (v3 block 1 step 6)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 7 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 7 de 12 — instalador (2), el dueño y la firma

Depende de: Pasos 1 y 6. Solo código: el servidor no se toca. Arin: nada. Deshacer: `git reset --hard` al commit del paso anterior.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 7 de 12: instalador (2), el dueño y la firma.

QUÉ CONSIGUE
Las reglas 1, 2 y 3 del diseño: solo programas de Arin, firmados por el flujo de Vigía desde main en máquinas de GitHub, y por huella exacta. No hay forma de saltárselo.

LEE
- El diseño, sección 6, «Reglas que el instalador comprueba por su cuenta», 1 a 3.
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» 1, 2 y 3; y el Paso 1, el guion check.mjs (es el camino ya probado).
- apps/installer/src/errors.ts, run-job.ts y main.ts.
Skill: superpowers:test-driven-development.

ARCHIVOS (en apps/installer/src/)
  registry/delivery-ref.ts · registry/registry-client.ts
  attestation/fetch-bundles.ts · attestation/verify-bundle.ts · attestation/signer-policy.ts · attestation/check-delivery.ts
  attestation/fixtures/vigia-v2.0.1.json · attestation/fixtures/trusted-root.json
con su .test.ts al lado. Dependencias nuevas, versión exacta: @sigstore/verify 4.1.5, @sigstore/bundle 5.0.1, @sigstore/tuf 5.0.2, @sigstore/protobuf-specs 0.5.2. pnpm audit --audit-level high → sin avisos.

FIRMAS REALES PARA LAS PRUEBAS (públicas, sin cuenta)
- vigia-v2.0.1.json: el campo attestations[0].bundle de https://api.github.com/repos/ariinromeror/vigia/attestations/sha256:9d81b5a24dcac87b5334ea7634617ac8ad99c0b76190f3cc9aab96074c7cefaf (el paquete publicado de v2.0.1). Sus datos: flujo …/vigia/.github/workflows/release.yml@refs/tags/v2.0.1, rama refs/tags/v2.0.1, dueño 208356562, github-hosted, push.
- trusted-root.json: lo que devuelve getTrustedRoot(), en JSON, para que las pruebas no usen internet.

CONTRATOS
```ts
// registry/delivery-ref.ts
export interface DeliveryRef { owner: string; repo: string; digest: string }          // repo en minúsculas para el registro
export function deliveryRef(repository: string, digest: string): DeliveryRef;          // solo huella; nunca etiqueta
// registry/registry-client.ts — solo ghcr.io, sin cuenta, 20 s por petición, 1 MB por respuesta
export interface RegistryClient { json(ref: DeliveryRef, path: string): Promise<unknown>; blob(ref: DeliveryRef, digest: string): Promise<Buffer> }
export function createRegistryClient(fetchFn?: typeof fetch): RegistryClient;           // blob comprueba que el contenido da esa huella
// attestation/fetch-bundles.ts — etiqueta sha256-<hex>, solo provenance v1, 20 como mucho
export function fetchBundles(client: RegistryClient, ref: DeliveryRef): Promise<unknown[]>;
// attestation/verify-bundle.ts
export interface SignedIdentity { signer: string; issuer: string; runner: string; repository: string; ref: string; ownerId: string; trigger: string; subjects: string[] }
export function verifyBundle(json: unknown, trust: TrustMaterial): SignedIdentity;     // criptografía; ATTESTATION_INVALID si no cuadra
// attestation/signer-policy.ts
export const DELIVERY_SIGNER = /^https:\/\/github\.com\/ariinromeror\/vigia\/\.github\/workflows\/program-delivery\.yml@refs\/tags\/delivery-v\d+\.\d+\.\d+$/;
export const ALLOWED_TRIGGERS = ['push', 'schedule', 'workflow_dispatch'] as const;
export function assertSigner(id: SignedIdentity, want: { ref: DeliveryRef; ownerId: string }): void;
// attestation/check-delivery.ts — lo que main.ts pasa a runJob
export function createDeliveryCheck(deps: { client: RegistryClient; loadTrust: () => Promise<TrustMaterial> }): JobDeps['checkDelivery'];
```
- Los datos salen de los OID 1.3.6.1.4.1.57264.1.x del certificado: 8 emisor, 11 máquina, 12 repositorio, 14 rama, 17 número del dueño, 20 disparo. Son textos DER: la longitud puede ocupar más de un byte (función text de check.mjs). Un dato que falta: ATTESTATION_INVALID.
- Orden en assertSigner, cada uno con su error: emisor (https://token.actions.githubusercontent.com) → huella entre los subjects → número del dueño → repositorio (https://github.com/dueño/repo, sin distinguir mayúsculas) → flujo → rama refs/heads/main → máquina github-hosted → disparo.
- Con varias firmas basta que una cumpla todo. Si ninguna, el error de la última.
- 404 en la etiqueta: ATTESTATION_MISSING. Otro fallo, tiempo agotado o respuesta grande: REGISTRY_UNAVAILABLE. Raíces que no cargan: ATTESTATION_ROOT_UNAVAILABLE. Todo cierra: nada se acepta por defecto. En total, menos de 60 s.
- DELIVERY_SIGNER y ALLOWED_TRIGGERS son constantes: ni programs.conf ni una variable pueden cambiarlos. Las pruebas de assertSigner construyen la identidad a mano; no se añade ninguna puerta para probar.

PRUEBAS PRIMERO (en rojo antes)
criptografía: "the real v2.0.1 attestation verifies and says who signed it" (compara los siete datos de arriba) · "one changed byte in the payload is refused" · "a bundle with another certificate is refused" · "an empty trust root refuses everything".
política: "a delivery signed by the Vigia workflow from main is accepted" y una por dato cambiado: otro número de dueño aunque el nombre sea igual, otro repositorio, release.yml en vez de program-delivery.yml, el flujo de una copia (otro-usuario/vigia), etiqueta v1.0.0 en vez de delivery-v1.0.0, rama en vez de etiqueta, refs/heads/dev, refs/pull/1/merge, self-hosted, pull_request_target, workflow_run, huella de otro archivo · "the real v2.0.1 attestation is refused as ATTESTATION_WRONG_WORKFLOW".
registro: "no attestation tag ends as ATTESTATION_MISSING" · "a registry that never answers ends as REGISTRY_UNAVAILABLE" · "a blob that does not match its digest is refused" · "a two megabyte answer is cut" · "a redirect does not carry the token" · "one good attestation among bad ones is enough" · "no request goes to a host other than ghcr.io and its storage".
pieza entera: "a request with a good code and a bad signature is refused by name".

CÓMO SE COMPRUEBA
pnpm --filter @vigia/installer test --maxWorkers=2 → todo en verde, 80 % o más.
Sin internet: las mismas pruebas con unshare -rn → en verde (no usan la red).
Con internet, a mano, un guion de tres líneas fuera del proyecto que llame a createDeliveryCheck: con renovatebot/renovate y una huella firmada → ATTESTATION_WRONG_OWNER; con ariinromeror/vigia-api y su huella → ATTESTATION_MISSING.
pnpm typecheck y lint → sin errores. gitleaks no se queja de los dos JSON (son públicos).

QUÉ HAGO YO
Nada.

CÓMO DESHACER
git reset --hard <commit del Paso 6>.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "feat(installer): owner and attestation checks (v3 block 1 step 7)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 8 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 8 de 12 — instalador (3), el enchufe y el contenedor

Depende de: Pasos 4, 5 y 7. En el servidor real no se cambia nada: se prueba en la máquina de ensayo. Arin: nada. Deshacer: `git reset --hard`.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 8 de 12: instalador (3), el enchufe y el contenedor.

QUÉ CONSIGUE
El instalador arranca solo cuando se le pide, hace un trabajo cada vez y se apaga. Viaja con Vigía, y queda apagado en quien no lo prepare.

LEE
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» 10 y 12, y «Review Focus».
- docs/adr/0022-server-repairs.md, infra/host/repairs/vigia-backup-now.socket y vigia-backup-now@.service (modelo).
- apps/backup/Dockerfile (modelo) y el servicio backup de infra/compose/docker-compose.yml.
- infra/install/lib/host-units.sh, uninstall.sh y update.sh líneas 36-64; infra/install/make-bundle.sh línea 11; infra/install/rehearse.sh líneas 40-45; .github/workflows/ci.yml líneas 116-151; .github/workflows/release.yml líneas 27-51; docs/DESPLIEGUE.md «Rehearse a version».
Skill: superpowers:test-driven-development.

ARCHIVOS
Crea apps/installer/Dockerfile; infra/host/programs/installer-run.sh, installer-ask.py, vigia-installer.socket, vigia-installer@.service, prepare-programs.sh; infra/install/tests/programs-installer.bats; docs/adr/0024-installer.md.
Cambia infra/compose/docker-compose.yml, infra/compose/test-compose.sh, install-programs.sh, host-units.sh, uninstall.sh, make-bundle.sh, rehearse.sh, ci.yml, release.yml, sus .bats, docs/DESPLIEGUE.md.

1. Imagen vigia-installer: como la de apps/backup sin herramientas de PostgreSQL. Usuario 0 (lee claves de root) y ENTRYPOINT node apps/installer/src/main.ts.
2. Compose, servicio installer: profiles [installer], restart "no", read_only, tmpfs /tmp:size=32m, mem_limit y memswap_limit 128m, cpus 0.5, pids_limit 64, cap_drop [ALL], no-new-privileges, healthcheck apagado, etiquetas vigia.kind panel y textos en los dos idiomas. Red propia installer_net, 172.30.1.0/24: no está en vigia_net. Volúmenes: /etc/vigia:/etc/vigia:ro y /var/lib/vigia/installer:/state. **Sin el enchufe de Docker:** llega en el Bloque 3. Variables: solo los tres VIGIA_HOST_*.
   En test-compose.sh, reglas nuevas: el instalador no monta docker.sock, no está en vigia_net, no publica puertos, tiene cap_drop ALL y 128m; ningún otro servicio monta /etc/vigia.
3. vigia-installer.socket: ListenStream=/run/vigia/installer.sock, Accept=yes, SocketUser=root, SocketGroup=docker, SocketMode=0660, DirectoryMode=0755, MaxConnections=1.
   vigia-installer@.service: ExecStart=/usr/bin/bash /usr/local/lib/vigia/installer-run.sh, StandardInput=socket, StandardOutput=socket, StandardError=journal, User=root, RuntimeMaxSec=30min, NoNewPrivileges=yes, ProtectHome=yes, ProtectSystem=strict, MemoryMax=192M.
4. installer-run.sh:
   - lee como mucho 16.385 bytes en 10 s (timeout y head -c), a una variable; nunca a un archivo ni a los argumentos de una orden.
   - corre firewall-check.sh y disk.sh check, y mide los GB libres de /; los pasa como VIGIA_HOST_FIREWALL, VIGIA_HOST_DISK y VIGIA_HOST_FREE_GB.
   - printf '%s' "$request" | docker compose … run --rm -T --name vigia-installer installer. Manda la primera línea al enchufe, lo cierra y espera a que el contenedor acabe: así MaxConnections=1 dura todo el trabajo.
   - si el contenedor no contesta, {"ok":false,"error":"UNEXPECTED"}. Nunca escribe la petición en ningún sitio.
5. installer-ask.py (Python del sistema, sin dependencias): lee un JSON por la entrada, lo manda al enchufe, cierra la escritura y enseña la respuesta.
6. prepare-programs.sh OWNER_LOGIN OWNER_ID: exige FIREWALL_OK y PROGRAMS_DISK_OK; crea /etc/vigia/programs.conf (0644 root, si no existe), /etc/vigia/installer y /var/lib/vigia/installer (0700) y /var/lib/vigia/programs (0755); corre install-programs.sh.
7. host-units.sh: añade programs/install-programs.sh solo si existe /etc/vigia/programs.conf (para pruebas, VIGIA_CONF_DIR). uninstall.sh quita las piezas nuevas; sin --purge deja /etc/vigia y el disco, y lo dice.
8. La imagen séptima en make-bundle.sh, rehearse.sh, los dos bucles de release.yml, y construir, Trivy y subir en ci.yml. «six images» pasa a «seven».

PRUEBAS PRIMERO (bats con falsos, en rojo antes)
"a caller that sends nothing gets an answer and frees the socket" (VIGIA_READ_TIMEOUT=1) · "a request of 17 KB is refused" · "the request never appears in the arguments of a command" · "a failed firewall check is passed on as missing" · "a failed disk check is passed on as missing" · "only the first line of the container goes to the caller" · "a container that dies says UNEXPECTED" · "prepare refuses without the firewall or the disk" · "prepare keeps a programs.conf that already exists" · "an update installs these pieces only on a prepared server" · "uninstall removes the socket and keeps the key".
bats infra/install/tests infra/compose/tests → todo ok. bash infra/compose/test-compose.sh → todo ok. shellcheck -x con la lista de ci.yml:40 → sin salida.

EN LA MÁQUINA DE ENSAYO (VIGIA_VM_DATA_GB=60)
server-like.sh, disk.sh create y firewall-apply.sh. sudo bash infra/install/rehearse.sh <carpeta temporal>, copia el resultado y monta Vigía entera con tools/vm/tailscale-stand-in.sh, como dice tools/vm/README.md. prepare-programs.sh ariinromeror 208356562. Pon una clave de prueba a mano (al azar, en /etc/vigia/installer/code.key, y su estado confirmado). Con installer-ask.py:
| Petición | Respuesta |
| close-public sin código | NOT_READY |
| install con código bueno, repositorio propio y huella sin firma | ATTESTATION_MISSING |
| la misma, con el mismo código | CODE_WRONG |
| sin código | CODE_WRONG |
| cinco malos seguidos | el quinto y el siguiente bueno, CODE_LOCKED; tras reiniciar la máquina, igual |
| renovatebot/renovate | OWNER_NOT_ALLOWED |
| campo de más, trabajo inventado, ajuste con salto de línea | REQUEST_INVALID |
| 17 KB | REQUEST_TOO_LARGE |
| conectar y callar | respuesta a los 10 s, y el enchufe vuelve a atender |
| dos a la vez | la segunda se corta al momento |
| sin la tabla del cortafuegos, con código bueno | FIREWALL_RULES_MISSING |
| con el disco desmontado, con código bueno | PROGRAMS_DISK_MISSING |
| close-public con las dos cosas quitadas | NOT_READY |
Entre bloqueos, no esperes 15 minutos: repón el estado de prueba. Después: journalctl y docker logs no contienen ni un código ni la clave; en reposo, 0 contenedores vigia-installer; memoria máxima del contenedor por debajo de 128 MB; tiempo de una petición.
Quita programs.conf y corre vigia update --bundle otra vez → no pone nada nuevo.

ADR 0024 (inglés): instalador aparte, código propio, hechos medidos fuera y decididos dentro, sin enchufe de Docker hasta el Bloque 3, y que quien lo asalte equivale a root desde entonces.

CÓMO SE COMPRUEBA
La tabla entera, con la salida real en la bitácora (sin códigos). typecheck, lint y las pruebas del paquete, en verde.

QUÉ HAGO YO
Nada.

CÓMO DESHACER
git reset --hard <commit del Paso 7>. vm stop y borra la máquina de ensayo si quedó rara (vm --fresh).

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

MÁQUINA DE ENSAYO (carpeta y llave propias; necesita 4 GB libres; con ella encendida no se corren pruebas pesadas)
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-v3" VIGIA_VM_KEY="$HOME/.cache/vigia-vm-v3/key.pub"; mkdir -p "$VIGIA_VM_DIR"
[ -f "$VIGIA_VM_DIR/key" ] || ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
[ -S "$VIGIA_VM_DIR/agent.sock" ] || { ssh-agent -a "$VIGIA_VM_DIR/agent.sock" >/dev/null; SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" ssh-add -q "$VIGIA_VM_DIR/key"; }
vm() { SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" tools/vm/start-test-vm.sh "$@"; }   # vm --fresh · vm ssh 'sudo bash -s' < guion.sh · vm stop
Al acabar el paso: vm stop.

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "feat(installer): host socket, one-shot container and packaging (v3 block 1 step 8)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 9 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 9 de 12 — el alta de «Vigía instalar»

Depende de: Paso 8. Arin: nada todavía; la escanea en el Paso 11. Deshacer: `git reset --hard`.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 9 de 12: el alta de «Vigía instalar».

QUÉ CONSIGUE
Que Arin añada «Vigía instalar» a su app de códigos sin que la clave pase por el chat, el panel, el repositorio ni el disco del ordenador. La misma ventana sirve para dar un código mientras no haya pantallas.

LEE
- El diseño, sección 6, «El código lo comprueba el instalador».
- apps/installer/src/code/ y main.ts; packages/shared/src/totp/totp.ts; infra/host/programs/installer-run.sh, installer-ask.py e install-programs.sh.
- tools/reparar/README.md y tools/reparar/install.sh (modelo de herramienta para el ordenador de Arin).
Skill: superpowers:test-driven-development.

CÓMO VA
servidor: crea la clave → imagen en PNG → por ssh, de memoria a memoria → ventana en el ordenador de Arin → Arin escanea y escribe el código → el servidor lo comprueba → ventana cerrada.

ARCHIVOS
Crea apps/installer/src/enroll/enroll.ts y enroll-main.ts con pruebas (dependencia nueva: qrcode 1.5.4 y @types/qrcode 1.5.6, las mismas de la API); infra/host/programs/installer-code.sh; tools/installer-code/window.py, flow.py, test_flow.py y README.md; infra/install/tests/programs-code.bats.
Cambia install-programs.sh, uninstall.sh y la lista de shellcheck solo si hace falta.

1. enroll-main.ts new | confirm | discard | status. Es otra entrada de la misma imagen; el enchufe no puede llegar a ella: main.ts no la importa (una prueba lo mira).
   - new: clave de 20 bytes al azar en code.key.new (0600), sin tocar la que haya. Por stdout solo el PNG del código QR: emisor «Vigía instalar», etiqueta «servidor».
   - confirm: 6 cifras por la entrada, contra code.key.new. Bueno: pasa a code.key, estado nuevo con confirmed: true, lastStep puesto y fallos a 0 → «CONFIRMED». Malo: «WRONG»; al quinto, borra la nueva → «DISCARDED».
   - discard: borra code.key.new. status: «NONE», «PENDING» o «ENROLLED».
2. installer-code.sh: exige root, corre la imagen con docker run --rm -i --network none --read-only --cap-drop ALL, solo con /etc/vigia/installer y /var/lib/vigia/installer.
3. flow.py, sin ventana, recibe funciones para hablar con el servidor: así se prueba. window.py, GTK 3 (ya instalado), dos modos:
   - enroll: enseña el código QR desde la memoria (GdkPixbuf), el texto «Escanéalo con tu app de códigos. Saldrá como "Vigía instalar". Después escribe aquí las 6 cifras.», una casilla y los botones «Comprobar código» y «Cancelar». Malo: «Ese código no vale. Prueba con el siguiente.»
   - ask "<texto de lo que se aprueba>": solo el texto, la casilla y «Aprobar». Lee el JSON del trabajo sin código por la entrada, le pone el código y lo manda a installer-ask.py por ssh. Con --twice lo manda dos veces seguidas y enseña las dos respuestas: así se prueba el código repetido sin que pase por el chat.
   - Cerrar, cancelar o 5 minutos sin tocar: discard. En la terminal sale solo ENROLLED, CANCELLED o, en ask, la respuesta del instalador.
   - Nada en disco: ni PNG, ni miniaturas, ni registros; volcados apagados (RLIMIT_CORE a 0). La dirección del servidor y la ruta de la clave sudo llegan por variables; no se imprimen.

PRUEBAS PRIMERO (en rojo antes)
TypeScript: "new does not touch the key in use" · "the image is the only thing written to stdout" · "a key that is not confirmed does not open the installer" · "confirm swaps the key and resets the failures" · "five wrong codes throw the new key away and keep the old one" · "the socket entry never loads the enrolment".
Python (python3 -m unittest discover tools/installer-code): "closing the window keeps the old key" · "a wrong code lets you try again" · "a broken connection discards and says so" · "what comes from the server is never printed" · "ask puts the code in and prints only the answer".
bats: "installer-code refuses without root" · "the container has no network".

EN LA MÁQUINA DE ENSAYO
Con la de Paso 8: window.py enroll contra la máquina. Saca una captura de la ventana con el QR tapado y mírala: se lee, cabe y el botón se entiende. Calcula el código con la clave de prueba y escríbelo → ENROLLED. Un install con ask pasa el código. Repite el alta y cierra a mitad → CANCELLED, y la primera clave sigue valiendo.
Fugas: durante el alta, find ~ /tmp /dev/shm -newer <marca> -type f en este ordenador no enseña ningún PNG ni archivo con la clave; ps no enseña la clave; journalctl de la máquina tampoco.

CÓMO SE COMPRUEBA
Todo lo anterior. pnpm --filter @vigia/installer test --maxWorkers=2, typecheck, lint, bats y shellcheck en verde.

QUÉ HAGO YO
Nada en este paso.

CÓMO DESHACER
git reset --hard <commit del Paso 8>.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

MÁQUINA DE ENSAYO (carpeta y llave propias; necesita 4 GB libres; con ella encendida no se corren pruebas pesadas)
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-v3" VIGIA_VM_KEY="$HOME/.cache/vigia-vm-v3/key.pub"; mkdir -p "$VIGIA_VM_DIR"
[ -f "$VIGIA_VM_DIR/key" ] || ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
[ -S "$VIGIA_VM_DIR/agent.sock" ] || { ssh-agent -a "$VIGIA_VM_DIR/agent.sock" >/dev/null; SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" ssh-add -q "$VIGIA_VM_DIR/key"; }
vm() { SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" tools/vm/start-test-vm.sh "$@"; }   # vm --fresh · vm ssh 'sudo bash -s' < guion.sh · vm stop
Al acabar el paso: vm stop.

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "feat(installer): enrolment window for its own code (v3 block 1 step 9)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 10 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 10 de 12 — ataque

Depende de: Paso 9. Lo hace Opus. Arin: nada. Deshacer: `git reset --hard`.

````
Modelo: Opus, esfuerzo extra alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 10 de 12: ataque.

QUÉ CONSIGUE
Intentar romper lo construido antes de llevarlo al servidor, como lo haría alguien que ya controla el panel.

LEE
- El diseño, secciones 6, 12 y 16. docs/superpowers/plans/2026-12-23-vigia-v3-mapa.md, «Del diseño a los pasos».
- docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md: «Decisiones» y «Review Focus».
- git diff main...HEAD, entero. docs/seguridad/modelo-amenazas.md.
Skill: security-review sobre la rama, y superpowers:systematic-debugging para cada fallo.

QUIÉN ATACA
A. Controla la API y el portero: puede escribir en /run/vigia/installer.sock lo que quiera y cuando quiera, y leer lo que contesta.
B. Controla un repositorio ajeno, o abre una propuesta en uno de Arin.
C. Está dentro de un contenedor en la red de los programas.
D. Controla el registro o corta la red a mitad.

QUÉ INTENTAR (en la máquina de ensayo, montada como en el Paso 8; cada intento con su orden y su salida)
1. Sin código, código malo, repetido, de hace dos turnos, vacío, con letras, con espacios. Matar el contenedor justo antes de comparar, muchas veces: ¿se ganan intentos? Reiniciar la máquina con el bloqueo puesto. Cambiar la hora.
2. Peticiones: 16.385 bytes, bytes raros, JSON muy anidado, claves repetidas («job» dos veces), __proto__, números enormes, saltos de línea en todo, un id como ../x.
3. Dos trabajos a la vez; mil conexiones; conectar y no soltar; cortar a mitad. ¿Queda libre el enchufe? ¿Puede A dejar a Arin sin «cerrar lo público»? Mide cuánto tiempo.
4. Firma: otro dueño con el mismo nombre de repositorio, sin firma, firma de otro flujo, de otra rama, de una copia de Vigía, con pull_request_target, huella cambiada, 25 firmas basura delante de una buena, registro lento, certificado caducado con marca de tiempo válida.
5. ¿Puede A llegar al alta de la clave, cambiar programs.conf o el estado del código? ¿Qué ve el portero en /host/root y /host/vigia-run?
6. Red, desde C: la tabla de tools/vm/firewall-probe.sh, más: IP falsa, IPv6 local, difusión, la dirección de otra red vg, el servidor por todas sus direcciones, y el servidor de nombres como vía para sacar datos.
7. Quitar una regla, la tabla entera, el disco. Llenar el disco por debajo de 10 GB. El instalador tiene que negarse.
8. Secretos: busca la clave de prueba y los códigos en journalctl, docker logs, docker inspect, ps, /var/lib/vigia, /tmp y la salida de las pruebas. 0 coincidencias.
9. Docker: docker-update.sh con un paquete de otra versión grande, sin red y con el disco lleno.

QUÉ HACER CON LO QUE SALGA
- Fallo real: primero una prueba que lo enseñe en rojo, después el arreglo más pequeño, después verde. Aquí mismo.
- Mejora que no es un fallo: una línea en docs/IDEAS.md.
- Algo que obligue a cambiar el diseño: PARA y dímelo en una frase.
Pon al día docs/seguridad/modelo-amenazas.md (inglés): el instalador, su enchufe, la red de los programas, el disco y Docker automático. Lo que quede abierto, dicho.

CÓMO SE COMPRUEBA
Tabla en la bitácora: intento, resultado, prueba que lo cubre. Las filas de la sección 16 del mapa que dicen B1, todas con su prueba. Suites de los paquetes tocados, bats y shellcheck, en verde.

QUÉ HAGO YO
Nada.

CÓMO DESHACER
git reset --hard <commit del Paso 9>.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

MÁQUINA DE ENSAYO (carpeta y llave propias; necesita 4 GB libres; con ella encendida no se corren pruebas pesadas)
export VIGIA_VM_DIR="$HOME/.cache/vigia-vm-v3" VIGIA_VM_KEY="$HOME/.cache/vigia-vm-v3/key.pub"; mkdir -p "$VIGIA_VM_DIR"
[ -f "$VIGIA_VM_DIR/key" ] || ssh-keygen -q -t ed25519 -N '' -f "$VIGIA_VM_DIR/key"
[ -S "$VIGIA_VM_DIR/agent.sock" ] || { ssh-agent -a "$VIGIA_VM_DIR/agent.sock" >/dev/null; SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" ssh-add -q "$VIGIA_VM_DIR/key"; }
vm() { SSH_AUTH_SOCK="$VIGIA_VM_DIR/agent.sock" tools/vm/start-test-vm.sh "$@"; }   # vm --fresh · vm ssh 'sudo bash -s' < guion.sh · vm stop
Al acabar el paso: vm stop.

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "fix(installer): findings of the block 1 attack review (v3 block 1 step 10)". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 11 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 11 de 12 — ensayo

Depende de: Paso 10. Arin: dar de alta «Vigía instalar», escribir dos códigos y el sí al cortafuegos y al reinicio. Deshacer: `sudo vigia update v2.0.1`.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 11 de 12: ensayo.

QUÉ CONSIGUE
Ver el bloque entero en el servidor de verdad antes de subir nada.

LEE
- docs/DESPLIEGUE.md, «Rehearse a version before publishing it».
- docs/medicion/consumo.md (método para medir la memoria).
- infra/host/programs/prepare-programs.sh y tools/installer-code/README.md.
Skill: superpowers:verification-before-completion.

1. SUITE ENTERA, sola, sin agentes ni máquina de ensayo, con free -h antes: pnpm typecheck, NODE_OPTIONS=--max-old-space-size=5120 pnpm lint, pnpm test --maxWorkers=2, bats infra/install/tests infra/compose/tests, bash infra/compose/test-compose.sh, shellcheck de ci.yml:38 y :40, python3 -m unittest discover tools/installer-code, pnpm audit --audit-level high. Todo en verde. Referencia del Paso 10: instalador 176, bats 238 (229 y 9), Python 19; el shellcheck de este ordenador da un aviso SC2317 en restore-test.sh que no cuenta.
2. code-review de nivel medio sobre la rama. Los fallos se arreglan con su prueba.
3. ANTES, en el servidor: copia de seguridad (systemctl start vigia-backup.service, y que acabe bien), docker ps, memoria con el método de consumo.md, nft list table inet vigia_programs, disk.sh check, y número de problemas reales abiertos.
4. LLEVARLO: con todo guardado en un commit, sudo bash infra/install/rehearse.sh <temporal>; al servidor, a una carpeta nueva de /root/vigia-v3/ensayo; allí, lo que dice DESPLIEGUE.md. Vigía queda en v0.0.0-dev.<sha> y sana.
   La orden vigia que hace esa actualización es la vieja, así que las piezas del servidor se ponen una vez a mano, desde R=/opt/vigia/releases/v0.0.0-dev.<sha>/host/programs, en este orden:
   a) Cortafuegos. El servidor tiene puesta la tabla del Paso 5 y el Paso 10 le añadió una regla (corta lo que sale con una dirección que no es de su red). Sin cargarla, lo siguiente se niega con PREPARE_FIREWALL. Guarda la de ahora en /root/vigia-v3/ (nft list table inet vigia_programs; nft list table bridge vigia_programs), dime el cambio en una frase y espera mi sí. Después: bash $R/firewall-apply.sh --trial → FIREWALL_OK (se quita sola a los 10 minutos). Comprueba que Vigía está sana y entra por ssh otra vez; entonces bash $R/firewall-apply.sh --confirm.
   b) Justo después: bash $R/prepare-programs.sh ariinromeror 208356562. Y bash /usr/local/lib/vigia/firewall-check.sh → FIREWALL_OK.
5. SIN CLAVE TODAVÍA: installer-ask.py con un install → CODE_NOT_ENROLLED; con close-public → NOT_READY.
6. EL ALTA. Dime: «Se va a abrir una ventana con un dibujo. Escanéalo con tu app de códigos y escribe ahí las 6 cifras». Cuando diga que sí: python3 tools/installer-code/window.py enroll → ENROLLED. No saques capturas de esa ventana ni leas su contenido. En el servidor, code.key es de root y 0600.
7. DOS CÓDIGOS MÍOS, con window.py ask "Prueba: no instala nada":
   a) con --twice, install de ariinromeror/vigia-api con su huella → ATTESTATION_MISSING (el código valió y paró en la firma) y CODE_WRONG (el mismo código ya no vale).
   b) dime que vas a quitar un momento la tabla de los programas, que aún no protege a ninguno. Quítala y pide otro código → FIREWALL_RULES_MISSING. Vuelve a ponerla al momento y comprueba FIREWALL_OK.
   Los códigos se escriben solo en la ventana, nunca en el chat.
8. REINICIO. Pídeme el sí. Tras reiniciar (3 minutos como mucho): contenedores sanos, FIREWALL_OK, PROGRAMS_DISK_OK, el enchufe del instalador atendiendo, el reloj de Docker puesto, iptables igual que antes, y ningún problema real nuevo por el arranque.
9. IDA Y VUELTA: sudo vigia update v2.0.1 → sana; installer-ask.py contesta un error y no se queda colgado; otra vez la versión del ensayo → sana y la clave sigue valiendo (close-public → NOT_READY y code.key igual).
10. DESPUÉS: memoria con el mismo método (en reposo, por debajo de 500 MB y sin contenedor vigia-installer), número de problemas, y buscar en journalctl desde el punto 4 la palabra otpauth y códigos de 6 cifras del instalador: 0.
11. A la mañana siguiente no hace falta esperar: el Paso 12 mira si el reloj de Docker corrió a las 04:40.

CÓMO SE COMPRUEBA
Una tabla en la bitácora: punto, esperado, visto. Lo que no salga, se dice.

QUÉ HAGO YO
Decir sí al cambio del cortafuegos, escanear el dibujo, escribir los códigos que pida la ventana y decir sí al reinicio.

CÓMO DESHACER
sudo vigia update v2.0.1. Las piezas del servidor se quitan con: systemctl disable --now vigia-installer.socket vigia-docker-update.timer; nft 'delete table inet vigia_programs; delete table bridge vigia_programs'; systemctl disable vigia-programs-firewall.service.
Al acabar, borra /root/vigia-v3/ensayo y las imágenes del ensayo de este ordenador. Lo del servidor se queda puesto hasta el Paso 12.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "docs: v3 block 1 step 11, rehearsal on the server". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito: dónde estamos, qué hago yo y, entero, el prompt del Paso 12 de 12 copiado de
   docs/superpowers/plans/2026-12-23-v3-bloque-1-cimientos.md, con lo que haya cambiado en este paso ya puesto al día. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````

---

## Paso 12 de 12 — cierre

Depende de: Paso 11. Arin: el sí para subir y un clic en GitHub. Publica `v3.0.0-beta.1`. Deshacer: `sudo vigia update v2.0.1`.

````
Modelo: Sonnet, esfuerzo alto.
Proyecto HomeLab / Vigía · V3 · Bloque 1 · Paso 12 de 12: cierre.

QUÉ CONSIGUE
El Bloque 1 en GitHub, en un solo commit, y el servidor en v3.0.0-beta.1. Nada abierto a internet.

LEE
- docs/superpowers/plans/2026-12-23-vigia-v3-mapa.md: «Ramas y commits» y «Bloque 2».
- docs/DESPLIEGUE.md, «To publish a version». La entrada del Paso 11 en BITACORA.md.
Skills: superpowers:finishing-a-development-branch y superpowers:verification-before-completion.

1. Mira en el servidor si el reloj de Docker corrió: journalctl -u vigia-docker-update.service → DOCKER_UPDATE_NONE o DONE. Si aún no ha pasado ninguna noche, dilo y sigue.
2. Junta la rama: git fetch; que main tenga lo de origin/main; git merge --squash v3/bloque-1-cimientos en main, con el mensaje «feat: v3 block 1, foundations: attestation, program firewall, separate disk and an installer that only checks».
   git rev-parse main^{tree} y git rev-parse v3/bloque-1-cimientos^{tree} → iguales. Un solo commit nuevo, sin mención a Claude.
3. Antes de subir: typecheck, lint, pruebas, bats, shellcheck y gitleaks. Busca en el diff IP, correos, nombres de equipos, dominios reales y las palabras de la lista privada de la demo → 0.
4. Pídeme el sí para subir. Sube main. Espera CI en verde (gh run watch).
5. La imagen nueva vigia-installer nace privada. Dame el enlace exacto y una frase: «Entra, baja a "Change visibility" y elige Public». Compruébalo sin cuenta: pedir la huella en ghcr.io con una ficha anónima → 200.
6. Etiqueta v3.0.0-beta.1 y súbela. Release en verde: lleva las siete imágenes por huella, está marcada como prueba y v2.0.1 sigue siendo la última.
7. Servidor: copia de seguridad, sudo vigia update v3.0.0-beta.1. Después: sana, salud 200, FIREWALL_OK, PROGRAMS_DISK_OK, close-public → NOT_READY, memoria por debajo de 500 MB, 0 problemas reales nuevos.
8. Borra la rama local y las imágenes de ensayo de aquí y del servidor. Vacía ~/.cache/vigia-vm-v3 si no hace falta. Enseña antes qué hay en cada sitio y no borres nada que no sea del ensayo.
9. En el mapa, marca el Bloque 1 como cerrado y pon al día lo que haya cambiado para el Bloque 2.
10. HorecaSO: mira, sin tocarlo, si los arreglos de su auditoría ya están en su main. Si no, dímelo en una frase: hacen falta para el Bloque 2 · Paso 6.

CÓMO SE COMPRUEBA
Cada punto con su salida. Lo que no se haya podido comprobar, dicho.

QUÉ HAGO YO
Decir sí a subir, y el clic que hace público el paquete.

CÓMO DESHACER
sudo vigia update v2.0.1: no se pierde nada, este bloque no toca la base. Una versión publicada no se borra: se corrige con otra.

PREPARAR (las funciones no duran entre llamadas: defínelas en cada una)
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26.13.1
export SSH_AUTH_SOCK="$HOME/.ssh/vigia-agent.sock"; VIGIA_SSH=…   # usuario@dirección: nota final de «CONTINUAR AQUÍ»
srv() { { printf '%s\n' "$(cat ~/privado/home_lab/sudo.txt)"; cat; } | ssh -o BatchMode=yes "$VIGIA_SSH" 'sudo -k -S -p "" bash -s'; }   # uso: srv <<'EOF' … EOF

REGLA DE PARADA
Si algo no coincide con este prompt, o una orden falla dos veces, para y avísame en una frase. No improvises ni aflojes una comprobación para que pase.

SERVIDOR Y SEGURIDAD
- Entrar: export SSH_AUTH_SOCK=$HOME/.ssh/vigia-agent.sock y después la orden de la nota final de «CONTINUAR AQUÍ» de BITACORA.md.
- Autonomía: entras al servidor y usas la clave sudo (~/privado/home_lab/sudo.txt, por entrada estándar, sin mostrarla) en este ordenador y en el servidor. Yo no toco la terminal. Solo me paras para: borrar datos, subir a GitHub, un cambio de cortafuegos, Docker o discos del servidor, o algo que solo puedo hacer yo. Pídemelo en una frase, de una cosa en una.
- Cortafuegos, Docker y discos del servidor: primero en la máquina de ensayo, copia de lo que cambias en /root/vigia-v3/, me enseñas el cambio, esperas mi sí y lleva vuelta atrás automática.
- Secretos nunca en el chat ni en el repo. El repositorio es público: sin IP, correos, nombres de equipos ni dominios reales (en los documentos, tudominio.com).
- Nada se abre a internet en este bloque.
- No toques ni subas docs/BITACORA-servidor-antigua.md, docs/GUIA-APPS.md ni especificaciones-tecnicas-servidor.txt.
- Un solo agente a la vez. Pruebas por paquete con --maxWorkers=2 y free -h antes; con menos de 4 GB libres, parar.
- Commits sin firma ni mención a Claude. Subir a GitHub, solo con mi sí.
- Ideas nuevas, a docs/IDEAS.md. No se hacen.

CIERRE
1. Comprueba lo de arriba y di cómo lo comprobaste, con la salida real.
2. Commit local solo de tus archivos, por ruta: "docs: v3 block 1 closing notes". Sin subir.
3. Entrada con fecha en BITACORA.md: hecho, cómo se verificó, qué se decidió y la orden para deshacer. (No va al repositorio.)
4. Sección en docs/aprendizaje/APRENDIZAJE.md: qué y por qué, y 3 preguntas de entrevista con su respuesta. Va en el commit.
5. «CONTINUAR AQUÍ» reescrito con el prompt de «V3 · Bloque 2 · Paso 1 de 9: plan detallado» (Opus, esfuerzo extra alto), hecho con
   «Pasos que se repiten» y «Bloque 2» del mapa docs/superpowers/plans/2026-12-23-vigia-v3-mapa.md. El mismo prompt, en el chat.
No hagas el paso siguiente. Háblame en español, muy corto y sin jerga. Termina diciendo: «abre un chat nuevo en esta carpeta y escribe /estado».
````
