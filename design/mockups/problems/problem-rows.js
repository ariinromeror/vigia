// Problemas: the six sample rows (same story as every mockup: today 10:45, nube's memory problem
// came back at 09:58, fotos restarted at 03:12 and was marked as solved at 08:30).
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  var BADGE = {
    open: '<span class="badge badge--warn"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-warn"/></svg>Abierto</span>',
    solved: '<span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Resuelto</span>',
    ignored: '<span class="badge"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-x"/></svg>Ignorado</span>'
  };
  // [title, link, app and source, state, times, last, first, source]
  var ROWS = [
    ['Memoria alta en nube', 'problem-detail.html', 'nube', 'open', '2', 'hoy 10:44', '14 nov.', 'Registros de la app'],
    ['Muchas peticiones a una página que no existe (/favicon.ico)', '#', 'web', 'ignored', '312', 'hoy 10:30', '3 nov.', 'Registros de la app'],
    ['El sistema cerró fotos por falta de memoria', '#', 'fotos', 'solved', '2', 'hoy 03:12', '21 nov.', 'Sistema'],
    ['vigia-api no puede hablar con vigia-db', '#', 'vigia-api, vigia-db', 'solved', '3', '27 nov. 11:02', '27 nov.', 'Registros de la app'],
    ['Entradas por SSH fallidas', '#', 'servidor', 'solved', '3', '22 nov. 19:40', '22 nov.', 'Sistema'],
    ['La copia no se pudo subir fuera del servidor', '#', 'copias', 'solved', '1', '18 nov. 04:19', '18 nov.', 'Registros de la app']
  ];
  var rows = ROWS.map(function (r) {
    var times = r[4] === '1' ? '1 vez' : r[4] + ' veces';
    return '  <tr>\n' +
      '    <td><a class="row-link cell-main" href="' + r[1] + '">' + r[0] + '</a>' +
      '<span class="cell-img">' + r[2] + '</span>' +
      '<span class="cell-sub">' + r[2] + '. ' + times + ', la última ' + r[5] + '</span></td>\n' +
      '    <td>' + BADGE[r[3]] + '</td>\n' +
      '    <td class="num mono col-opt">' + r[4] + '</td>\n' +
      '    <td class="col-opt">' + r[5] + '</td>\n' +
      '    <td class="col-opt muted">' + r[6] + '</td>\n' +
      '    <td class="col-opt">' + r[7] + '</td>\n' +
      '    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>\n' +
      '  </tr>';
  }).join('\n');
  document.currentScript.insertAdjacentHTML('beforebegin', '<tbody data-view="default">\n' + rows + '\n</tbody>');
})();
