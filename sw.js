const V='gameora-v12',ST='gameora-state',SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','badge-96.png'];
const rj=async k=>{try{const r=await(await caches.open(ST)).match(k);return r?r.json():null}catch{return null}};
const wj=async(k,v)=>(await caches.open(ST)).put(k,new Response(JSON.stringify(v),{headers:{'content-type':'application/json'}}));
const put=(q,r)=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(q,c))}return r};
const warm=()=>caches.open(V).then(c=>Promise.all(SHELL.map(u=>fetch(new Request(u,{cache:'reload'})).then(r=>r.ok&&c.put(u,r)).catch(()=>0))));
self.addEventListener('install',e=>e.waitUntil(warm().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==ST).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.apk'))return; // big APK: straight from the network
  if(e.request.mode==='navigate'){ // open instantly from cache, refresh the cache in the background
    const n=fetch('index.html',{cache:'no-cache'}).then(r=>put('index.html',r)).catch(()=>null);e.waitUntil(n);
    e.respondWith(caches.match('index.html').then(m=>m||n.then(r=>r||caches.match('./'))));return}
  if(u.pathname.endsWith('manifest.webmanifest')){e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>put('manifest.webmanifest',r)).catch(()=>caches.match('manifest.webmanifest')));return} // always fresh: related_applications drives install detection
  // catalog: always live from the network (cache-busting ?t= is ignored for storage), cached copy only when offline
  if(u.pathname.endsWith('games.json')){e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>put('games.json',r)).catch(()=>caches.match('games.json')));return}
  e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(r=>put(e.request,r))));
});
/* ---- notifications ---- */
const X={ar:{new:'لعبة جديدة نزلت',updT:n=>`${n} محتاجة تحديث`,updB:v=>`الإصدار ${v} جاهز. اضغط للتحديث.`,rbT:n=>`${n}: رجوع لإصدار أقدم`,rbB:v=>`الإصدار المتاح دلوقتي ${v}.`,app:'Gameora محتاج تحديث',appB:'حدّث التطبيق عشان تاخد آخر المميزات والإصلاحات.',aNew:'عرض اللعبة',aUpd:'تحديث الآن',aRb:'التفاصيل',aX:'لاحقًا'},
  en:{new:'New game',updT:n=>`${n} needs an update`,updB:v=>`Version ${v} is ready. Tap to update.`,rbT:n=>`${n}: rolled back`,rbB:v=>`The available version is now ${v}.`,app:'Gameora needs an update',appB:'Update the app to get the latest features and fixes.',aNew:'View game',aUpd:'Update now',aRb:'Details',aX:'Later'}};
const Lx=(o,l)=>typeof o==='string'?o:(o&&(o[l]||o.en||o.ar))||'';
const nf=(l,o)=>self.registration.showNotification(o.title,{badge:'badge-96.png',icon:'icon-192.png',lang:l,dir:l==='en'?'ltr':'rtl',vibrate:[80,40,80],timestamp:Date.now(),renotify:true,requireInteraction:!!(o.data&&o.data.app),...o,actions:[...(o.actions||[]),{action:'dismiss',title:X[l].aX}]});
function build(it,l){const x=X[l],g=it.g||{},nm=Lx(g.title,l),b={icon:g.icon||'icon-192.png',image:g.cover||undefined,tag:it.k+':'+g.id,data:{id:g.id,k:it.k}};
  if(it.k==='new')return{...b,title:`${x.new}: ${nm}`,body:Lx(g.description,l),actions:[{action:'open',title:x.aNew}]};
  if(it.k==='upd')return{...b,title:x.updT(nm),body:x.updB(g.versionName),actions:[{action:'open',title:x.aUpd}]};
  if(it.k==='rb')return{...b,title:x.rbT(nm),body:x.rbB(g.versionName),actions:[{action:'open',title:x.aRb}]};
  return{title:x.app,body:Lx(it.st&&it.st.notes,l)||x.appB,tag:'app',data:{app:1,k:'app'},actions:[{action:'open',title:x.aUpd}]}}
const key=it=>it.k==='app'?'app:'+it.st.latestVersionCode:it.k==='new'?'new:'+it.g.id:`${it.k}:${it.g.id}:${it.g.versionCode}`;
const show=(items,l)=>Promise.all(items.map(it=>nf(l,build(it,l))));
/* background check (periodic sync / push): new game, update, rollback, app update. Keys are pruned when a state goes away, so re-publishing notifies again */
async function check(){
  const pg=await rj('/_s/page');if(!pg)return;const sw=(await rj('/_s/sw'))||{n:{}},l=pg.lang==='en'?'en':'ar';let cat;
  try{cat=await(await fetch('games.json',{cache:'no-store'})).json()}catch{return}
  const known=new Set(pg.known||[]),cur=[];
  for(const g of cat.games||[]){const lb=(pg.lib||{})[g.id];let k=null;
    if(!known.has(g.id))k='new';else if(lb&&lb.vc&&lb.ins!==0&&lb.vc!==g.versionCode)k=lb.vc<g.versionCode&&!g.rollback?'upd':'rb';
    if(k)cur.push({k,g})}
  const st=cat.store||{};if(st.latestVersionCode&&st.latestVersionCode!==pg.appVer)cur.push({k:'app',st});
  const out=cur.filter(it=>!sw.n[key(it)]);sw.n=Object.fromEntries(cur.map(it=>[key(it),1]));
  await show(out,l);await wj('/_s/sw',sw)}
self.addEventListener('periodicsync',e=>{if(e.tag==='gameora-check')e.waitUntil(check())});
self.addEventListener('push',e=>e.waitUntil((async()=>{let d={};try{d=e.data?e.data.json():{}}catch{}
  if(d.items)return show(d.items,d.l==='en'?'en':'ar');return check()})()));
self.addEventListener('message',e=>{const d=e.data;
  if(d==='refresh')e.waitUntil(warm().then(()=>e.source&&e.source.postMessage('refreshed')));
  else if(d&&d.type==='sys')e.waitUntil((async()=>{const sw=(await rj('/_s/sw'))||{n:{}};d.items.forEach(it=>sw.n[key(it)]=1);await wj('/_s/sw',sw);await show(d.items,d.l==='en'?'en':'ar')})())});
self.addEventListener('notificationclick',e=>{e.notification.close();if(e.action==='dismiss')return;const d=e.notification.data||{},url='./'+(d.id?'#game-'+d.id:d.app?'#app-update':'#nt');
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs.find(w=>'focus' in w);if(c){c.postMessage({type:'open',id:d.id,app:d.app});return c.focus()}return clients.openWindow(url)}))});
