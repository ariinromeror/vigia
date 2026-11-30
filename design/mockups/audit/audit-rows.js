// Auditoría: the first ten sample lines, newest first (same story as every mockup).
// Read-only: no row links, nothing to edit. "Desde" is the device name in Tailscale, never an IP.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  var RESULT = {
    ok: '<span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Hecho</span>',
    bad: '<span class="status-text status-text--bad"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-bad"/></svg>Rechazado</span>'
  };
  // [when, who, what, from, result]
  var ROWS = [
    ['hoy 10:31', 'arin', 'Entró en el panel', 'mint', 'ok'],
    ['hoy 08:30', 'arin', 'Marcó como resuelto «El sistema cerró fotos por falta de memoria»', 'iphone', 'ok'],
    ['hoy 08:29', 'arin', 'Entró en el panel', 'iphone', 'ok'],
    ['hoy 08:28', 'arin', 'Intento de entrada: el código de 6 cifras no era el correcto', 'iphone', 'bad'],
    ['ayer 18:40', 'Vigía', 'Terminó el mantenimiento (fin automático)', '', 'ok'],
    ['ayer 18:12', 'arin', 'Reinició la app web, con código', 'mint', 'ok'],
    ['ayer 18:00', 'arin', 'Empezó el mantenimiento de todo el servidor durante 40 min', 'mint', 'ok'],
    ['ayer 17:58', 'arin', 'Entró en el panel', 'mint', 'ok'],
    ['27 nov. 20:15', 'arin', 'Cambió la regla «Temperatura alta»: aviso a 80 °C en lugar de 85 °C', 'mint', 'ok'],
    ['27 nov. 20:12', 'arin', 'Desactivó la regla «Acción hecha»', 'mint', 'ok']
  ];
  var rows = ROWS.map(function (r) {
    var from = r[3] || '<span class="muted">el propio servidor</span>';
    var sub = r[1] + (r[3] ? ', desde ' + r[3] : '');
    return '  <tr>\n' +
      '    <td class="cell-time">' + r[0] + '</td>\n' +
      '    <td class="col-opt">' + r[1] + '</td>\n' +
      '    <td>' + r[2] + '<span class="cell-sub">' + sub + '</span></td>\n' +
      '    <td class="col-opt">' + from + '</td>\n' +
      '    <td>' + RESULT[r[4]] + '</td>\n' +
      '  </tr>';
  }).join('\n');
  document.currentScript.insertAdjacentHTML('beforebegin', '<tbody data-view="default">\n' + rows + '\n</tbody>');
})();
