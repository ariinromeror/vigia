// Runs before the first paint, as an external file because the CSP forbids inline scripts.
// Same rule as src/theme/pick-theme.ts and src/i18n/pick-language.ts (keep them in step).
(function () {
  var root = document.documentElement;
  try {
    var theme = localStorage.getItem('vigia.theme');
    if (theme !== 'light' && theme !== 'dark') {
      theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    root.setAttribute('data-theme', theme);
    var lang = localStorage.getItem('vigia.lang');
    if (lang !== 'es' && lang !== 'en') {
      lang = 'en';
      var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
      for (var i = 0; i < list.length; i++) {
        var l = String(list[i]).toLowerCase();
        if (l.indexOf('es') === 0) { lang = 'es'; break; }
        if (l.indexOf('en') === 0) { lang = 'en'; break; }
      }
    }
    root.setAttribute('lang', lang);
  } catch (e) {
    root.setAttribute('data-theme', 'light');
  }
})();
