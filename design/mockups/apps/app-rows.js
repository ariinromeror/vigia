// Apps: the eight sample rows of the table (sample data, same story as every mockup).
// Mockup include: puts this markup where its <script> tag sits (works from file://).
document.currentScript.insertAdjacentHTML('beforebegin', `
<tbody data-view="default">
  <tr>
    <td><a class="row-link cell-main" href="app-detail.html">nube</a><span class="cell-img mono" title="nextcloud:29-apache">nextcloud:29-apache</span><span class="cell-sub">1,1 GB de memoria</span></td>
    <td><span class="badge badge--warn"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-warn"/></svg>Memoria alta</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Responde</span></td>
    <td class="num mono col-opt">12 %</td>
    <td class="num mono col-opt">1,1 GB</td>
    <td class="num mono col-opt">0</td>
    <td class="col-opt">12 días</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">copias</a><span class="cell-img mono" title="restic/restic:0.17.3">restic/restic:0.17.3</span><span class="cell-sub">Vuelve a las 04:00</span></td>
    <td><span class="badge"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-stop"/></svg>Parada</span></td>
    <td class="col-opt"><span class="status-text status-text--none"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-info"/></svg>Sin comprobar</span></td>
    <td class="num mono col-opt">0 %</td>
    <td class="num mono col-opt">0 MB</td>
    <td class="num mono col-opt">0</td>
    <td class="col-opt muted">Se paró a las 04:21</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">caddy</a><span class="cell-img mono" title="caddy:2.8-alpine">caddy:2.8-alpine</span><span class="cell-sub">31 MB de memoria</span></td>
    <td><span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Funciona</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Responde</span></td>
    <td class="num mono col-opt">0 %</td>
    <td class="num mono col-opt">31 MB</td>
    <td class="num mono col-opt">0</td>
    <td class="col-opt">3 días</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">fotos</a><span class="cell-img mono" title="ghcr.io/immich-app/immich-server:v1.119.1">immich-server:v1.119.1</span><span class="cell-sub">610 MB de memoria</span></td>
    <td><span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Funciona</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Responde</span></td>
    <td class="num mono col-opt">4 %</td>
    <td class="num mono col-opt">610 MB</td>
    <td class="num mono col-opt">2</td>
    <td class="col-opt">7 h</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">vigia-api</a><span class="cell-img mono" title="vigia-api:0.1.0">vigia-api:0.1.0</span><span class="cell-sub">88 MB de memoria</span></td>
    <td><span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Funciona</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Responde</span></td>
    <td class="num mono col-opt">2 %</td>
    <td class="num mono col-opt">88 MB</td>
    <td class="num mono col-opt">0</td>
    <td class="col-opt">3 días</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">vigia-db</a><span class="cell-img mono" title="postgres:16-alpine">postgres:16-alpine</span><span class="cell-sub">96 MB de memoria</span></td>
    <td><span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Funciona</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Responde</span></td>
    <td class="num mono col-opt">1 %</td>
    <td class="num mono col-opt">96 MB</td>
    <td class="num mono col-opt">0</td>
    <td class="col-opt">3 días</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">vigia-web</a><span class="cell-img mono" title="vigia-web:0.1.0">vigia-web:0.1.0</span><span class="cell-sub">18 MB de memoria</span></td>
    <td><span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Funciona</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Responde</span></td>
    <td class="num mono col-opt">0 %</td>
    <td class="num mono col-opt">18 MB</td>
    <td class="num mono col-opt">0</td>
    <td class="col-opt">3 días</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">web</a><span class="cell-img mono" title="nginx:1.27-alpine">nginx:1.27-alpine</span><span class="cell-sub">24 MB de memoria</span></td>
    <td><span class="badge badge--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Funciona</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Responde</span></td>
    <td class="num mono col-opt">1 %</td>
    <td class="num mono col-opt">24 MB</td>
    <td class="num mono col-opt">0</td>
    <td class="col-opt">12 días</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">tienda-demo</a><span class="badge badge--info"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-cloud"/></svg>En Render</span><span class="cell-img mono" title="tienda-demo.onrender.com">tienda-demo.onrender.com</span><span class="cell-sub">Despertó en 38 s</span></td>
    <td><span class="badge badge--info"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-pause"/></svg>Dormida</span></td>
    <td class="col-opt"><span class="status-text status-text--ok"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-ok"/></svg>Despertó en 38 s</span></td>
    <td class="num mono col-opt">—</td>
    <td class="num mono col-opt">—</td>
    <td class="num mono col-opt">—</td>
    <td class="col-opt muted">Comprobada hace 4 min</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
  <tr>
    <td><a class="row-link cell-main" href="#">blog-api</a><span class="badge badge--info"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-cloud"/></svg>En Render</span><span class="cell-img mono" title="blog-api.onrender.com">blog-api.onrender.com</span><span class="cell-sub">Sin respuesta desde las 09:12</span></td>
    <td><span class="badge badge--bad"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-bad"/></svg>Caída</span></td>
    <td class="col-opt"><span class="status-text status-text--bad"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-bad"/></svg>Sin respuesta</span></td>
    <td class="num mono col-opt">—</td>
    <td class="num mono col-opt">—</td>
    <td class="num mono col-opt">—</td>
    <td class="col-opt muted">Comprobada hace 4 min</td>
    <td class="cell-go"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-chevron-right"/></svg></td>
  </tr>
</tbody>
`);
