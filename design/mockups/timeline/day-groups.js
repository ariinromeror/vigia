// Línea de tiempo: sample events grouped by day, newest first (same story as every mockup).
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  // Type → [icon, tone, word]. The word is the Tipo column; the icon repeats it beside the sentence.
  var TYPE = {
    down: ['i-bad', 'bad', 'Caída'],
    problem: ['i-warn', 'warn', 'Problema'],
    action: ['i-check', 'ok', 'Acción'],
    internet: ['i-wifi-off', 'info', 'Corte de internet'],
    maintenance: ['i-wrench', 'info', 'Mantenimiento']
  };
  // [day label, [[time, type, sentence, meta, lasted], …]]
  var DAYS = [
    ['Hoy, lunes 30 de noviembre', [
      ['09:58', 'problem', 'Vuelve el problema «Memoria alta en nube».', 'Ya pasó el 14 de noviembre.', ''],
      ['08:30', 'action', 'Marcaste como resuelto «El sistema cerró fotos por falta de memoria».', '', ''],
      ['03:12', 'down', 'fotos se cayó y volvió sola.', 'Era el problema de memoria del 21 de noviembre.', '2 min'],
      ['02:05', 'internet', 'Sin internet en casa. Las apps siguieron funcionando dentro de casa.', 'Vigía te avisó al volver, a las 02:11.', '6 min']
    ]],
    ['Ayer, domingo 29 de noviembre', [
      ['18:12', 'action', 'Reiniciaste la app web con tu código.', 'Durante el mantenimiento.', ''],
      ['18:00', 'maintenance', 'Mantenimiento de todo el servidor. Los avisos quedaron en silencio.', 'Terminó solo a las 18:40.', '40 min']
    ]],
    ['Viernes 27 de noviembre', [
      ['11:02', 'problem', 'Problema nuevo: vigia-api no puede hablar con vigia-db.', 'Resuelto el mismo día.', ''],
      ['11:00', 'down', 'vigia-db se cayó mientras se actualizaba el panel.', '', '3 min']
    ]]
  ];
  var html = DAYS.map(function (d) {
    var rows = d[1].map(function (e) {
      var t = TYPE[e[1]];
      var meta = e[3] ? '<span class="meta">' + e[3] + '</span>' : '';
      var lasted = e[4] ? '<span class="cell-sub">Duró ' + e[4] + '</span>' : '';
      return '  <tr>\n' +
        '    <td class="cell-time">' + e[0] + '</td>\n' +
        '    <td><div class="what what--' + t[1] + '"><svg class="icon" aria-hidden="true"><use href="#' + t[0] + '"/></svg>' +
        '<span class="what-text"><span>' + e[2] + '</span>' + meta + lasted + '</span></div></td>\n' +
        '    <td class="col-opt">' + t[2] + '</td>\n' +
        '    <td class="num col-opt">' + (e[4] || '<span class="muted">—</span>') + '</td>\n' +
        '  </tr>';
    }).join('\n');
    return '<tbody data-view="default">\n  <tr class="row-day"><th colspan="4" scope="rowgroup">' + d[0] + '</th></tr>\n' + rows + '\n</tbody>';
  }).join('\n');
  document.currentScript.insertAdjacentHTML('beforebegin', html);
})();
