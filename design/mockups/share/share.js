// Puts the scene together and writes the words over it.
const stop = (at, colour, opacity = 1) =>
  `<stop offset="${at}" stop-color="var(${colour})" stop-opacity="${opacity}"/>`;

const paints = `<defs>
  <linearGradient id="night" x2="0" y2="1">${stop(0, '--sky')}${stop(0.82, '--sky-low')}</linearGradient>
  <linearGradient id="water" x2="0" y2="1">${stop(0, '--sea')}${stop(1, '--sea-low')}</linearGradient>
  <linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="${f.x}" x2="0">
    ${stop(0, '--beam', 0.34)}${stop(0.5, '--beam', 0.13)}${stop(1, '--beam', 0.04)}</linearGradient>
  <radialGradient id="halo">${stop(0, '--lamp', 0.45)}${stop(1, '--lamp', 0)}</radialGradient>
</defs>`;

document.body.innerHTML = `<main class="card" style="width:${f.w}px;height:${f.h}px">
  <svg width="${f.w}" height="${f.h}" viewBox="0 0 ${f.w} ${f.h}" aria-hidden="true">
    ${paints}${sky()}${beam()}${coast()}${sea()}
    ${reflection(f.x, f.shore + 12, 46, 11)}${reflection(f.x - 160, f.shore + 14, 34, 17)}
    ${headland()}${house()}${lighthouse()}
  </svg>
  <div class="words" style="top:${f.top}px">
    <h1>Vig<span>í</span>a</h1>
    <p class="say">Cuida un servidor de casa<br>sin abrir ni un puerto a internet</p>
    ${f.demo ? '<p class="demo">Demo con datos inventados</p>' : ''}
  </div>
</main>`;
