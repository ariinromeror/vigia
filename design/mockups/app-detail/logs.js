// Detalle de app, tab Registros: live log viewer with filter, level switch and pause.
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<!-- Tab: Registros (live logs) -->
<section class="card card--flush" data-view="logs" aria-labelledby="h-logs">
  <h2 class="sr-only" id="h-logs">Registros de nube</h2>
  <div class="card-head toolbar">
    <label class="search">
      <span class="search-label">Filtrar</span>
      <input class="input" type="search" placeholder="Texto a buscar">
    </label>
    <div class="segmented" role="radiogroup" aria-label="Qué mostrar">
      <button type="button" role="radio" aria-checked="true">Todo</button>
      <button type="button" role="radio" aria-checked="false" tabindex="-1">Avisos</button>
      <button type="button" role="radio" aria-checked="false" tabindex="-1">Errores</button>
    </div>
    <div class="logs-live">
      <span class="live"><span class="live-dot" aria-hidden="true"></span>En directo</span>
      <button type="button" class="btn btn-secondary"><svg class="icon" aria-hidden="true"><use href="#i-pause"/></svg>Pausar</button>
    </div>
  </div>
  <div class="logs" role="log" aria-label="Últimas líneas de registro">
    <p class="log-line"><span class="log-time">10:41:07</span><span class="log-level log-level--info">info</span><span class="log-msg">GET /status.php 200, 238 ms</span></p>
    <p class="log-line"><span class="log-time">10:41:55</span><span class="log-level log-level--info">info</span><span class="log-msg">Preview generated for photos/2026/11/IMG_4821.HEIC (1024×768)</span></p>
    <p class="log-line"><span class="log-time">10:42:13</span><span class="log-level log-level--warn"><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>aviso</span><span class="log-msg">Memory usage is high: 1.02 GB of 1.50 GB limit</span></p>
    <p class="log-line"><span class="log-time">10:42:40</span><span class="log-level log-level--info">info</span><span class="log-msg">Preview generated for photos/2026/11/IMG_4822.HEIC (1024×768)</span></p>
    <p class="log-line"><span class="log-time">10:43:01</span><span class="log-level log-level--bad"><svg class="icon" aria-hidden="true"><use href="#i-bad"/></svg>error</span><span class="log-msg">PHP Fatal error: Allowed memory size of 536870912 bytes exhausted (tried to allocate 20971520 bytes) in /var/www/html/lib/private/Preview/Generator.php on line 342</span></p>
    <p class="log-line"><span class="log-time">10:43:02</span><span class="log-level log-level--info">info</span><span class="log-msg">Retrying preview for photos/2026/11/IMG_4823.HEIC</span></p>
    <p class="log-line"><span class="log-time">10:43:44</span><span class="log-level log-level--info">info</span><span class="log-msg">GET /status.php 200, 241 ms</span></p>
    <p class="log-line"><span class="log-time">10:44:10</span><span class="log-level log-level--warn"><svg class="icon" aria-hidden="true"><use href="#i-warn"/></svg>aviso</span><span class="log-msg">Background job took 96 s, longer than its 60 s interval</span></p>
    <p class="log-line"><span class="log-time">10:44:31</span><span class="log-level log-level--info">info</span><span class="log-msg">Preview generated for photos/2026/11/IMG_4823.HEIC (1024×768)</span></p>
    <p class="log-line"><span class="log-time">10:44:44</span><span class="log-level log-level--info">info</span><span class="log-msg">GET /status.php 200, 240 ms</span></p>
  </div>
  <div class="card-foot">
    <span class="meta">Últimas 200 líneas. Las nuevas aparecen abajo.</span>
  </div>
</section>
`);
