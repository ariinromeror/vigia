// Ajustes, section Llave del Reparador: one key that lets Claude (on the person's computer) read reports and suggest
// fixes. It cannot approve. States: key (default), nokey, create (asks the 6-digit code), created (shown once), revoke.
// ?lang=es|en. Texts: repairs-texts.js. The sample key is obviously fake. Mockup include (works from file://).
(function () {
  var t = window.REPAIRS_TEXTS[new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es'];
  function icon(id) { return '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  var FAKE_KEY = 'vgr_AbCdEXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLE0000';
  var navLink = document.getElementById('nav-repairer');
  if (navLink) navLink.textContent = t.keyNav;

  var none = '<div class="card set-list" data-view="nokey create"><div class="set-row"><span class="set-row-text">' +
    '<span class="set-row-title">' + t.keyNone + '</span><span class="meta">' + t.keyNoneText + '</span></span>' +
    '<div class="set-row-actions"><a class="btn btn-primary" href="?state=create">' + icon('i-key') + t.createKey + '</a></div></div></div>';
  var have = '<div class="card set-list" data-view="default key created revoke"><div class="set-row"><span class="set-row-text">' +
    '<span class="set-row-title">' + t.keyName + '</span><span class="mono small">vgr_AbCd…</span><span class="meta">' + t.keyDetail + '</span></span>' +
    '<div class="set-row-actions"><a class="btn btn-danger" href="?state=revoke">' + t.revokeKey + '</a></div></div></div>';

  var create = '<div class="dialog-scrim" data-view="create" aria-hidden="true"></div>' +
    '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-create" aria-describedby="dlg-create-text" data-view="create">' +
    '<h2 id="dlg-create">' + t.createTitle + '</h2><p id="dlg-create-text">' + t.createText + '</p>' +
    '<div class="field"><label class="field-label" for="dlg-code">' + t.code + '</label>' +
    '<input class="input input--code" id="dlg-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><p class="field-hint">' + t.codeHint + '</p></div>' +
    '<div class="dialog-actions"><a class="btn btn-secondary" href="?state=nokey">' + t.cancel + '</a>' +
    '<a class="btn btn-primary" href="?state=created">' + icon('i-key') + t.createConfirm + '</a></div></div>';
  var made = '<div class="dialog-scrim" data-view="created" aria-hidden="true"></div>' +
    '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-made" aria-describedby="dlg-made-text" data-view="created">' +
    '<h2 id="dlg-made">' + t.madeTitle + '</h2><p id="dlg-made-text">' + t.madeText + '</p>' +
    '<code class="key-box">' + FAKE_KEY + '</code>' +
    '<p class="notice"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-warn"/></svg><span>' + t.madeWarn + '</span></p>' +
    '<div class="dialog-actions"><button type="button" class="btn btn-secondary">' + icon('i-copy') + t.copy + '</button>' +
    '<a class="btn btn-primary" href="?state=key">' + t.done + '</a></div></div>';
  var revoke = '<div class="dialog-scrim" data-view="revoke" aria-hidden="true"></div>' +
    '<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-revoke" aria-describedby="dlg-revoke-text" data-view="revoke">' +
    '<h2 id="dlg-revoke">' + t.revokeTitle + '?</h2><p id="dlg-revoke-text">' + t.revokeText + '</p>' +
    '<div class="dialog-actions"><a class="btn btn-secondary" href="?state=key" autofocus>' + t.keep + '</a>' +
    '<a class="btn btn-danger" href="?state=nokey">' + t.revokeConfirm + '</a></div></div>';

  document.currentScript.insertAdjacentHTML('beforebegin',
    '<section class="set-section" id="repairer" data-states="nokey key create created revoke" aria-labelledby="h-repairer">' +
    '<h2 class="chart-title" id="h-repairer">' + t.keyTitle + '</h2><p>' + t.keyIntro + '</p>' + none + have + '</section>' + create + made + revoke);
})();
