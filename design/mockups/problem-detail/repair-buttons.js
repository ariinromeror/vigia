// Detalle de problema: the repair buttons under the header. ?state=default|touch|queued|norepo, ?lang=es|en.
// default: «Reparar con Claude» is the main button. touch (phone): «Dejar para reparar» is. queued: it is already on the
// Reparador list. norepo: the app has no repository, so Claude may analyse but not change code. Texts: repairs-texts.js.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  var t = window.REPAIRS_TEXTS[new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es'];
  var state = document.documentElement.dataset.state;
  function icon(id) { return '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function btn(kind, id, text) { return '<button type="button" class="btn btn-' + kind + '">' + icon(id) + text + '</button>'; }

  var fix = btn('primary', 'i-wrench', t.fixWithClaude), copy = btn('secondary', 'i-copy', t.copyText), leave = btn('secondary', 'i-clock', t.leaveForRepair);
  var row, hint = t.barHint;
  if (state === 'touch') { row = btn('primary', 'i-clock', t.leaveForRepair) + copy; hint = t.touchHint; }
  else if (state === 'queued') {
    row = '<div class="repair-queued"><span class="badge badge--info"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-wrench"/></svg>' + t.queued + '</span>' +
      '<a class="btn btn-quiet" href="repairs.html">' + t.queuedLink + icon('i-chevron-right') + '</a></div>';
    hint = '';
  } else row = fix + copy + leave;
  var norepo = state === 'norepo'
    ? '<p class="notice"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-info"/></svg><span>' + t.noRepo + '</span></p>' : '';

  document.currentScript.insertAdjacentHTML('beforebegin',
    '<section class="card repair-bar" aria-label="' + t.repairBar + '"><div class="repair-bar-row">' + row + '</div>' +
    (hint ? '<p class="repair-bar-hint">' + hint + '</p>' : '') + norepo + '</section>');
})();
