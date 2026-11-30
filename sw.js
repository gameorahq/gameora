const V='gameora-v9',ST='gameora-state',SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','badge-96.png'];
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
  if(u.pathname.endsWith('games.json')){e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>put(e.request,r)).catch(()=>caches.match(e.request)));return}
  e.respondWith(caches.match(e.request).then(m=>m||fetch(e.request).then(r=>put(e.request,r))));
});
/* ---- notifications ---- */
const X={ar:{new:'لعبة جديدة',upd:'تحديث متاح',app:'تحديث للتطبيق',updB:v=>`الإصدار ${v} جاهز. اضغط للتحديث.`,appB:'حدّث التطبيق عشان تاخد آخر المميزات والإصلاحات.',aNew:'عرض اللعبة',aUpd:'تحديث الآن',w:'تم تفعيل الإشعارات',wB:'هنبلّغك أول ما تنزل لعبة جديدة أو تحديث.'},
 en:{new:'New game',upd:'Update available',app:'App update',updB:v=>`Version ${v} is ready. Tap to update.`,appB:'Update the app to get the latest features and fixes.',aNew:'View game',aUpd:'Update now',w:'Notifications are on',wB:"We'll let you know when a new game or update lands."}};
const nf=(pg,o)=>self.registration.showNotification(o.title,{badge:'badge-96.png',icon:'icon-192.png',lang:pg.lang,dir:pg.lang==='en'?'ltr':'rtl',vibrate:[70,40,70],timestamp:Date.now(),...o});
const Lx=(o,l)=>typeof o==='string'?o:(o&&(o[l]||o.en||o.ar))||'';
async function check(){
  const pg=await rj('/_s/page');if(!pg)return;const sw=(await rj('/_s/sw'))||{n:{}},l=pg.lang==='en'?'en':'ar',x=X[l];let cat;
  try{cat=await(await fetch('games.json',{cache:'no-store'})).json()}catch{return}
  const known=new Set(pg.known||[]),out=[];
  for(const g of cat.games||[]){const lb=(pg.lib||{})[g.id],name=Lx(g.title,l),base={icon:g.icon||'icon-192.png',image:g.cover||undefined,tag:g.id,data:{id:g.id}};
    if(!known.has(g.id)&&!sw.n['new:'+g.id]){sw.n['new:'+g.id]=1;out.push(nf(pg,{...base,title:`${x.new} · ${name}`,body:Lx(g.description,l),actions:[{action:'open',title:x.aNew}]}))}
    else if(lb&&lb.vc&&lb.ins!==0&&lb.vc<g.versionCode&&!sw.n[`upd:${g.id}:${g.versionCode}`]){sw.n[`upd:${g.id}:${g.versionCode}`]=1;out.push(nf(pg,{...base,title:`${x.upd} · ${name}`,body:x.updB(g.versionName),actions:[{action:'open',title:x.aUpd}]}))}}
  const st=cat.store||{};
  if(st.latestVersionCode>pg.appVer&&!sw.n['app:'+st.latestVersionCode]){sw.n['app:'+st.latestVersionCode]=1;out.push(nf(pg,{title:x.app,body:Lx(st.notes,l)||x.appB,tag:'app',data:{app:1},actions:[{action:'open',title:x.aUpd}]}))}
  await Promise.all(out);await wj('/_s/sw',sw)}
self.addEventListener('periodicsync',e=>{if(e.tag==='gameora-check')e.waitUntil(check())});
self.addEventListener('message',e=>{const d=e.data;
  if(d==='refresh')e.waitUntil(warm().then(()=>e.source&&e.source.postMessage('refreshed')));
  else if(d&&d.type==='welcome')e.waitUntil(rj('/_s/page').then(pg=>{pg=pg||{lang:'ar'};const x=X[pg.lang==='en'?'en':'ar'];return nf(pg,{title:x.w,body:x.wB,tag:'welcome'})}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const d=e.notification.data||{},url='./'+(d.id?'#game-'+d.id:d.app?'#app-update':'#nt');
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs[0];if(c){c.focus();c.postMessage({type:'open',id:d.id});return}return clients.openWindow(url)}))});
