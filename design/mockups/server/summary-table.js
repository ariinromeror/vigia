// Servidor: table with now / average / maximum of every measure (the charts' table view).
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="card card--flush" data-view="default error" aria-labelledby="h-table">
  <div class="card-head">
    <h2 class="chart-title" id="h-table">Resumen de las últimas 24 h</h2>
    <span class="meta">Medido cada minuto</span>
  </div>
  <div class="table-wrap">
    <table class="table">
      <thead>
        <tr><th scope="col">Medida</th><th scope="col" class="num">Ahora</th><th scope="col" class="num col-opt">Media</th><th scope="col" class="num col-opt">Máximo</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row" class="cell-main">Procesador</th><td class="num mono">14 %</td><td class="num mono col-opt">9 %</td><td class="num mono col-opt">58 %</td></tr>
        <tr><th scope="row" class="cell-main">Carga</th><td class="num mono">0,31</td><td class="num mono col-opt">0,26</td><td class="num mono col-opt">1,41</td></tr>
        <tr><th scope="row" class="cell-main">Memoria</th><td class="num mono">2,9 GB</td><td class="num mono col-opt">2,3 GB</td><td class="num mono col-opt">2,9 GB</td></tr>
        <tr><th scope="row" class="cell-main">Swap</th><td class="num mono">212 MB</td><td class="num mono col-opt">188 MB</td><td class="num mono col-opt">212 MB</td></tr>
        <tr><th scope="row" class="cell-main">Disco</th><td class="num mono">141 de 234 GB</td><td class="num mono col-opt muted">—</td><td class="num mono col-opt muted">—</td></tr>
        <tr><th scope="row" class="cell-main">Temperatura</th><td class="num mono">52 °C</td><td class="num mono col-opt">48 °C</td><td class="num mono col-opt">61 °C</td></tr>
        <tr><th scope="row" class="cell-main">Red, entrada</th><td class="num mono">1,2 Mb/s</td><td class="num mono col-opt">1,5 Mb/s</td><td class="num mono col-opt">17,8 Mb/s</td></tr>
        <tr><th scope="row" class="cell-main">Red, salida</th><td class="num mono">0,3 Mb/s</td><td class="num mono col-opt">0,6 Mb/s</td><td class="num mono col-opt">12,4 Mb/s</td></tr>
        <tr><th scope="row" class="cell-main">Batería</th><td class="num">100 %, enchufado</td><td class="num col-opt muted">—</td><td class="num col-opt muted">—</td></tr>
        <tr><th scope="row" class="cell-main">Salud del disco</th><td class="num"><span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Bien</span></td><td class="num col-opt muted" colspan="2">Desgaste 4 %, sin sectores dañados</td></tr>
        <tr><th scope="row" class="cell-main">Encendido</th><td class="num">21 días</td><td class="num col-opt muted">—</td><td class="num col-opt muted">—</td></tr>
      </tbody>
    </table>
  </div>
</section>
`);
