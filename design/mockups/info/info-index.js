// Draws Info: the index (screens and apps) and one topic. ?state=default|app|screen|nodata, ?lang=es|en.
(function () {
  var q = new URLSearchParams(location.search);
  var lang = q.get('lang') === 'en' ? 'en' : 'es';
  var t = window.INFO_TEXTS[lang];
  var state = document.documentElement.dataset.state;
  function icon(id) { return '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function put(id, html) { document.getElementById(id).innerHTML = html; }

  var current = state === 'screen' ? 'apps' : state === 'app' ? 'Nube' : '';
  var screens = window.INFO_SCREENS.map(function (s) {
    var on = current === s[0] ? ' aria-current="page"' : '';
    return '<li><a class="info-link" href="info.html?state=' + (s[0] === 'apps' ? 'screen' : 'default') + '"' + on + '>' +
      icon(s[1]) + '<span>' + t.screenNames[s[0]] + '</span></a></li>';
  }).join('');
  var apps = t.appList.map(function (a) {
    var on = current === a[0] ? ' aria-current="page"' : '';
    return '<li><a class="info-link info-link--app" href="info.html?state=' + (a[0] === 'Nube' ? 'app' : 'default') + '"' + on + '>' +
      '<span class="info-link-name">' + a[0] + '</span><span class="info-link-text">' + a[1] + '</span></a></li>';
  }).join('');

  put('info-screens', screens);
  put('info-apps', state === 'nodata'
    ? '<li class="info-nodata"><p class="state-title">' + t.noDataTitle + '</p><p>' + t.noDataText + '</p></li>'
    : apps);

  var s = t.appsScreen, n = t.nube;
  function list(tag, items) { return '<' + tag + '>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</' + tag + '>'; }
  var touch = '<dl class="info-touch">' + s.touch.map(function (x) {
    return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>';
  }).join('') + '</dl>';
  put('info-screen',
    '<h2>' + t.screenNames.apps + '</h2><p class="info-lead">' + s.about + '</p>' +
    '<h3>' + t.sees + '</h3><p>' + s.sees + '</p>' +
    '<h3>' + t.touch + '</h3>' + touch +
    '<h3>' + t.steps + '</h3>' + list('ol', s.steps) +
    '<h3>' + t.example + '</h3><p>' + s.example + '</p>');
  put('info-app',
    '<h2>Nube</h2><p class="info-lead">' + n.about + '</p>' +
    '<dl class="facts"><div><dt>' + t.box + '</dt><dd>Casa</dd></div><div><dt>' + t.kind + '</dt><dd>' + t.real + '</dd></div></dl>' +
    '<h3>' + t.restart + '</h3>' + list('ol', n.steps) +
    '<a class="btn btn-secondary" href="app-detail.html">' + icon('i-box') + '<span>' + t.open + '</span></a>');
  put('info-pick', icon('i-info') + '<p class="state-title">' + t.pick + '</p><p>' + t.pickText + '</p>');

  document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t[el.dataset.t]; });
  document.querySelector('.info-nav').setAttribute('aria-label', t.indexLabel);
})();
