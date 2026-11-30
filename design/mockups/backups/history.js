// Copias, tab Historial: the 14 copies kept on the server, newest first.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  var OK = '<span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Bien</span>';
  var LOCAL = '<span class="badge badge--warn"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-warn"/></svg>Solo en el servidor</span>';
  // [night, minutes, size GB, off-site text]; night 18 is the one that did not go up.
  var ROWS = [
    ['hoy, 30 nov.', 21, '3,2'], ['29 nov.', 20, '3,2'], ['28 nov.', 22, '3,2'], ['27 nov.', 20, '3,1'],
    ['26 nov.', 19, '3,1'], ['25 nov.', 21, '3,1'], ['24 nov.', 20, '3,1'], ['23 nov.', 20, '3,1'],
    ['22 nov.', 19, '3,0'], ['21 nov.', 20, '3,0'], ['20 nov.', 19, '3,0'], ['19 nov.', 24, '3,0', 'Sí, también la del 18'],
    ['18 nov.', 19, '3,0', 'No: la nube no respondió', true], ['17 nov.', 19, '3,0']
  ];
  var rows = ROWS.map(function (r) {
    var off = r[3] || 'Sí';
    var offCell = r[4]
      ? '<span class="status-text status-text--warn"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-warn"/></svg>' + off + '</span>'
      : '<span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>' + off + '</span>';
    return '      <tr>' +
      '<td class="cell-main">' + r[0] + '<span class="cell-sub">' + r[2] + '&nbsp;GB en ' + r[1] + ' min</span></td>' +
      '<td>' + (r[4] ? LOCAL : OK) + '</td>' +
      '<td class="num mono col-opt">' + r[1] + ' min</td>' +
      '<td class="num mono col-opt">' + r[2] + '&nbsp;GB</td>' +
      '<td class="col-opt">' + offCell + '</td></tr>';
  }).join('\n');

  document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="card card--flush" aria-labelledby="h-history" data-view="history">
  <div class="card-head">
    <h2 class="chart-title" id="h-history">Copias guardadas en el servidor</h2>
    <span class="meta">Se borran solas a los 14 días</span>
  </div>
  <div class="table-wrap">
    <table class="table">
      <thead>
        <tr>
          <th scope="col" aria-sort="descending"><span class="th-sort">Noche<svg class="icon" aria-hidden="true"><use href="#i-arrow-down"/></svg></span><span class="sr-only">, primero la más reciente</span></th>
          <th scope="col">Estado</th>
          <th scope="col" class="num col-opt">Tardó</th>
          <th scope="col" class="num col-opt">Tamaño</th>
          <th scope="col" class="col-opt">Fuera del servidor</th>
        </tr>
      </thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>
  <div class="card-foot">
    <span class="meta">1–14 de 14 copias</span>
    <div class="pager">
      <button type="button" class="btn btn-secondary" disabled>Anterior</button>
      <button type="button" class="btn btn-secondary" disabled>Siguiente</button>
    </div>
  </div>
</section>
`);
})();
