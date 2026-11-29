// Servidor: the four smaller charts (load, memory and swap, temperature, network).
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<div class="charts" data-view="default error">
  <section class="card chart" aria-labelledby="h-load">
    <div class="chart-head">
      <h2 class="chart-title" id="h-load">Carga</h2>
      <p class="chart-now">Ahora <strong>0,31</strong></p>
    </div>
    <p class="meta">Cuántas tareas esperan al procesador. Con 2 núcleos, hasta 2 va bien.</p>
    <div class="plot-wrap">
      <div class="y-axis" aria-hidden="true"><span style="top:0%">2</span><span style="top:50%">1</span><span style="top:100%">0</span></div>
      <div class="plot" role="img" aria-label="Carga en las últimas 24 horas: por debajo de 0,5 salvo un pico de 1,41 a las 04:00.">
        <svg viewBox="0 0 288 100" preserveAspectRatio="none" aria-hidden="true">
          <line class="grid-line" x1="0" x2="288" y1="0" y2="0"/>
          <line class="grid-line" x1="0" x2="288" y1="50" y2="50"/>
          <line class="grid-line" x1="0" x2="288" y1="100" y2="100"/>
          <polyline class="series" points="0,91.1 3,90.6 6,89.1 9,88.9 12,88.7 15,89.4 18,89.5 21,88.9 24,88.9 27,87.5 30,87.9 33,88.4 36,87.9 39,86.9 42,88.7 45,87.8 48,87.0 51,85.8 54,85.9 57,87.0 60,86.7 63,88.6 66,87.3 69,88.7 72,89.6 75,89.9 78,89.8 81,88.7 84,89.6 87,89.6 90,89.2 93,89.5 96,88.8 99,89.9 102,88.8 105,85.0 108,82.9 111,83.2 114,83.3 117,85.4 120,87.2 123,87.0 126,85.8 129,86.4 132,87.4 135,88.2 138,88.7 141,87.9 144,87.9 147,87.4 150,87.4 153,90.5 156,89.9 159,89.9 162,91.6 165,91.2 168,92.8 171,91.6 174,89.9 177,89.5 180,89.1 183,90.7 186,90.8 189,91.3 192,90.5 195,90.7 198,77.8 201,83.4 204,87.3 207,35.1 210,29.6 213,65.4 216,76.0 219,81.3 222,84.6 225,88.3 228,89.6 231,90.2 234,92.2 237,92.6 240,92.8 243,93.0 246,92.4 249,90.4 252,91.3 255,90.7 258,90.0 261,87.4 264,88.4 267,88.7 270,88.7 273,88.2 276,88.0 279,86.6 282,84.3 285,83.6 288,84.5"/>
        </svg>
      </div>
      <div class="x-axis" aria-hidden="true">
        <span style="left:5.2%">12:00</span><span style="left:55.2%">00:00</span><span class="x-end" style="left:100%">Ahora</span>
      </div>
    </div>
  </section>

  <section class="card chart" aria-labelledby="h-mem">
    <div class="chart-head">
      <h2 class="chart-title" id="h-mem">Memoria y swap</h2>
      <p class="chart-now">Ahora <strong>2,9&nbsp;GB</strong></p>
    </div>
    <div class="legend"><span><i></i>Memoria</span><span><i class="is-quiet"></i>Swap (reserva en el disco)</span></div>
    <div class="plot-wrap">
      <div class="y-axis" aria-hidden="true"><span style="top:0%">4 GB</span><span style="top:50%">2 GB</span><span style="top:100%">0</span></div>
      <div class="plot" role="img" aria-label="Memoria usada: en torno a 2,3 GB, sube a 2,9 GB desde las 10:00. Swap estable, unos 200 MB.">
        <svg viewBox="0 0 288 100" preserveAspectRatio="none" aria-hidden="true">
          <line class="grid-line" x1="0" x2="288" y1="0" y2="0"/>
          <line class="grid-line" x1="0" x2="288" y1="50" y2="50"/>
          <line class="grid-line" x1="0" x2="288" y1="100" y2="100"/>
          <polyline class="series series--quiet" points="0,95.5 3,95.5 6,95.5 9,95.5 12,95.5 15,95.5 18,95.5 21,95.5 24,95.5 27,95.5 30,95.5 33,95.5 36,95.5 39,95.5 42,95.5 45,95.5 48,95.5 51,95.5 54,95.5 57,95.5 60,95.5 63,95.5 66,95.5 69,95.5 72,95.5 75,95.5 78,95.5 81,95.5 84,95.5 87,95.5 90,95.5 93,95.5 96,95.5 99,95.5 102,95.5 105,95.5 108,95.5 111,95.5 114,95.5 117,95.5 120,95.5 123,95.5 126,95.5 129,95.5 132,95.5 135,95.5 138,95.5 141,95.5 144,95.5 147,95.5 150,95.5 153,95.5 156,95.5 159,95.5 162,95.5 165,95.5 168,95.5 171,95.5 174,95.5 177,95.5 180,95.5 183,95.5 186,95.5 189,95.5 192,95.5 195,95.5 198,95.2 201,95.2 204,95.2 207,95.2 210,95.2 213,95.2 216,95.2 219,95.2 222,95.2 225,95.2 228,95.2 231,95.2 234,95.2 237,95.2 240,95.3 243,95.2 246,95.3 249,95.2 252,95.2 255,95.2 258,95.2 261,95.2 264,95.2 267,95.2 270,95.2 273,95.2 276,95.2 279,95.2 282,95.0 285,94.9 288,94.8"/>
          <polyline class="series" points="0,40.6 3,40.4 6,41.3 9,40.5 12,40.2 15,40.4 18,40.4 21,40.8 24,41.2 27,40.4 30,41.0 33,40.4 36,40.2 39,40.9 42,40.9 45,40.2 48,40.5 51,41.2 54,41.2 57,41.2 60,40.2 63,40.4 66,41.2 69,40.3 72,40.1 75,40.6 78,40.9 81,40.7 84,41.2 87,41.4 90,40.2 93,40.6 96,40.7 99,40.2 102,40.8 105,40.3 108,40.3 111,41.1 114,41.1 117,41.0 120,41.1 123,40.6 126,41.1 129,40.9 132,41.2 135,40.2 138,40.9 141,40.8 144,40.6 147,40.2 150,40.8 153,42.5 156,43.0 159,43.0 162,43.0 165,43.6 168,43.1 171,43.4 174,43.6 177,42.6 180,43.4 183,43.0 186,42.7 189,42.9 192,43.2 195,43.0 198,56.7 201,52.6 204,49.7 207,41.7 210,42.8 213,45.3 216,42.7 219,43.0 222,42.9 225,42.7 228,42.5 231,43.1 234,42.9 237,43.0 240,43.0 243,42.8 246,43.1 249,43.0 252,43.0 255,42.4 258,42.8 261,40.3 264,40.2 267,41.1 270,40.7 273,40.2 276,40.3 279,38.7 282,34.5 285,30.5 288,27.5"/>
        </svg>
        <div class="threshold" style="top:5%"><span>Total 3,8 GB</span></div>
      </div>
      <div class="x-axis" aria-hidden="true">
        <span style="left:5.2%">12:00</span><span style="left:55.2%">00:00</span><span class="x-end" style="left:100%">Ahora</span>
      </div>
    </div>
  </section>

  <section class="card chart" aria-labelledby="h-temp">
    <div class="chart-head">
      <h2 class="chart-title" id="h-temp">Temperatura</h2>
      <p class="chart-now">Ahora <strong>52&nbsp;°C</strong></p>
    </div>
    <div class="plot-wrap">
      <div class="y-axis" aria-hidden="true"><span style="top:0%">90 °C</span><span style="top:50%">60 °C</span><span style="top:100%">30 °C</span></div>
      <div class="plot" role="img" aria-label="Temperatura del procesador: entre 45 y 52 °C, con un máximo de 61 °C a las 04:00.">
        <svg viewBox="0 0 288 100" preserveAspectRatio="none" aria-hidden="true">
          <line class="grid-line" x1="0" x2="288" y1="0" y2="0"/>
          <line class="grid-line" x1="0" x2="288" y1="50" y2="50"/>
          <line class="grid-line" x1="0" x2="288" y1="100" y2="100"/>
          <polyline class="series" points="0,68.9 3,68.1 6,67.8 9,68.6 12,68.5 15,68.8 18,69.8 21,69.1 24,69.8 27,68.0 30,69.4 33,69.5 36,69.3 39,67.3 42,68.1 45,68.4 48,68.7 51,68.4 54,68.7 57,68.6 60,68.5 63,69.0 66,68.4 69,67.7 72,67.8 75,68.7 78,69.1 81,67.1 84,69.1 87,68.6 90,69.2 93,68.8 96,68.4 99,68.9 102,69.5 105,66.1 108,66.4 111,67.1 114,67.6 117,68.5 120,69.3 123,69.6 126,68.4 129,68.7 132,68.5 135,68.2 138,67.8 141,67.6 144,67.7 147,67.9 150,68.0 153,74.0 156,72.3 159,73.6 162,73.2 165,72.9 168,74.7 171,72.3 174,72.1 177,72.9 180,72.3 183,72.8 186,73.7 189,73.1 192,73.1 195,72.6 198,63.4 201,72.0 204,73.1 207,48.3 210,51.7 213,70.3 216,73.6 219,73.6 222,73.6 225,73.7 228,74.1 231,72.3 234,73.7 237,73.0 240,73.4 243,73.3 246,73.8 249,73.9 252,73.1 255,73.0 258,73.3 261,67.9 264,68.5 267,69.3 270,67.8 273,68.4 276,68.8 279,68.1 282,66.4 285,67.9 288,63.3"/>
        </svg>
        <div class="threshold" style="top:16.7%"><span>Aviso a 80 °C</span></div>
      </div>
      <div class="x-axis" aria-hidden="true">
        <span style="left:5.2%">12:00</span><span style="left:55.2%">00:00</span><span class="x-end" style="left:100%">Ahora</span>
      </div>
    </div>
  </section>

  <section class="card chart" aria-labelledby="h-net">
    <div class="chart-head">
      <h2 class="chart-title" id="h-net">Red</h2>
      <p class="chart-now">Ahora <strong>1,2&nbsp;Mb/s</strong> de entrada</p>
    </div>
    <div class="legend"><span><i></i>Entrada</span><span><i class="is-quiet"></i>Salida</span></div>
    <div class="plot-wrap">
      <div class="y-axis" aria-hidden="true"><span style="top:0%">20 Mb/s</span><span style="top:50%">10</span><span style="top:100%">0</span></div>
      <div class="plot" role="img" aria-label="Red: entrada casi siempre por debajo de 2 Mb/s con un pico de 17,8 Mb/s ayer a las 19:45; salida con un pico de 12,4 Mb/s a las 04:00.">
        <svg viewBox="0 0 288 100" preserveAspectRatio="none" aria-hidden="true">
          <line class="grid-line" x1="0" x2="288" y1="0" y2="0"/>
          <line class="grid-line" x1="0" x2="288" y1="50" y2="50"/>
          <line class="grid-line" x1="0" x2="288" y1="100" y2="100"/>
          <polyline class="series series--quiet" points="0,98.2 3,98.4 6,97.7 9,98.3 12,98.0 15,98.1 18,98.2 21,97.8 24,97.6 27,98.2 30,97.9 33,98.2 36,98.0 39,98.1 42,98.3 45,98.3 48,98.2 51,97.7 54,98.0 57,98.2 60,97.7 63,97.6 66,98.0 69,98.3 72,98.2 75,98.3 78,98.1 81,98.3 84,98.2 87,98.2 90,97.9 93,97.7 96,97.8 99,98.1 102,98.1 105,98.0 108,98.1 111,98.1 114,98.4 117,98.2 120,97.6 123,98.3 126,98.0 129,97.9 132,97.7 135,98.2 138,98.2 141,98.2 144,98.1 147,98.0 150,97.6 153,98.3 156,98.3 159,98.9 162,98.9 165,98.4 168,98.2 171,98.6 174,98.5 177,99.0 180,98.6 183,98.2 186,98.3 189,98.3 192,98.2 195,98.8 198,98.9 201,98.8 204,98.5 207,38.0 210,54.5 213,98.4 216,98.4 219,98.4 222,98.6 225,98.5 228,98.9 231,98.3 234,98.8 237,98.2 240,98.4 243,98.7 246,98.9 249,98.8 252,98.5 255,98.4 258,98.9 261,98.3 264,98.0 267,97.9 270,98.1 273,98.2 276,97.9 279,98.4 282,98.2 285,98.0 288,98.5"/>
          <polyline class="series" points="0,93.5 3,94.5 6,94.7 9,94.5 12,94.1 15,94.0 18,94.3 21,94.2 24,95.3 27,95.2 30,95.0 33,94.0 36,94.9 39,94.4 42,95.5 45,95.4 48,95.0 51,94.2 54,94.1 57,94.1 60,94.9 63,94.5 66,94.6 69,94.6 72,95.3 75,93.7 78,95.1 81,93.5 84,93.6 87,95.5 90,94.6 93,93.9 96,93.6 99,94.6 102,95.0 105,29.0 108,11.0 111,19.5 114,53.0 117,95.2 120,94.5 123,93.6 126,95.2 129,93.9 132,94.5 135,93.7 138,94.1 141,95.0 144,93.7 147,94.5 150,95.5 153,98.1 156,97.1 159,97.2 162,97.5 165,97.8 168,97.4 171,97.5 174,96.4 177,98.1 180,96.6 183,96.4 186,97.9 189,96.3 192,96.7 195,96.3 198,97.5 201,97.4 204,97.3 207,96.1 210,96.9 213,97.4 216,97.3 219,97.6 222,98.0 225,97.9 228,96.5 231,97.6 234,96.3 237,97.6 240,97.6 243,97.1 246,97.7 249,97.4 252,96.2 255,96.4 258,96.5 261,94.2 264,93.7 267,93.6 270,94.4 273,94.1 276,95.4 279,94.0 282,94.6 285,94.0 288,94.0"/>
        </svg>
      </div>
      <div class="x-axis" aria-hidden="true">
        <span style="left:5.2%">12:00</span><span style="left:55.2%">00:00</span><span class="x-end" style="left:100%">Ahora</span>
      </div>
    </div>
  </section>
</div>
`);
