self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 // Existing tabs can still reference the previous build's hashed chunks.
 const older=(await caches.keys()).filter(key=>key.startsWith('travel-')&&key!==version)
 await Promise.all(older.slice(0,-1).map(key=>caches.delete(key)))
 await self.clients.claim()
})()))
async function navigate(request){
 try{
  return await fetch(request,{cache:'no-cache'})
 }catch{
  const cache=await caches.open(version)
  return (await cache.match('/index.html'))||Response.error()
 }
}

async function staticAsset(request,path){
 const current=await caches.open(version)
 const cached=await current.match(path)
 if(cached)return cached
 if(path.startsWith('/assets/')){
  const older=(await caches.keys()).filter(key=>key.startsWith('travel-')&&key!==version)
  for(const key of older.reverse()){
   const cached=await (await caches.open(key)).match(path)
   if(cached)return cached
  }
 }
 return fetch(request)
}

self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin)return
 const path=url.pathname
 if(event.request.mode==='navigate'&&(path==='/'||path==='/index.html')){
  event.respondWith(navigate(event.request))
 }else if(!url.search&&(files.includes(path)||path.startsWith('/assets/'))){
  event.respondWith(staticAsset(event.request,path))
 }
})
