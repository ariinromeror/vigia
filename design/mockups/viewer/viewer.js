// Mockup viewer: pick a screen and a state, switch the theme, fit both frames to the window.
// The choice lives in the address (#screen=…&state=…&theme=…) so a reload keeps it.
var SCREENS = [
  { id: 'login', name: 'Entrar', states: [['default', 'Normal'], ['expired', 'Sesión caducada'], ['error', 'Error al entrar']],
    note: 'Un solo formulario. Idioma y tema van debajo, fuera del formulario. El botón de tema de esta pantalla funciona.' },
  { id: 'setup', name: 'Asistente', states: [['default', 'Paso 3 de 7']],
    note: 'Se ve el paso 3 (el código de 6 cifras). El QR es de mentira. En el móvil los nombres de los pasos se cambian por la línea «Paso 3 de 7».' },
  { id: 'home', name: 'Inicio', states: [['default', 'Atención'], ['away', 'Mientras no estabas'], ['calm', 'Todo tranquilo']],
    note: 'El semáforo es lo primero y lo más grande. Solo enseña; para actuar te lleva a otra pantalla. En el móvil, el menú se abre con el botón de las tres rayas. «Mientras no estabas» sale bajo el semáforo cuando vuelves tras una hora o más fuera.' },
  { id: 'server', name: 'Servidor', states: [['default', 'Con datos'], ['empty', 'Sin datos aún'], ['error', 'Error']],
    note: 'La caja con «58 %» es la etiqueta que saldrá al pasar el dedo o el ratón por la gráfica; aquí está fija para que la veas. En «Error» las gráficas siguen mostrando lo guardado.' },
  { id: 'apps', name: 'Apps', states: [['default', 'Con datos'], ['empty', 'Búsqueda sin resultados'], ['error', 'Error']],
    note: 'Ordenada con los problemas primero. En el móvil solo quedan nombre y estado; la memoria pasa debajo del nombre.' },
  { id: 'app-detail', name: 'Detalle de app', states: [['default', 'Resumen'], ['logs', 'Registros'], ['confirm', 'Pedir código']],
    note: 'Reiniciar, parar y arrancar piden el código de 6 cifras antes de hacer nada. «Arrancar» sale en lugar de «Parar» cuando la app está parada.' },
  { id: 'problems', name: 'Problemas', states: [['default', 'Con datos'], ['empty', 'Filtro sin resultados']],
    note: 'Lo más reciente arriba. Un solo botón de Filtros; lo que filtras sale debajo como etiquetas que se quitan con la X. En el móvil, la app y las veces pasan debajo del nombre.' },
  { id: 'problem-detail', name: 'Detalle de problema', states: [['default', 'Explícamelo simple'], ['technical', 'Versión técnica'], ['touch', 'Móvil (pantalla táctil)'], ['queued', 'Ya en Reparador'], ['norepo', 'App sin repositorio']],
    note: 'Es el problema de nube, que ha vuelto hoy. Los dos botones cambian la explicación de la IA (aquí funcionan). Tu nota va al lado y nunca se envía a la IA. Bajo la cabecera están los botones del Reparador: en «Móvil» el principal cambia a «Dejar para reparar».' },
  { id: 'repairs', name: 'Reparador', states: [['default', 'Con datos'], ['empty', 'Sin reparaciones'], ['error', 'Error'], ['approving', 'Pedir código'], ['expired', 'Propuesta caducada']],
    note: 'Arriba, tres números de los últimos 30 días. Debajo, «Esperando tu sí» va primero porque pide acción; «Para reparar» va a su lado desde 1024 px. «Aprobar» pide el código de 6 cifras (funciona en la primera tarjeta). «Ver más» abre el motivo entero.' },
  { id: 'timeline', name: 'Línea de tiempo', states: [['default', 'Con datos'], ['empty', 'Filtro sin resultados']],
    note: 'Por días, lo más reciente arriba. Cada suceso lleva su icono y, en el portátil, su tipo escrito. El corte de internet de las 02:05 deja ver que no falló ninguna app.' },
  { id: 'alerts', name: 'Alertas y reglas', states: [['default', 'Reglas por defecto']],
    note: 'Los interruptores se guardan solos; los números, con «Guardar cambios» de cada grupo. «Acción hecha» está apagada para que veas cómo queda. Cada grupo se ve por separado: pulsa en el índice para cambiar (funciona). En el móvil el índice va arriba.' },
  { id: 'backups', name: 'Copias', states: [['default', 'Resumen'], ['history', 'Historial'], ['error', 'Falló anoche']],
    note: 'Solo mira y avisa: desde aquí no se lanza ninguna copia. «Falló anoche» enseña cómo se vería si la copia de esta noche no se hubiera hecho.' },
  { id: 'audit', name: 'Auditoría', states: [['default', 'Con datos'], ['empty', 'Filtro sin resultados']],
    note: 'Solo lectura: no hay nada que cambiar ni borrar. «Desde» es el nombre del equipo, nunca su dirección IP.' },
  { id: 'settings', name: 'Ajustes', states: [['default', 'Normal'], ['maintenance', 'En mantenimiento'], ['sent', 'Prueba enviada'], ['key', 'Llave del Reparador'], ['nokey', 'Sin llave'], ['create', 'Crear llave (código)'], ['created', 'Llave recién creada'], ['revoke', 'Anular llave']],
    note: 'Cada sección se ve por separado: pulsa en el índice para cambiar. El tema funciona, y «Enviar notificación de prueba» y «Empezar el mantenimiento» también: llevan a lo que verías después.' },
  { id: 'info', name: 'Info', states: [['default', 'Índice'], ['screen', 'Una pantalla'], ['app', 'Una app'], ['nodata', 'Sin datos de apps']],
    note: 'Un tema cada vez: en el portátil el índice queda a la izquierda; en el móvil se entra en un tema y se vuelve al índice. El «?» de la barra de arriba lleva aquí. Idioma y modo están en el pie del menú y funcionan. Solo «Apps» y «Nube» tienen tema dibujado.' }
];

var root = document.documentElement;
var view = { screen: 'home', state: 'default' };
var h = new URLSearchParams(location.hash.slice(1));
if (SCREENS.some(function (s) { return s.id === h.get('screen'); })) view.screen = h.get('screen');
if (h.get('state')) view.state = h.get('state');

var screensEl = document.getElementById('screens');
var statesEl = document.getElementById('states');
var themeBtns = document.querySelectorAll('#theme [data-theme-value]');

SCREENS.forEach(function (s) {
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'btn btn-secondary'; b.textContent = s.name; b.dataset.id = s.id;
  b.addEventListener('click', function () { view.screen = s.id; view.state = 'default'; render(); });
  screensEl.appendChild(b);
});
themeBtns.forEach(function (b) {
  b.addEventListener('click', function () { root.dataset.theme = b.dataset.themeValue; render(); });
});

function current() { return SCREENS.filter(function (s) { return s.id === view.screen; })[0]; }

function render() {
  var s = current();
  if (!s.states.some(function (st) { return st[0] === view.state; })) view.state = 'default';
  screensEl.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === s.id)); });
  themeBtns.forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.themeValue === root.dataset.theme)); });
  statesEl.innerHTML = '';
  s.states.forEach(function (st) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = st[1];
    b.setAttribute('aria-checked', String(st[0] === view.state));
    b.addEventListener('click', function () { view.state = st[0]; render(); });
    statesEl.appendChild(b);
  });
  document.getElementById('note').textContent = s.note;
  var url = s.id + '.html?theme=' + root.dataset.theme + (view.state === 'default' ? '' : '&state=' + view.state);
  document.querySelectorAll('.vw-frame').forEach(function (f) {
    var fr = f.querySelector('iframe');
    if (fr.getAttribute('src') !== url) fr.setAttribute('src', url);
    f.querySelector('[data-open]').setAttribute('href', url);
  });
  history.replaceState(null, '', '#screen=' + s.id + '&state=' + view.state + '&theme=' + root.dataset.theme);
  fit();
}

// Scale each frame down (never up) so it fits the space it has.
function fit() {
  document.querySelectorAll('.vw-frame').forEach(function (f) {
    var fr = f.querySelector('iframe'), box = f.querySelector('.vw-box');
    var w = +fr.getAttribute('width'), ht = +fr.getAttribute('height');
    box.style.width = ''; fr.style.transform = '';
    var avail = f.clientWidth - 2;
    var k = Math.min(1, avail / w);
    fr.style.transform = k < 1 ? 'scale(' + k + ')' : '';
    box.style.width = Math.floor(w * k + 2) + 'px';
    box.style.height = Math.floor(ht * k + 2) + 'px';
    var tag = f.querySelector('[data-scale]');
    if (tag) tag.textContent = k < 1 ? '(reducido al ' + Math.round(k * 100) + ' %)' : '';
  });
}
window.addEventListener('resize', fit);
render();
