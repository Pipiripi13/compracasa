// Compras de casa — app
{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS={
 papa:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="52" rx="20" ry="4" fill="rgba(0,0,0,.08)"/><ellipse cx="32" cy="34" rx="23" ry="16" fill="#b8854a"/><ellipse cx="29" cy="29" rx="15" ry="7" fill="#d6a86b"/><circle cx="21" cy="37" r="2.2" fill="#7d5428"/><circle cx="39" cy="31" r="2" fill="#7d5428"/><circle cx="43" cy="41" r="1.7" fill="#7d5428"/><circle cx="30" cy="43" r="1.5" fill="#7d5428"/></svg>',
 pollo:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="56" rx="20" ry="4" fill="rgba(0,0,0,.08)"/><path d="M36 36 L49 49" stroke="#efe3cc" stroke-width="7" stroke-linecap="round"/><circle cx="52" cy="47" r="5" fill="#efe3cc"/><circle cx="47" cy="53" r="5" fill="#efe3cc"/><ellipse cx="26" cy="26" rx="18" ry="16" transform="rotate(-35 26 26)" fill="#cf7a2c"/><ellipse cx="21" cy="21" rx="9" ry="5" transform="rotate(-35 21 21)" fill="#e9a356"/></svg>',
 bolsa:'<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="57" rx="20" ry="4" fill="rgba(0,0,0,.08)"/><path d="M24 22 a8 8 0 0 1 16 0" fill="none" stroke="#8c6b3f" stroke-width="3.5"/><path d="M14 22 h36 l-4 32 h-28z" fill="#d8b47c"/><path d="M14 22 h36 l-1 7 h-34z" fill="#c49d61"/></svg>'
};
const icon=k=>ICONS[k]||ICONS.bolsa;
const pic=i=>'<span class="ph">'+(typeof i.img==='string'&&/^img\/[a-z0-9-]+\.jpg$/.test(i.img)?'<img src="'+i.img+'" alt="" loading="lazy">':icon(i.icon))+'</span>';
const tick='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ago=t=>{if(!t)return '';const m=Math.round((Date.now()-t)/60000);if(m<1)return 'ahora mismo';if(m<60)return 'hace '+m+' min';const h=Math.round(m/60);if(h<24)return 'hace '+h+' h';const d=new Date(t);return d.toLocaleDateString('es-EC',{day:'numeric',month:'short'})};

const CATS=[['proteina','Proteínas'],['carbo','Carbohidratos'],['verdura','Verduras'],['fruta','Frutas'],['dulce','Dulce'],['limpieza','Limpieza'],['mascota','Mascota']];
const cidx=c=>{const k=CATS.findIndex(x=>x[0]===c);return k<0?99:k};
const cc=i=>cidx(i.cat)<99?' c-'+i.cat:'';
let filt='all',items=[],busy=false;
let pin=null;try{pin=localStorage.getItem('compras-pin')}catch(e){}
let owner=!!pin;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;

function setView(v){
  const view=v==='lista'?'lista':'pedir';
  for(const b of document.querySelectorAll('.tabs button'))b.setAttribute('aria-selected',b.dataset.v===view);
  $('v-pedir').hidden=view!=='pedir';$('v-lista').hidden=view!=='lista';
  if(location.hash!=='#'+view)history.replaceState(null,'','#'+view);
}
for(const b of document.querySelectorAll('.tabs button'))b.onclick=()=>setView(b.dataset.v);
window.addEventListener('hashchange',()=>setView(location.hash.slice(1)));
setView(location.hash.slice(1)||(owner?'lista':'pedir'));

function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),4000)}
function status(msg){$('status').textContent=msg||''}

async function api(path,data){
  const r=await fetch('/api/'+path,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(j.error||'Error'),{status:r.status});
  return j;
}
function apply(j){if(j&&Array.isArray(j.items)){items=j.items;render()}}

function render(){
  items.sort((a,b)=>cidx(a.cat)-cidx(b.cat)||(a.order||0)-(b.order||0));
  const present=CATS.filter(c=>items.some(i=>i.cat===c[0]));if(filt!=='all'&&!present.some(c=>c[0]===filt))filt='all';
  $('legend').innerHTML=`<li><button data-f="all" aria-pressed="${filt==='all'}">Todos</button></li>`+present.map(c=>`<li><button class="c-${c[0]}" data-f="${c[0]}" aria-pressed="${filt===c[0]}">${c[1]}</button></li>`).join('');
  const shown=filt==='all'?items:items.filter(i=>i.cat===filt);
  const pend=items.filter(i=>i.needed).sort((a,b)=>(a.requestedAt||0)-(b.requestedAt||0));
  $('dot').textContent=pend.length||'';
  document.title=(pend.length?'('+pend.length+') ':'')+'Compras de casa';
  $('grid').innerHTML=shown.length?shown.map(i=>`<button class="tile${cc(i)}${i.needed?' on':''}" data-id="${esc(i.id)}" aria-pressed="${!!i.needed}">${pic(i)}<span class="t"><b>${esc(i.name)}</b><small>${esc(i.desc||'')}</small><span class="st">${i.needed?'Avisado · '+esc(ago(i.requestedAt)):''}</span></span><span class="tick">${tick}</span></button>`).join(''):'<div class="empty">Todavía no hay productos en la lista.</div>';
  $('count').textContent=pend.length;
  $('alert').classList.toggle('ok',!pend.length);
  $('alertTxt').textContent=pend.length===0?'Nada pendiente. La cocina está completa.':pend.length===1?'producto por comprar':'productos por comprar';
  $('pend').innerHTML=pend.map(i=>`<li class="row${cc(i)}">${pic(i)}<div class="t"><b>${esc(i.name)}</b><small>${esc(i.desc||'')}</small><span>Pedido ${esc(ago(i.requestedAt))}</span></div><button class="btn" data-buy="${esc(i.id)}">Comprado</button></li>`).join('');
  $('allBought').hidden=pend.length<2;
  $('manage').hidden=!owner;
  $('prods').innerHTML=items.map(i=>`<li class="row${cc(i)}">${pic(i)}<div class="t"><b>${esc(i.name)}</b><small>${esc(i.desc||'')}</small></div><button class="btn red" data-del="${esc(i.id)}">Quitar</button></li>`).join('');
}



async function load(){
  if(busy)return;
  try{apply(await api('items'));status('')}
  catch(e){status('No se pudo cargar la lista. Revisa la conexión.')}
}
load();
setInterval(()=>{if(!document.hidden)load()},10000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});

$('legend').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;filt=b.dataset.f;render()});

$('grid').addEventListener('click',async e=>{
  const b=e.target.closest('.tile');if(!b||b.dataset.busy)return;
  const it=items.find(i=>i.id===b.dataset.id);if(!it)return;
  b.dataset.busy=1;busy=true;
  it.needed=!it.needed;it.requestedAt=it.needed?Date.now():null;render();
  try{apply(await api('toggle',{id:it.id}));if(it.needed)toast('Listo, avisado: '+it.name)}
  catch(err){toast('No se pudo enviar. Inténtalo otra vez.');load()}
  finally{busy=false}
});

$('pend').addEventListener('click',async e=>{
  const id=e.target.closest('[data-buy]')?.dataset.buy;if(!id)return;
  try{apply(await api('buy',{id}))}catch(err){toast('No se pudo guardar.')}
});
$('allBought').onclick=async()=>{try{apply(await api('buy',{all:true}))}catch(err){toast('No se pudo guardar.')}};

function needPin(err){if(err&&err.status===401){owner=false;pin=null;try{localStorage.removeItem('compras-pin')}catch(e){}ownerUI();render();toast('La clave no es correcta.');return true}return false}

$('prods').addEventListener('click',async e=>{
  const b=e.target.closest('[data-del]');if(!b)return;
  if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='¿Seguro?';setTimeout(()=>{b.dataset.sure='';b.textContent='Quitar'},3000);return}
  try{apply(await api('delete',{pin,id:b.dataset.del}))}catch(err){if(!needPin(err))toast('No se pudo quitar.')}
});
$('addForm').addEventListener('submit',async e=>{
  e.preventDefault();const name=$('newName').value.trim();if(!name)return;
  try{apply(await api('add',{pin,name,desc:$('newDesc').value.trim(),cat:$('newCat').value,icon:$('newIcon').value}));$('newName').value='';$('newDesc').value='';toast('Agregado: '+name)}
  catch(err){if(!needPin(err))toast('No se pudo agregar.')}
});

// ---- Modo dueño y notificaciones push ----
function ownerUI(){
  $('pinForm').hidden=owner;$('pushBtns').hidden=!owner;
  if(!owner){$('pushNote').textContent='Ingresa tu clave de dueño para activar los avisos en este dispositivo.';return}
  if(!('serviceWorker' in navigator)||!('PushManager' in window)){
    $('pushNote').textContent=isIOS&&!standalone
      ?'En iPhone: toca Compartir y luego "Agregar a pantalla de inicio". Abre la app desde ese ícono y vuelve aquí para activar los avisos.'
      :'Este navegador no permite notificaciones. Prueba con Chrome en Android, o con Safari en iPhone desde la pantalla de inicio.';
    $('enable').hidden=true;$('testPush').hidden=true;return;
  }
  const p=('Notification' in window)?Notification.permission:'default';
  $('pushNote').textContent=p==='granted'?'Este dispositivo recibe avisos cuando te piden algo.':p==='denied'?'Bloqueaste las notificaciones. Actívalas en los ajustes del navegador para este sitio.':'Toca "Activar notificaciones" y acepta el permiso.';
  $('enable').hidden=p==='granted';$('testPush').hidden=p!=='granted';
}
$('pinForm').addEventListener('submit',async e=>{
  e.preventDefault();const v=$('pin').value.trim();if(!v)return;
  try{await api('check-pin',{pin:v});pin=v;owner=true;try{localStorage.setItem('compras-pin',v)}catch(e){};$('pin').value='';ownerUI();render();toast('Modo dueño activado')}
  catch(err){toast(err.status===401?'Clave incorrecta.':'No se pudo verificar la clave.')}
});
$('logout').onclick=()=>{owner=false;pin=null;try{localStorage.removeItem('compras-pin')}catch(e){};ownerUI();render()};

const b64=s=>{const p='='.repeat((4-s.length%4)%4),r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(r,c=>c.charCodeAt(0))};
$('enable').onclick=async()=>{
  try{
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){ownerUI();return}
    const reg=await navigator.serviceWorker.ready;
    const {vapidPublicKey}=await api('config');
    if(!vapidPublicKey){toast('Falta configurar las claves VAPID en Netlify.');return}
    let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(vapidPublicKey)});
    await api('subscribe',{pin,subscription:sub.toJSON()});
    ownerUI();toast('Notificaciones activadas');
  }catch(err){if(!needPin(err))toast('No se pudieron activar: '+(err.message||'error'))}
};
$('testPush').onclick=async()=>{
  try{const r=await api('test',{pin});toast(r.sent?'Prueba enviada a '+r.sent+' dispositivo(s)':(r.error||'No hay dispositivos suscritos'))}
  catch(err){if(!needPin(err))toast('No se pudo enviar la prueba.')}
};
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
ownerUI();
}
