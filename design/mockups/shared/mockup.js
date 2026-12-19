// Mockup only. The viewer passes ?theme=light|dark and ?state=… in the address.
// Links to other mockups keep the theme; [data-theme-value] buttons switch it.
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  root.dataset.theme = q.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.dataset.state = q.get('state') || 'default';
  root.lang = q.get('lang') === 'en' ? 'en' : 'es';
  document.addEventListener('DOMContentLoaded', function () {
    var opts = document.querySelectorAll('[data-theme-value]');
    opts.forEach(function (b) {
      b.setAttribute('aria-checked', String(b.dataset.themeValue === root.dataset.theme));
      b.addEventListener('click', function () {
        root.dataset.theme = b.dataset.themeValue;
        opts.forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); });
      });
    });
    // [data-goto-state="x"] buttons (e.g. a segmented control) reload the page in state x.
    document.querySelectorAll('[data-goto-state]').forEach(function (b) {
      b.addEventListener('click', function () {
        var u = new URL(location.href), s = b.dataset.gotoState;
        if (s === 'default') u.searchParams.delete('state'); else u.searchParams.set('state', s);
        u.searchParams.set('theme', root.dataset.theme);
        location.href = u.href;
      });
    });
    // [data-lang-value="es|en"] buttons reload the page in that language.
    document.querySelectorAll('[data-lang-value]').forEach(function (b) {
      b.setAttribute('aria-checked', String(b.dataset.langValue === root.lang));
      b.addEventListener('click', function () {
        var u = new URL(location.href);
        u.searchParams.set('lang', b.dataset.langValue);
        u.searchParams.set('theme', root.dataset.theme);
        location.href = u.href;
      });
    });
    document.querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (h.charAt(0) === '#' || /^[a-z]+:/i.test(h)) return;
      var u = new URL(h, location.href);
      u.searchParams.set('theme', root.dataset.theme);
      if (root.lang === 'en') u.searchParams.set('lang', 'en');
      a.href = u.href;
    });
  });
})();
