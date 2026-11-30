// Section nav of the settings pages (Alertas y reglas, Ajustes): each section is its own view.
// A click shows only that section (no scrolling down a long page), marks its link and keeps the
// choice in the address (?section=…). With no choice in the address, a mockup state that belongs
// to a section (data-states="…" on the <section>) opens it; otherwise the first one opens.
// Load it at the end of <body>.
(function () {
  var links = [].slice.call(document.querySelectorAll('.settings-nav a[href*="section="]'));
  if (!links.length) { console.error('section-nav.js: this page has no .settings-nav links'); return; }
  var ids = links.map(function (a) { return new URL(a.href, location.href).searchParams.get('section'); });
  var sections = ids.map(function (id) {
    var s = document.getElementById(id);
    if (!s) console.error('section-nav.js: no section with id "' + id + '"');
    return s;
  });

  function show(i) {
    sections.forEach(function (s, j) { if (s) s.hidden = j !== i; });
    links.forEach(function (a, j) {
      if (j === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    var u = new URL(location.href);
    u.searchParams.set('section', ids[i]);
    history.replaceState(null, '', u.href); // state buttons and reloads keep the section
  }
  function firstToShow() {
    var asked = new URLSearchParams(location.search).get('section');
    if (asked) {
      if (ids.indexOf(asked) >= 0) return ids.indexOf(asked);
      console.error('section-nav.js: ?section=' + asked + ' matches no section; showing the first');
    }
    var state = document.documentElement.dataset.state;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i] && (sections[i].dataset.states || '').split(' ').indexOf(state) >= 0) return i;
    }
    return 0;
  }

  links.forEach(function (a, i) {
    a.addEventListener('click', function (e) {
      if (!sections[i]) return;
      e.preventDefault();
      show(i);
      window.scrollTo(0, 0); // only this page; never the viewer around it
    });
  });
  show(firstToShow());
})();
