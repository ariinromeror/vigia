// Ajustes, section Mantenimiento (PRD F13.4): silence alerts for one app or for everything,
// for a chosen time; it ends by itself. State default = form; state maintenance = running.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="set-section" id="maintenance" data-states="maintenance" aria-labelledby="h-maintenance">
  <h2 class="chart-title" id="h-maintenance">Mantenimiento</h2>
  <p>Silencia los avisos mientras arreglas algo. Se acaba solo, queda en la auditoría y el semáforo de Inicio lo muestra.</p>

  <div class="card set-list" data-view="default sent">
    <div class="set-row set-row--fields">
      <label class="field">
        <span class="field-label">Qué silenciar</span>
        <select class="input">
          <option>Todo el servidor</option>
          <option>nube</option>
          <option>fotos</option>
          <option>web</option>
          <option>copias</option>
        </select>
      </label>
      <div class="field">
        <span class="field-label" id="l-span">Durante</span>
        <div class="segmented" role="radiogroup" aria-labelledby="l-span">
          <button type="button" role="radio" aria-checked="false">30 min</button>
          <button type="button" role="radio" aria-checked="true">1 h</button>
          <button type="button" role="radio" aria-checked="false">2 h</button>
          <button type="button" role="radio" aria-checked="false">4 h</button>
        </div>
      </div>
    </div>
    <div class="set-foot">
      <button type="button" class="btn btn-primary" data-goto-state="maintenance"><svg class="icon" aria-hidden="true"><use href="#i-wrench"/></svg>Empezar el mantenimiento</button>
      <span class="meta">Si empieza ahora, se acaba solo a las 11:45.</span>
    </div>
  </div>

  <div class="card set-list" data-view="maintenance">
    <div class="set-row">
      <div class="notice">
        <svg class="icon" aria-hidden="true"><use href="#i-wrench"/></svg>
        <div>
          <p class="notice-title">En mantenimiento hasta las 11:45: todo el servidor</p>
          <p>Los avisos no llegan al móvil. Lo que pase mientras tanto sigue apuntándose y lo verás al terminar.</p>
        </div>
      </div>
    </div>
    <div class="set-foot">
      <button type="button" class="btn btn-primary" data-goto-state="default">Terminar ahora</button>
      <button type="button" class="btn btn-secondary">Alargar 30 min</button>
    </div>
  </div>
</section>
`);
