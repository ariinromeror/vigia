// Alertas y reglas: the default rules of the PRD (F5), grouped in four sections.
// Each rule = a switch (saves at once) + its numbers (saved with the section's button).
// A rule that is off hides its numbers. "Acción hecha" is off on purpose to show that state.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  var REPEAT = function (n, unit) { return ['No repetir en', n, unit || 'min']; };
  // [section id, title, sentence, [[rule id, title, sentence, on, [[label, value, unit], …]], …]]
  var SECTIONS = [
    ['power', 'Luz y batería', 'El portátil hace de servidor: si se va la luz, sigue un rato con su batería.', [
      ['r-power', 'Corte de luz', 'Avisa cuando el portátil deja el enchufe y pasa a batería.', true, [REPEAT(30)]],
      ['r-battery', 'Batería baja', 'Avisa si la batería baja del límite durante un corte.', true, [['Límite', 20, '%'], REPEAT(15)]]
    ]],
    ['apps', 'Apps', 'Los programas que corren en el servidor.', [
      ['r-down', 'App caída o en bucle', 'Avisa si una app deja de responder o se reinicia una y otra vez.', true, [['Bucle si se reinicia', 3, 'veces'], ['En', 10, 'min'], REPEAT(30)]],
      ['r-problem', 'Problema nuevo', 'Avisa cuando se abre un problema o vuelve uno resuelto.', true, [REPEAT(60)]]
    ]],
    ['server', 'Servidor', 'La máquina en sí: memoria, disco y temperatura.', [
      ['r-memory', 'Memoria alta', 'Avisa si la memoria pasa del límite un rato seguido.', true, [['Límite', 90, '%'], ['Durante', 5, 'min'], REPEAT(30)]],
      ['r-disk', 'Disco casi lleno', 'Avisa si el disco pasa del límite.', true, [['Límite', 85, '%'], REPEAT(6, 'h')]],
      ['r-temp', 'Temperatura alta', 'Avisa si el procesador se calienta demasiado.', true, [['Límite', 80, '°C'], ['Durante', 2, 'min'], REPEAT(30)]]
    ]],
    ['security', 'Seguridad', 'Quién entra y qué se hace en el panel y en el servidor.', [
      ['r-login', 'Entrada en el panel', 'Avisa cada vez que alguien entra, también cuando eres tú.', true, []],
      ['r-action', 'Acción hecha', 'Avisa cuando alguien reinicia, para o arranca una app.', false, [REPEAT(30)]],
      ['r-ssh', 'Entradas por SSH fallidas', 'Avisa si fallan varias entradas seguidas al servidor.', true, [['Límite', 5, 'fallos'], ['En', 10, 'min'], REPEAT(30)]]
    ]]
  ];

  function field(f) {
    return '<label class="unit-field"><span class="field-label">' + f[0] + '</span>' +
      '<span class="unit-input"><input class="input input--num" inputmode="numeric" value="' + f[1] + '">' + f[2] + '</span></label>';
  }
  function rule(r) {
    var fields = r[3] && r[4].length ? '<div class="rule-fields">' + r[4].map(field).join('') + '</div>' : '';
    return '<div class="rule">' +
      '<div class="switch-row">' +
      '<span class="switch-text"><span class="switch-label" id="' + r[0] + '">' + r[1] + '</span><span class="meta">' + r[2] + '</span></span>' +
      '<button type="button" class="switch" role="switch" aria-checked="' + r[3] + '" aria-labelledby="' + r[0] + '"><span class="switch-thumb"></span></button>' +
      '</div>' + fields + '</div>';
  }
  var html = SECTIONS.map(function (s) {
    return '<section class="set-section" id="' + s[0] + '" aria-labelledby="h-' + s[0] + '">' +
      '<h2 class="chart-title" id="h-' + s[0] + '">' + s[1] + '</h2>' +
      '<p>' + s[2] + '</p>' +
      '<div class="card set-list">' + s[3].map(rule).join('') +
      '<div class="set-foot"><button type="button" class="btn btn-secondary" disabled>Guardar cambios</button>' +
      '<span class="meta">Se activa al cambiar un número.</span></div>' +
      '</div></section>';
  }).join('\n');
  document.currentScript.insertAdjacentHTML('beforebegin', html);
})();
