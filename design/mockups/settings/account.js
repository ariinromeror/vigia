// Ajustes, section Cuenta: user, password, 6-digit code and open sessions.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="set-section" id="account" aria-labelledby="h-account">
  <h2 class="chart-title" id="h-account">Cuenta</h2>
  <p>Una sola persona entra en este panel. Cambiar la contraseña o el código pide el código actual.</p>
  <div class="card set-list">
    <div class="set-row">
      <span class="set-row-text"><span class="set-row-title">Usuario</span><span class="meta">Con él entras. No se puede cambiar.</span></span>
      <span class="mono">arin</span>
    </div>
    <div class="set-row">
      <span class="set-row-text"><span class="set-row-title">Contraseña</span><span class="meta">Cambiada el 29 nov.</span></span>
      <div class="set-row-actions"><button type="button" class="btn btn-secondary">Cambiar la contraseña</button></div>
    </div>
    <div class="set-row">
      <span class="set-row-text"><span class="set-row-title">Código de 6 cifras</span><span class="meta">App de códigos del iPhone, configurada el 29 nov.</span></span>
      <div class="set-row-actions"><button type="button" class="btn btn-secondary">Configurar de nuevo</button></div>
    </div>
    <div class="set-row">
      <span class="set-row-text">
        <span class="set-row-title">Sesiones abiertas</span>
        <span class="small"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-laptop"/></svg> mint, Firefox. Es esta.</span>
        <span class="small"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-phone"/></svg> iphone, app del panel. Usada hace 2&nbsp;h.</span>
        <span class="meta">Se cierran solas tras 30 min sin uso y, como mucho, a las 12&nbsp;h.</span>
      </span>
      <div class="set-row-actions"><button type="button" class="btn btn-secondary">Cerrar las demás</button></div>
    </div>
  </div>
</section>
`);
