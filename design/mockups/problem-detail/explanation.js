// Detalle de problema: the AI explanation in its two versions, "Explícamelo simple" (state default)
// and "Versión técnica" (state technical). Both come from the same AI call and are cached.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
(function () {
  function head(simple, id) {
    return '<div class="explain-head">' +
      '<h2 class="chart-title" id="' + id + '">Qué está pasando</h2>' +
      '<div class="segmented" role="radiogroup" aria-label="Cómo explicarlo">' +
      '<button type="button" role="radio" aria-checked="' + simple + '" data-goto-state="default">Explícamelo simple</button>' +
      '<button type="button" role="radio" aria-checked="' + !simple + '" data-goto-state="technical">Versión técnica</button>' +
      '</div></div>';
  }
  var foot = '<p class="meta">Explicado por la IA a partir de los registros de nube de las últimas 2 horas. Confianza: media.</p>';

  document.currentScript.insertAdjacentHTML('beforebegin', `
<section class="card explain" aria-labelledby="h-simple" data-view="default touch queued norepo">
  ${head(true, 'h-simple')}
  <div class="explain-body">
    <p>nube está preparando vistas previas de muchas fotos nuevas a la vez. Cada vista previa ocupa memoria, como papeles que se amontonan en una mesa pequeña. Cuando termina, la memoria vuelve a bajar sola.</p>
    <h3>Por qué importa</h3>
    <p>Si llega al límite de 1,5&nbsp;GB, el sistema reinicia nube y tarda un rato en volver. El 14 de noviembre pasó eso y estuvo 1&nbsp;h 26&nbsp;min sin abrir.</p>
    <h3>Qué puedes hacer</h3>
    <ol class="explain-steps">
      <li>Espera media hora. Suele bajar sola cuando acaba con las fotos.</li>
      <li>Si sigue subiendo, reiníciala desde <a href="app-detail.html">su ficha</a>. No se pierde nada.</li>
      <li>Para que no vuelva, haz que prepare menos vistas previas a la vez. Los pasos están en la versión técnica.</li>
    </ol>
  </div>
  ${foot}
</section>

<section class="card explain" aria-labelledby="h-tech" data-view="technical">
  ${head(false, 'h-tech')}
  <div class="explain-body">
    <h3>Causa probable</h3>
    <p>El trabajo en segundo plano de Nextcloud (<code>cron.php</code>) está generando vistas previas de unos 1.240 archivos subidos a las 09:50. Cada proceso PHP con Imagick reserva hasta ~180&nbsp;MB y corren varios a la vez.</p>
    <h3>Componente</h3>
    <p>Contenedor <code>nube</code> (<code>nextcloud:29-apache</code>), límite de memoria 1,5&nbsp;GB. El servidor tiene 0,9&nbsp;GB libres.</p>
    <h3>Registro de la primera vez (14 nov.)</h3>
    <pre class="log-excerpt">PHP Fatal error: Allowed memory size of 536870912 bytes exhausted (tried to allocate 20971520 bytes) in /var/www/html/lib/private/Preview/Generator.php</pre>
    <h3>Pasos</h3>
    <ol class="explain-steps">
      <li>Mira si sigue subiendo: <code>docker stats nube</code>.</li>
      <li>Limita las vistas previas simultáneas: <code>occ config:system:set preview_concurrency_all --value=2 --type=integer</code>.</li>
      <li>Si se repite con pocas subidas, revisa <code>memory_limit</code> de PHP antes de subir el límite del contenedor.</li>
    </ol>
  </div>
  ${foot}
</section>
`);
})();
