// Copias, tab Resumen: the last 30 nights as a strip, and the monthly restore test.
// Normal story: every night fine except 18 Nov (saved on the server, upload failed, it went up the
// next night). The error state adds tonight's failure at the end of the strip.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  function strip(lastFailed) {
    var spans = [];
    for (var day = 1; day <= 30; day++) {
      if (day === 18) spans.push('<span class="is-warn" title="18 nov.: copia guardada en el servidor, no subió fuera"></span>');
      else if (day === 30 && lastFailed) spans.push('<span class="is-down" title="Hoy: la copia no se hizo"></span>');
      else spans.push('<span></span>');
    }
    return '<div class="uptime-strip" role="img" aria-label="' +
      (lastFailed ? '28 noches bien, una solo en el servidor el 18 de noviembre y la de hoy fallida.'
                  : '29 noches bien y una solo en el servidor, el 18 de noviembre.') + '">' + spans.join('') + '</div>';
  }
  function nights(lastFailed) {
    return `
  <section class="section" aria-labelledby="h-nights-${lastFailed ? 'e' : 'd'}">
    <div class="section-head">
      <h2 class="chart-title" id="h-nights-${lastFailed ? 'e' : 'd'}">Últimas 30 noches</h2>
      <span class="legend"><span><i class="legend-ok"></i>Bien</span><span><i class="legend-warn"></i>Solo en el servidor</span>${lastFailed ? '<span><i class="legend-bad"></i>Falló</span>' : ''}</span>
    </div>
    ${strip(lastFailed)}
    <div class="uptime-axis meta" aria-hidden="true"><span>1 nov.</span><span>Hoy</span></div>
    <p class="small">El 18 de noviembre la copia se guardó en el servidor, pero la nube no respondió y no pudo subir fuera. Subió sola la noche siguiente.</p>
  </section>`;
  }
  var restore = `
  <section class="section" aria-labelledby="h-restore">
    <div class="section-head">
      <h2 class="chart-title" id="h-restore">Prueba de restauración</h2>
      <span class="meta">Una vez al mes</span>
    </div>
    <p>El 2 de noviembre se recuperó la copia del día 1 en un equipo de pruebas. Tardó 6&nbsp;min y los datos estaban completos.</p>
    <p class="notice">
      <svg class="icon icon-sm" aria-hidden="true"><use href="#i-rotate-ccw"/></svg>
      <span>Toca la prueba de este mes antes del 2 de diciembre. Si pasa la fecha, te llegará un aviso.</span>
    </p>
  </section>`;

  document.currentScript.insertAdjacentHTML('beforebegin',
    '<div class="detail-sections" data-view="default">' + nights(false) + restore + '</div>' +
    '<div class="detail-sections" data-view="error">' + nights(true) + restore.replace(/h-restore/g, 'h-restore-e') + '</div>');
})();
