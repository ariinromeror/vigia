// "While you were away" on Home: title and two lines. ?state=away (with incidents) or ?state=calm. ?lang=es|en.
(function () {
  var TEXTS = {
    es: { title: 'Mientras no estabas', outages: '2 caídas', cut: '1 corte', problems: '3 problemas',
      calm: 'Todo tranquilo', backup: '1 copia hecha' },
    en: { title: 'While you were away', outages: '2 outages', cut: '1 cut', problems: '3 problems',
      calm: 'All quiet', backup: '1 backup done' }
  };
  var t = TEXTS[new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'es'];
  var calm = document.documentElement.dataset.state === 'calm';
  var line = calm ? t.calm : [t.outages, t.cut, t.problems].map(function (x) { return '<span class="away-seg">' + x + '</span>'; }).join(' · ');
  document.getElementById('h-away').textContent = t.title;
  document.getElementById('away-line').innerHTML = line;
  document.getElementById('away-row').classList.add(calm ? 'away-line--ok' : 'away-line--warn');
  document.getElementById('away-icon').innerHTML = '<use href="#' + (calm ? 'i-ok' : 'i-warn') + '"/>';
  document.getElementById('away-backup').textContent = t.backup;
})();
