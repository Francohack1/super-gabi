// Super Gabi: funciona sin señal. La app se guarda en el teléfono; los datos van a Supabase.
const V='super-gabi-v1';
const SHELL=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  const own=u.origin===location.origin;
  const fonts=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(!own&&!fonts)return; // Supabase y Gemini siempre por red
  if(own&&(r.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('index.html'))){
    // red primero para recibir actualizaciones; si no hay señal, la copia guardada.
    // Con señal débil (típico dentro del súper) no se espera más de 3 s: se abre la copia
    // y la versión nueva se guarda igual cuando termina de llegar.
    const cached=caches.match('./index.html');
    const net=fetch(r).then(res=>{
      if(res.ok){const c=res.clone();e.waitUntil(caches.open(V).then(ca=>ca.put('./index.html',c)))} // nunca guardar un 404/500
      return res;
    });
    e.waitUntil(net.catch(()=>{}));
    e.respondWith((async()=>{
      try{
        const res=await Promise.race([net,new Promise(ok=>setTimeout(ok,3000)).then(()=>cached)]);
        if(!res)return await net;                       // venció el tiempo pero no hay copia: seguir esperando la red
        if(!res.ok)return (await cached)||res;          // el servidor respondió con error: mejor la copia
        return res;
      }catch(err){return (await cached)||Response.error()}
    })());
    return;
  }
  e.respondWith(caches.match(r).then(hit=>{
    const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque')){const c=res.clone();caches.open(V).then(ca=>ca.put(r,c))}return res}).catch(()=>hit);
    return hit||net;
  }));
});
