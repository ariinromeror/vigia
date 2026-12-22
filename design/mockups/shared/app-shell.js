// Top bar and side menu shared by every app screen (all but Entrar and Asistente).
// The page names its menu item with <body data-nav="home|server|apps|problems|…|info">; that item is marked current.
// ?lang=es|en translates the shell. The "?" button is hidden on Info itself.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  var TEXTS = {
    es: { home: 'Inicio', server: 'Servidor', apps: 'Apps', problems: 'Problemas', repairs: 'Reparador', timeline: 'Línea de tiempo',
      alerts: 'Alertas y reglas', backups: 'Copias', audit: 'Auditoría', settings: 'Ajustes', info: 'Info',
      open: '1 abierto', waiting: '1 pendiente', menu: 'Menú principal', openMenu: 'Abrir menú', closeMenu: 'Cerrar menú',
      help: 'Ayuda de esta pantalla', language: 'Idioma', theme: 'Tema', light: 'Claro', dark: 'Oscuro',
      logout: 'Salir', status: 'Atención' },
    en: { home: 'Home', server: 'Server', apps: 'Apps', problems: 'Problems', repairs: 'Repairer', timeline: 'Timeline',
      alerts: 'Alerts and rules', backups: 'Backups', audit: 'Audit', settings: 'Settings', info: 'Info',
      open: '1 open', waiting: '1 pending', menu: 'Main menu', openMenu: 'Open menu', closeMenu: 'Close menu',
      help: 'Help for this screen', language: 'Language', theme: 'Theme', light: 'Light', dark: 'Dark',
      logout: 'Sign out', status: 'Attention' }
  };
  var t = TEXTS[new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es'];
  var MENU = [
    ['home', 'home.html', 'i-home', ''],
    ['server', 'server.html', 'i-server', ''],
    ['apps', 'apps.html', 'i-box', ''],
    ['problems', 'problems.html', 'i-warn', '<span class="nav-count">' + t.open + '</span>'],
    ['repairs', 'repairs.html', 'i-wrench', '<span class="nav-count">' + t.waiting + '</span>'],
    ['timeline', 'timeline.html', 'i-clock', ''],
    ['alerts', 'alerts.html', 'i-bell', ''],
    ['backups', 'backups.html', 'i-archive', ''],
    ['audit', 'audit.html', 'i-list', ''],
    ['settings', 'settings.html', 'i-sliders', ''],
    ['info', 'info.html', 'i-info', '']
  ];
  var active = document.body.dataset.nav;
  if (!MENU.some(function (m) { return m[0] === active; })) {
    console.error('app-shell.js: <body data-nav="' + active + '"> matches no menu item');
  }
  var items = MENU.map(function (m) {
    var current = m[0] === active ? ' aria-current="page"' : '';
    return '    <li><a class="nav-item" href="' + m[1] + '"' + current + '>' +
      '<svg class="icon" aria-hidden="true"><use href="#' + m[2] + '"/></svg>' + t[m[0]] + m[3] + '</a></li>';
  }).join('\n');
  var help = active === 'info' ? '' :
    '\n  <a class="btn btn-icon btn-quiet help-btn" href="info.html" aria-label="' + t.help + '"><svg class="icon" aria-hidden="true"><use href="#i-help"/></svg></a>';
  function lang(code, name) {
    return '<button type="button" role="radio" data-lang-value="' + code + '" aria-label="' + name + '">' + code.toUpperCase() + '</button>';
  }
  function mode(code, icon, name) {
    return '<button type="button" role="radio" data-theme-value="' + code + '" aria-label="' + name + '">' +
      '<svg class="icon" aria-hidden="true"><use href="#' + icon + '"/></svg></button>';
  }

  document.currentScript.insertAdjacentHTML('beforebegin', `
<header class="topbar">
  <a class="btn btn-icon btn-quiet menu-btn" href="#menu" aria-label="${t.openMenu}" aria-controls="menu"><svg class="icon" aria-hidden="true"><use href="#i-menu"/></svg></a>
  <a class="brand" href="home.html"><span class="brand-name">Vigía</span><span class="brand-server">homelab</span></a>
  <span class="badge badge--warn"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-warn"/></svg>${t.status}</span>${help}
</header>
<nav class="sidebar" id="menu" aria-label="${t.menu}">
  <div class="sidebar-head">
    <span>Vigía</span>
    <a class="btn btn-icon btn-quiet" href="#" aria-label="${t.closeMenu}"><svg class="icon" aria-hidden="true"><use href="#i-x"/></svg></a>
  </div>
  <ul class="nav">
${items}
  </ul>
  <div class="sidebar-foot">
    <div class="foot-prefs">
      <div class="segmented" role="radiogroup" aria-label="${t.language}">${lang('es', 'Español')}${lang('en', 'English')}</div>
      <div class="segmented" role="radiogroup" aria-label="${t.theme}">${mode('light', 'i-sun', t.light)}${mode('dark', 'i-moon', t.dark)}</div>
    </div>
    <div class="foot-user">
      <span class="muted">arin</span>
      <a class="btn btn-quiet" href="login.html"><svg class="icon" aria-hidden="true"><use href="#i-log-out"/></svg>${t.logout}</a>
    </div>
  </div>
</nav>
<a class="scrim" href="#" tabindex="-1" aria-hidden="true"></a>
`);
})();
