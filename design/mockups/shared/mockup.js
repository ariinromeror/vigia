// Mockup only. The viewer passes ?theme=light|dark and ?state=… in the address.
// Links to other mockups keep the theme; [data-theme-value] buttons switch it.
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  root.dataset.theme = q.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.dataset.state = q.get('state') || 'default';
  document.addEventListener('DOMContentLoaded', function () {
    var opts = document.querySelectorAll('[data-theme-value]');
    opts.forEach(function (b) {
      b.setAttribute('aria-checked', String(b.dataset.themeValue === root.dataset.theme));
      b.addEventListener('click', function () {
        root.dataset.theme = b.dataset.themeValue;
        opts.forEach(function (o) { o.setAttribute('aria-checked', String(o === b)); });
      });
    });
    document.querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      if (h.charAt(0) === '#' || /^[a-z]+:/i.test(h)) return;
      var u = new URL(h, location.href);
      u.searchParams.set('theme', root.dataset.theme);
      a.href = u.href;
    });
  });
})();
