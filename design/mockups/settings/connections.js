// Ajustes, section Conexiones (PRD F12): AI keys, shown only by their last 4 characters,
// with a Probar button. Changing or deleting a key asks for the 6-digit code and is audited.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="set-section" id="connections" aria-labelledby="h-connections">
  <h2 class="chart-title" id="h-connections">Conexiones</h2>
  <p>Claves de servicios de fuera que usa la IA. Se guardan cifradas y nunca vuelven a mostrarse enteras. Cambiar o borrar una pide el código de 6 cifras y queda en la auditoría.</p>
  <div class="card set-list">
    <div class="set-row">
      <span class="set-row-text">
        <span class="set-row-title">Groq, la IA principal</span>
        <span class="small">Clave que termina en <span class="mono">k3Qd</span></span>
        <span class="small status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Funciona. Respondió en 0,8&nbsp;s, hoy a las 10:40.</span>
      </span>
      <div class="set-row-actions">
        <button type="button" class="btn btn-secondary">Probar</button>
        <button type="button" class="btn btn-secondary">Cambiar</button>
        <button type="button" class="btn btn-danger">Borrar</button>
      </div>
    </div>
    <div class="set-row">
      <span class="set-row-text">
        <span class="set-row-title">Claude, opcional</span>
        <span class="meta">Sin clave. Si añades una, se usa cuando Groq no responde.</span>
      </span>
      <div class="set-row-actions"><button type="button" class="btn btn-secondary"><svg class="icon" aria-hidden="true"><use href="#i-key"/></svg>Añadir una clave</button></div>
    </div>
  </div>
</section>
`);
