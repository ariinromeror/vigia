// Apps by boxes (sample data). ?lang=es|en switches every text of the screen.
(function () {
  var TEXTS = {
    es: {
      subtitle: 'Los programas que corren en homelab. Entra en una para ver sus registros.',
      addWeb: 'Añadir web', searchLabel: 'Buscar', searchPlaceholder: 'Nombre, imagen o caja',
      unclassified: 'Sin clasificar', webs: 'Webs fuera del servidor', home: 'Casa',
      countOne: '{n} app', count: '{n} apps', noSpend: 'Sin datos de gasto', measuring: 'midiendo…', test: 'prueba',
      box: { bad: 'Problema', warn: 'Atención', ok: 'Todo bien', asleep: 'Dormida', stopped: 'Parada' },
      app: { warn: 'Reiniciándose', ok: 'Funciona', asleep: 'Dormida', stopped: 'Parada' },
      noDataTitle: 'Aún no hay datos de las apps',
      noDataText: 'Aparecerán aquí en cuanto el servidor mande su primer informe.',
      emptyTitle: 'Ninguna app coincide con «plex»',
      emptyText: 'Busca por el nombre, el contenedor, la imagen o la caja, por ejemplo «nube» o «Casa».',
      emptyClear: 'Borrar la búsqueda',
      errorTitle: 'No se puede leer la lista de apps',
      errorText: 'Vigía no consigue hablar con Docker. Tus apps siguen funcionando como estaban; solo falta verlas aquí.',
      retry: 'Reintentar'
    },
    en: {
      subtitle: 'The programs running on homelab. Open one to see its logs.',
      addWeb: 'Add web', searchLabel: 'Search', searchPlaceholder: 'Name, image or box',
      unclassified: 'Unclassified', webs: 'Websites outside the server', home: 'Casa',
      countOne: '{n} app', count: '{n} apps', noSpend: 'No usage data yet', measuring: 'measuring…', test: 'test',
      box: { bad: 'Problem', warn: 'Needs attention', ok: 'All good', asleep: 'Asleep', stopped: 'Stopped' },
      app: { warn: 'Restarting', ok: 'Running', asleep: 'Asleep', stopped: 'Stopped' },
      noDataTitle: 'No app data yet',
      noDataText: 'It will show up here as soon as the server sends its first report.',
      emptyTitle: 'No app matches “plex”',
      emptyText: 'Search by name, container, image or box, for example “cloud” or “Casa”.',
      emptyClear: 'Clear the search',
      errorTitle: "Can't read the app list",
      errorText: "Vigía can't talk to Docker. Your apps keep running as they were; they just can't be shown here.",
      retry: 'Try again'
    }
  };
  var lang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es';
  var t = TEXTS[lang];

  // Already in screen order: worst box first, then by title; unclassified and webs last.
  // Rows: name, container (or address), status, memory, extra flag.
  var BOXES = [
    { title: t.home, icon: 'i-box', status: 'warn', spend: t.noSpend, apps: [
      ['Nube', 'nube', 'warn', '—'],
      ['Blog', 'blog', 'ok', t.measuring]
    ] },
    { title: 'Vigía', icon: 'i-shield', status: 'ok', spend: '340 MB · 3 % CPU', apps: [
      ['Caddy', 'vigia-caddy-1', 'ok', '31 MB'],
      ['Sample app', 'vigia-sample-app-1', 'ok', '9 MB', 'test'],
      ['Vigía API', 'vigia-api-1', 'ok', '88 MB'],
      ['Vigía DB', 'vigia-db-1', 'ok', '96 MB'],
      ['Vigía gatekeeper', 'vigia-gatekeeper-1', 'ok', '44 MB'],
      ['Vigía migrate', 'vigia-migrate-1', 'stopped', '—'],
      ['Vigía worker', 'vigia-worker-1', 'ok', '72 MB']
    ] },
    { title: t.unclassified, icon: 'i-help', status: 'ok', spend: '24 MB · 0 % CPU', apps: [
      ['copias', 'copias', 'ok', '24 MB']
    ] },
    { title: t.webs, icon: 'i-globe', status: 'asleep', spend: '', apps: [
      ['tienda-demo', 'tienda-demo.onrender.com', 'asleep', '']
    ] }
  ];
  var MARK = { bad: 'i-bad', warn: 'i-warn', ok: 'i-ok', asleep: 'i-pause', stopped: 'i-stop' };
  var TONE = { bad: 'bad', warn: 'warn', ok: 'ok', asleep: 'info', stopped: 'none' };

  function icon(id, small) {
    return '<svg class="icon' + (small ? ' icon-sm' : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }
  function row(app) {
    var name = app[0], sub = app[1], status = app[2], memory = app[3];
    return '<li><a class="box-row" href="app-detail.html">' +
      '<span class="box-row-id"><span class="box-row-name">' + name + '</span>' +
      (app[4] ? '<span class="box-tag">' + t.test + '</span>' : '') +
      '<span class="box-row-sub mono' + (sub === name ? ' box-row-sub--same" aria-hidden="true' : '') + '">' + sub + '</span></span>' +
      '<span class="box-row-side"><span class="status-text status-text--' + TONE[status] + '">' +
      icon(MARK[status], true) + t.app[status] + '</span>' +
      (memory ? '<span class="box-row-memory' + (/^\d/.test(memory) ? ' mono' : '') + '">' + memory + '</span>' : '') + '</span>' +
      icon('i-chevron-right', true) + '</a></li>';
  }
  function box(data, index) {
    var n = data.apps.length;
    var count = (n === 1 ? t.countOne : t.count).replace('{n}', n);
    return '<section class="card card--flush box box--' + data.status + '" aria-labelledby="box-' + index + '">' +
      '<header class="box-head">' + icon(data.icon) +
      '<h2 id="box-' + index + '">' + data.title + '</h2>' +
      '<span class="badge badge--' + TONE[data.status] + '">' + icon(MARK[data.status], true) + t.box[data.status] + '</span>' +
      '<div class="box-meta"><span>' + count + '</span>' +
      (data.spend ? '<span class="box-spend">' + data.spend + '</span>' : '') + '</div></header>' +
      '<ul class="box-rows">' + data.apps.map(row).join('') + '</ul></section>';
  }

  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t[el.dataset.t]; });
  document.querySelectorAll('[data-t-placeholder]').forEach(function (el) { el.placeholder = t[el.dataset.tPlaceholder]; });
  document.getElementById('boxes').innerHTML = BOXES.map(box).join('');
})();
