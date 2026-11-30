// Top bar and side menu shared by every app screen (all but Entrar and Asistente).
// The page names its menu item with <body data-nav="home|server|apps|problems|…">; that item is marked current.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  var MENU = [
    ['home', 'home.html', 'i-home', 'Inicio', ''],
    ['server', 'server.html', 'i-server', 'Servidor', ''],
    ['apps', 'apps.html', 'i-box', 'Apps', ''],
    ['problems', 'problems.html', 'i-warn', 'Problemas', '<span class="nav-count">1 abierto</span>'],
    ['timeline', 'timeline.html', 'i-clock', 'Línea de tiempo', ''],
    ['alerts', 'alerts.html', 'i-bell', 'Alertas y reglas', ''],
    ['backups', 'backups.html', 'i-archive', 'Copias', ''],
    ['audit', 'audit.html', 'i-list', 'Auditoría', ''],
    ['settings', 'settings.html', 'i-sliders', 'Ajustes', '']
  ];
  var active = document.body.dataset.nav;
  if (!MENU.some(function (m) { return m[0] === active; })) {
    console.error('app-shell.js: <body data-nav="' + active + '"> matches no menu item');
  }
  var items = MENU.map(function (m) {
    var current = m[0] === active ? ' aria-current="page"' : '';
    return '    <li><a class="nav-item" href="' + m[1] + '"' + current + '>' +
      '<svg class="icon" aria-hidden="true"><use href="#' + m[2] + '"/></svg>' + m[3] + m[4] + '</a></li>';
  }).join('\n');

  document.currentScript.insertAdjacentHTML('beforebegin', `
<header class="topbar">
  <a class="btn btn-icon btn-quiet menu-btn" href="#menu" aria-label="Abrir menú" aria-controls="menu"><svg class="icon" aria-hidden="true"><use href="#i-menu"/></svg></a>
  <a class="brand" href="home.html"><span class="brand-name">Vigía</span><span class="brand-server">homelab</span></a>
  <span class="badge badge--warn"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-warn"/></svg>Atención</span>
</header>
<nav class="sidebar" id="menu" aria-label="Menú principal">
  <div class="sidebar-head">
    <span>Vigía</span>
    <a class="btn btn-icon btn-quiet" href="#" aria-label="Cerrar menú"><svg class="icon" aria-hidden="true"><use href="#i-x"/></svg></a>
  </div>
  <ul class="nav">
${items}
  </ul>
  <div class="sidebar-foot">
    <span class="muted">arin</span>
    <a class="btn btn-quiet" href="login.html"><svg class="icon" aria-hidden="true"><use href="#i-log-out"/></svg>Salir</a>
  </div>
</nav>
<a class="scrim" href="#" tabindex="-1" aria-hidden="true"></a>
`);
})();
