/* Scene drawings, form and behaviour. Approved mockup: open index.html, or index.html?theme=light. */
const ico=d=>`<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path d="${d}"/></svg>`;
const FACE=ico('M3 10V6a3 3 0 0 1 3-3h4M22 3h4a3 3 0 0 1 3 3v4M29 22v4a3 3 0 0 1-3 3h-4M10 29H6a3 3 0 0 1-3-3v-4M11 12v2M21 12v2M16 12v5h-1.500M11 21q5 4 10 0');
const KEY=ico('M4 16a6 6 0 1 0 12 0a6 6 0 1 0-12 0M16 16h13v5M24 16v4'),DOOR=ico('M13 4h14v24H13M4 16h15M14 11l5 5-5 5');
const T={es:{say:'El servidor de casa, siempre a la vista.',go:'Entrar',with:'con Face ID o huella',usepass:'Usar contraseña y código',useface:'Usar Face ID o huella',user:'Usuario',pass:'Contraseña',code:'Código de 6 cifras',see:'Ver',hide:'Ocultar',hint:'Pulsa la luz para cambiar el modo',lang:'English',wait:'Entrando',eu:'Escribe tu usuario.',ep:'Escribe tu contraseña.',ec:'Escribe las 6 cifras de tu app de códigos.',light:'Cambiar a modo claro',dark:'Cambiar a modo oscuro'},
en:{say:'Your home server, always in sight.',go:'Sign in',with:'with Face ID or fingerprint',usepass:'Use password and code',useface:'Use Face ID or fingerprint',user:'Username',pass:'Password',code:'6-digit code',see:'Show',hide:'Hide',hint:'Tap the light to change the mode',lang:'Español',wait:'Signing in',eu:'Enter your username.',ep:'Enter your password.',ec:'Enter the 6 digits from your code app.',light:'Switch to light mode',dark:'Switch to dark mode'}};
const t=k=>`<span data-t="${k}"></span>`;
const form=`<form class="form" novalidate><h1>Vigía</h1><p class="say" data-t="say"></p>
<div class="face"><button type="button" class="in" data-face><span class="cell">${FACE}</span><span><strong data-t="go"></strong><small data-t="with"></small></span></button><button type="button" class="other" data-swap>${KEY}${t('usepass')}</button></div>
<div class="pass"><div class="f"><label for="u" data-t="user"></label><input id="u" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="eu"><p class="err" id="eu" role="alert"></p></div>
<div class="f"><label for="p" data-t="pass"></label><div class="row"><input id="p" type="password" autocomplete="current-password" aria-describedby="ep"><button type="button" class="see" data-t="see"></button></div><p class="err" id="ep" role="alert"></p></div>
<div class="f"><label for="c" data-t="code"></label><div class="boxes">${'<i></i>'.repeat(6)}<input id="c" inputmode="numeric" maxlength="6" autocomplete="one-time-code" aria-describedby="ec"></div><p class="err" id="ec" role="alert"></p></div>
<button class="in"><span class="cell">${DOOR}</span><strong data-t="go"></strong></button><button type="button" class="other" data-swap>${FACE}${t('useface')}</button></div></form>`;
const lamp=(r,glass)=>`<g class="lamp" role="button" tabindex="0"><circle class="hit" r="${r}"/>${glass}<circle class="ring" r="${r-3}"/></g>`;
const stars='<svg class="stars" aria-hidden="true">'+[[6,120],[14,210],[23,90],[8,262],[42,40],[58,28],[90,250],[76,80],[84,220],[93,130]].map(([x,y],i)=>`<circle cx="${x}%" cy="${y}" r="${i%3?1.2:1.8}"/>`).join('')+'</svg>';
const bar='<div class="bar"><p class="hint" data-t="hint"></p><button class="lang" data-t="lang"></button></div>';
const VB='viewBox="-60 -56 120 336" preserveAspectRatio="xMidYMax meet"';
const page=()=>`<main class="page"><div class="scene">${bar}${stars}<div class="sea"></div>
<svg class="far" ${VB} aria-hidden="true"><path class="ray" d="M0 0L-1500 -170V210Z"/><path class="ray" d="M0 0L1500 -170V210Z"/></svg>
<svg class="near" ${VB}><path d="M-36 280L-22 30H22L36 280Z" fill="var(--tower)"/><path d="M-32.600 220L-29.300 160H29.300L32.600 220ZM-25.900 100L-22.600 40H22.600L25.900 100Z" fill="var(--band)"/><path d="M-9 280V248a9 9 0 0 1 18 0V280Z" fill="var(--iron)"/><path d="M-36 20H36V31H-36ZM-24 -20H24V22H-24Z" fill="var(--iron)"/><path d="M-27 -18L0 -44L27 -18ZM-1.500 -55H1.500V-40H-1.500Z" fill="var(--band)"/>${lamp(46,'<path class="glass" d="M-19 -15H19V17H-19Z"/>')}</svg></div>
<div class="land"><svg class="ground tallland" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 80C22 80 40 2 72 2S94 22 100 36V100H0Z" fill="var(--land)"/></svg>
<svg class="ground wide" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20C16 14 34 16 43 30C50 42 50 63 60 65H76C86 65 88 84 100 89V100H0Z" fill="var(--land)"/><path d="M42 100C54 92 60 82 74 82S90 92 100 95V100Z" fill="var(--land2)"/></svg>${form}</div></main>`;
document.body.innerHTML=page();
const root=document.documentElement;if(new URLSearchParams(location.search).get('theme')==='light')root.dataset.theme='light';const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
let lang='es',timer;const say=k=>T[lang][k];
function words(){root.lang=lang;$$('[data-t]').forEach(e=>e.textContent=say(e.dataset.t));$('.lamp').setAttribute('aria-label',say(root.dataset.theme==='dark'?'light':'dark'));
 ['eu','ep','ec'].forEach(id=>{if($('#'+id).textContent)$('#'+id).textContent=say(id)})}
function flip(){root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';clearTimeout(timer);const b=document.body.classList;b.remove('flick','turn');void document.body.offsetWidth;b.add('flick','turn','used');timer=setTimeout(()=>b.remove('flick'),600);words()}
const fields={u:v=>v.trim(),p:v=>v,c:v=>/^\d{6}$/.test(v)};
function mark(id,bad){const i=$('#'+id);i.closest('.f').classList.toggle('bad',bad);i.setAttribute('aria-invalid',bad);$('#e'+id).textContent=bad?say('e'+id):''}
function boxes(){const c=$('#c');c.value=c.value.replace(/\D/g,'').slice(0,6);$$('.boxes i').forEach((b,n)=>{b.textContent=c.value[n]||'';b.className=n===Math.min(c.value.length,5)?'on':''})}
function busy(b){const s=b.querySelector('strong');b.setAttribute('aria-busy',true);s.textContent=say('wait');setTimeout(()=>{b.removeAttribute('aria-busy');s.textContent=say('go')},1400)}
Object.keys(fields).forEach(id=>{const i=$('#'+id);i.addEventListener('input',()=>{if(id==='c')boxes();mark(id,false)});i.addEventListener('blur',()=>{if(i.value)mark(id,!fields[id](i.value))})});
document.addEventListener('click',e=>{const q=s=>e.target.closest(s);
 if(q('.lamp'))flip();if(q('.lang')){lang=lang==='es'?'en':'es';words()}
 if(q('[data-swap]')){const on=$('.page').classList.toggle('usepass');if(on)$('#u').focus({preventScroll:true});else $('[data-face]').focus({preventScroll:true})}
 if(q('.see')){const p=$('#p'),show=p.type==='password';p.type=show?'text':'password';q('.see').dataset.t=show?'hide':'see';words()}
 if(q('[data-face]'))busy(q('[data-face]'))});
document.addEventListener('keydown',e=>{if(e.target.closest('.lamp')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();flip()}});
$('.form').addEventListener('submit',e=>{e.preventDefault();const bad=Object.keys(fields).filter(id=>{const x=!fields[id]($('#'+id).value);mark(id,x);return x});if(bad[0])$('#'+bad[0]).focus();else busy($('.pass .in'))});
boxes();words();
