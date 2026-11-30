// Ajustes, section Notificaciones (PRD F5): phone alerts on/off, the device that gets them,
// the test notification and the external watchdog that emails if Vigía goes silent.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="set-section" id="notifications" data-states="sent" aria-labelledby="h-notifications">
  <h2 class="chart-title" id="h-notifications">Notificaciones</h2>
  <p>Los avisos te llegan al móvil aunque el panel esté cerrado. Qué te avisa, y cuándo, se elige en <a href="alerts.html">Alertas y reglas</a>.</p>
  <div class="card set-list">
    <div class="switch-row">
      <span class="switch-text"><span class="switch-label" id="sw-push">Avisos al móvil</span><span class="meta">Se guarda al momento.</span></span>
      <button type="button" class="switch" role="switch" aria-checked="true" aria-labelledby="sw-push"><span class="switch-thumb"></span></button>
    </div>
    <div class="set-row">
      <span class="set-row-text">
        <span class="set-row-title">Dónde llegan</span>
        <span class="small"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-phone"/></svg> iphone, app del panel en la pantalla de inicio. Activado el 29 nov.</span>
      </span>
      <div class="set-row-actions"><button type="button" class="btn btn-secondary" data-goto-state="sent"><svg class="icon" aria-hidden="true"><use href="#i-send"/></svg>Enviar notificación de prueba</button></div>
    </div>
    <div class="set-row">
      <span class="set-row-text">
        <span class="set-row-title">Vigilante externo</span>
        <span class="small">Si Vigía deja de dar señales durante 3 min, te escribe a <span class="mono">alertas@mimbri.com</span>.</span>
        <span class="small status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Última señal hace 20&nbsp;s</span>
      </span>
    </div>
  </div>
</section>
`);
