// Detalle de app: «Reiniciar nube» confirmation that asks for the 6-digit code.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<!-- Restart confirmation: every action asks for the 6-digit code. -->
<div class="dialog-scrim" data-view="confirm" aria-hidden="true"></div>
<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-text" data-view="confirm">
  <h2 id="dlg-title">Reiniciar nube</h2>
  <p id="dlg-text">La app nube dejará de responder unos segundos mientras arranca de nuevo. No se borra nada.</p>
  <div class="field">
    <label class="field-label" for="dlg-code">Código de 6 cifras</label>
    <input class="input input--code" id="dlg-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
    <p class="field-hint">Míralo en tu app de códigos. Cambia cada 30 segundos.</p>
  </div>
  <div class="dialog-actions">
    <a class="btn btn-secondary" href="?">Cancelar</a>
    <button type="button" class="btn btn-primary"><svg class="icon" aria-hidden="true"><use href="#i-refresh"/></svg>Reiniciar nube</button>
  </div>
</div>
`);
