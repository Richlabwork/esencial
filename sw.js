const CACHE='esencial-independiente-v5';
const BASE=new URL('./',self.location.href);
const names=['','index.html','style.css?v=5','app.js?v=5','manifest.webmanifest','icon-192.png','icon-512.png','data/edition.json','assets/logo.png','assets/symbol.png','assets/Archivo-Regular.woff','assets/ArchivoBlack.woff','assets/photos/aeropuerto.jpg','assets/photos/biblioteca.jpg','assets/photos/billetes.jpg','assets/photos/bosque.jpg','assets/photos/calle.jpg','assets/photos/cancha.jpg','assets/photos/circuitos.jpg','assets/photos/fragata.jpg','assets/photos/mandos.jpg','assets/photos/mapocho.jpg','assets/photos/microscopio.jpg','assets/photos/old-trafford.jpg','assets/photos/parlamento.jpg','assets/photos/santiago.jpg','assets/photos/selhurst.jpg','assets/photos/serbia.jpg','assets/photos/tierra.jpg'];
const STATIC=names.map(x=>new URL(x,BASE).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('esencial-independiente-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==BASE.origin||!u.href.startsWith(BASE.href))return;
 if(!STATIC.some(x=>new URL(x).pathname===u.pathname)&&e.request.mode!=='navigate')return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);try{const r=await fetch(e.request);if(r.ok&&!r.redirected){await c.put(e.request,r.clone());}return r}catch{let r=await c.match(e.request,{ignoreSearch:true});if(!r&&e.request.mode==='navigate')r=await c.match(BASE.href);if(!r)return new Response('Sin conexión', {status:503});if(u.pathname.endsWith('/data/edition.json')){let headers=new Headers(r.headers);headers.set('X-Esencial-Offline','1');return new Response(await r.blob(),{status:200,headers})}return r}})())
});
