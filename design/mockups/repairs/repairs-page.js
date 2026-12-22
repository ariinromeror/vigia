// Draws Reparador: summary, "Esperando tu sí", "Para reparar" and history.
// ?state=default|empty|error|approving|expired, ?lang=es|en. Texts: repairs-texts.js, data: repairs-data.js.
(function () {
  var q = new URLSearchParams(location.search);
  var lang = q.get('lang') === 'en' ? 'en' : 'es';
  var t = window.REPAIRS_TEXTS[lang], d = window.REPAIRS_DATA[lang];
  var state = document.documentElement.dataset.state;
  var empty = state === 'empty';

  function icon(id, cls) { return '<svg class="icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function badge(kind, id, text) { return '<span class="badge badge--' + kind + '">' + icon(id, 'icon-sm') + text + '</span>'; }
  function emptyState(title, text, id) {
    return '<div class="card state">' + icon(id) + '<p class="state-title">' + title + '</p><p>' + text + '</p></div>';
  }
  function partHead(id, text, count, warn) {
    return '<div class="part-head"><h2 id="' + id + '">' + text + '</h2><span class="part-count' + (warn ? ' part-count--warn' : '') + '">' + count + '</span></div>';
  }

  function score() {
    var a = d.score.avg;
    var avg = empty ? '—' : a[0] + ' <span class="score-unit">' + a[1] + '</span> ' + a[2] + ' <span class="score-unit">' + a[3] + '</span>';
    return '<section class="card score-card" aria-labelledby="h-score"><div class="score-head"><h2 id="h-score">' + t.score + '</h2></div>' +
      '<dl class="score"><div><dt>' + t.found + '</dt><dd>' + (empty ? '0' : d.score.found) + '</dd></div>' +
      '<div><dt>' + t.fixed + '</dt><dd>' + (empty ? '0' : d.score.fixed) + '</dd></div>' +
      '<div><dt>' + t.avg + '</dt><dd>' + avg + '</dd></div></dl>' +
      (empty ? '<p class="score-none">' + t.noneYet + '</p>' : '') + '</section>';
  }

  function proposal(p, i) {
    var expired = state === 'expired' && i === 0;
    var openDialog = i === 0 ? '<a class="btn btn-primary" href="?state=approving">' + icon('i-check') + t.approve + '</a>'
      : '<button type="button" class="btn btn-primary">' + icon('i-check') + t.approve + '</button>';
    var head = '<div class="proposal-head"><h3 class="proposal-title">' + icon(p[1]) + p[0] + '</h3>' +
      (expired ? badge('', 'i-clock', t.expired) : badge('warn', 'i-clock', p[5])) + '</div>';
    var body = expired
      ? '<p class="proposal-why">' + t.expiredText + '</p>'
      : '<p class="proposal-for">' + t.forProblem + ' <a href="problem-detail.html">' + p[2] + '</a></p>' +
        '<p class="proposal-why is-clamped" id="why-' + i + '">' + p[3] + '</p>' +
        '<button type="button" class="btn btn-quiet why-more" aria-expanded="false" aria-controls="why-' + i + '" data-more>' + t.more + '</button>' +
        (p[4] ? '<p class="proposal-estimate">' + icon('i-archive') + p[4] + '</p>' : '');
    return '<article class="card proposal' + (expired ? ' proposal--expired' : '') + '">' + head + body +
      '<div class="proposal-actions">' + (expired ? '' : openDialog) +
      '<button type="button" class="btn btn-secondary">' + t.discard + '</button></div></article>';
  }

  function waiting() {
    var list = empty ? [] : d.proposals;
    var inner = list.length ? '<div class="part-list">' + list.map(proposal).join('') + '</div>'
      : emptyState(t.waitingNone, t.waitingNoneText, 'i-check');
    return '<section class="repairs-part" aria-labelledby="h-waiting">' + partHead('h-waiting', t.waiting, list.length, list.length > 0) + inner + '</section>';
  }

  function todoRow(r) {
    var doing = r[2] === 'doing';
    return '<li><a class="rrow" href="problem-detail.html"><span class="rrow-name">' + r[0] + '</span>' +
      (doing ? badge('info', 'i-wrench', t.statusDoing) : badge('', 'i-clock', t.statusTodo)) + icon('i-chevron-right', 'icon-sm') +
      '<span class="rrow-sub">' + r[1] + '</span>' +
      (r[3] ? '<span class="rrow-note">' + icon('i-send', 'icon-sm') + '<span>' + r[3] + '</span></span>' : '') + '</a></li>';
  }
  function todo() {
    var list = empty ? [] : d.todo;
    var inner = list.length ? '<div class="card card--flush"><ul class="rlist">' + list.map(todoRow).join('') + '</ul></div>'
      : emptyState(t.todoNone, t.todoNoneText, 'i-wrench');
    return '<section class="repairs-part" aria-labelledby="h-todo">' + partHead('h-todo', t.todo, list.length) + inner + '</section>';
  }

  var RESULT = {
    fixed: function (r) { return badge('ok', 'i-ok', t.fixedBadge); },
    back: function (r) { return badge('warn', 'i-warn', t.back); },
    failed: function (r) { return '<span class="badge badge--bad badge--wrap">' + icon('i-bad', 'icon-sm') + t.failed + ': ' + r[4] + '</span>'; },
    watching: function (r) { return badge('info', 'i-eye', t.watching); }
  };
  function historyRow(r) {
    var note = r[3] === 'failed' || !r[4] ? '' : '<span class="meta result-reason">' + r[4] + '</span>';
    return '<tr><td><a class="row-link cell-main" href="problem-detail.html">' + r[0] + '</a>' +
      '<span class="cell-sub">' + r[1] + ' · ' + r[2] + '</span></td>' +
      '<td class="col-opt">' + r[1] + '</td><td class="col-opt">' + r[2] + '</td>' +
      '<td>' + RESULT[r[3]](r) + note + '</td></tr>';
  }
  function history() {
    var rows = empty
      ? '<tr class="table-state"><td colspan="4"><div class="state">' + icon('i-list') + '<p class="state-title">' + t.historyNone + '</p><p>' + t.historyNoneText + '</p></div></td></tr>'
      : d.history.map(historyRow).join('');
    return '<section class="card card--flush" aria-labelledby="h-history">' +
      '<div class="card-head history-head"><h2 class="chart-title" id="h-history">' + t.history + '</h2>' +
      '<label class="search"><span class="search-label">' + t.search + '</span><input class="input" type="search" placeholder="' + t.searchPh + '"></label></div>' +
      '<div class="table-wrap"><table class="table"><caption class="sr-only">' + t.historyList + '</caption><thead><tr>' +
      '<th scope="col">' + t.colWhat + '</th><th scope="col" class="col-opt">' + t.colDid + '</th>' +
      '<th scope="col" class="col-opt">' + t.colWhen + '</th><th scope="col">' + t.colResult + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="card-foot"><span class="meta">' + (empty ? t.countNone : t.countPage) + '</span>' +
      '<div class="pager" role="group" aria-label="' + t.pagerLabel + '"><button type="button" class="btn btn-secondary" disabled>' + t.prev + '</button>' +
      '<button type="button" class="btn btn-secondary" disabled>' + t.next + '</button></div></div></section>';
  }

  function failure() {
    return '<section class="card state state--error" role="alert">' + icon('i-bad') + '<p class="state-title">' + t.errTitle + '</p><p>' + t.errText + '</p>' +
      '<button type="button" class="btn btn-secondary" data-goto-state="default">' + icon('i-refresh') + t.retry + '</button></section>';
  }

  document.getElementById('repairs-body').innerHTML = state === 'error' ? failure()
    : score() + '<div class="repairs-cols">' + waiting() + todo() + '</div>' + history();

  document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t[el.dataset.t]; });
  document.querySelectorAll('[data-more]').forEach(function (b) {
    b.addEventListener('click', function () {
      var why = document.getElementById(b.getAttribute('aria-controls')), open = b.getAttribute('aria-expanded') !== 'true';
      why.classList.toggle('is-clamped', !open);
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? t.less : t.more;
    });
  });
})();
