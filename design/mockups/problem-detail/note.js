// Detalle de problema: the person's own note, shown beside the AI explanation when a problem
// comes back. The note is never sent to the AI (it may hold private details).
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<aside class="card note" aria-labelledby="h-note">
  <div class="note-head">
    <h2 class="chart-title" id="h-note">Tu nota</h2>
    <span class="meta">Escrita el 14 nov. a las 23:05</span>
  </div>
  <p class="note-text">Pasó al subir las fotos del viaje (unas 3.000). Reinicié nube y puse <code>preview_concurrency_all</code> a 2 en config.php.
Si vuelve: mira si se ha subido algo grande. Con eso baja sola en unos 40 min.</p>
  <div>
    <button type="button" class="btn btn-secondary"><svg class="icon" aria-hidden="true"><use href="#i-pencil"/></svg>Editar la nota</button>
  </div>
  <p class="notice">
    <svg class="icon icon-sm" aria-hidden="true"><use href="#i-lock"/></svg>
    <span>Tu nota no se envía a la IA. Puedes apuntar datos privados.</span>
  </p>
</aside>
`);
