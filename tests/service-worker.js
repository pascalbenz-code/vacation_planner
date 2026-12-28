import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {chromium} from 'playwright'

const worker=await readFile(new URL('../scripts/sw.js',import.meta.url),'utf8')
// Minimal version of the old cache-first worker that waits for every tab to close.
const oldWorker=`
self.addEventListener('install',event=>event.waitUntil(
 caches.open('travel-old').then(cache=>cache.addAll(['/', '/assets/old.js']))
))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>event.respondWith(
 caches.match(event.request).then(hit=>hit||fetch(event.request))
))
`
const newWorker='const files=["/","/index.html","/assets/new.js"],version="travel-new";\n'+worker
let live=false,build='Old app'
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 res.setHeader('Cache-Control','no-store')
 if(path==='/sw.js'){
  res.writeHead(200,{'Content-Type':'text/javascript'})
  return res.end(live?newWorker:oldWorker)
 }
 if(live?path==='/assets/new.js':path==='/assets/old.js'){
  res.writeHead(200,{'Content-Type':'text/javascript'})
  return res.end('/* Immutable file */')
 }
 if(path==='/'||path==='/index.html'){
  res.writeHead(200,{'Content-Type':'text/html'})
  return res.end('<h1>'+build+'</h1><script>navigator.serviceWorker.register("/sw.js")</script>')
 }
 res.writeHead(404).end()
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
 const context=await browser.newContext()
 const original=await context.newPage()
 const other=await context.newPage()
 const route='/#/reise/test/tag/'
 await original.goto(origin+route)
 await original.waitForFunction(()=>navigator.serviceWorker.controller)
 await other.goto(origin+route)
 await other.waitForFunction(()=>navigator.serviceWorker.controller)
 assert.equal(await other.locator('h1').innerText(),'Old app')

 live=true
 build='New app'
 await other.evaluate(()=>{window.draft='unsaved';navigator.serviceWorker.addEventListener('controllerchange',()=>{window.updated=true})})
 await original.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();await registration.update()})
 await other.waitForFunction(()=>window.updated)
 assert.equal(await other.evaluate(()=>window.draft),'unsaved')
 assert.equal(await other.evaluate(async()=>(await fetch('/assets/old.js')).status),200)
 const loaded=await original.reload()
 assert.equal(loaded.fromServiceWorker(),true)
 assert.equal(await original.locator('h1').innerText(),'New app')
 assert.equal(new URL(original.url()).hash,'#/reise/test/tag/')

 build='Newest app'
 await original.reload()
 assert.equal(await original.locator('h1').innerText(),'Newest app')
 await context.setOffline(true)
 await original.reload()
 assert.equal(await original.locator('h1').innerText(),'New app')
 assert.equal(await original.evaluate(async()=>(await fetch('/assets/new.js')).status),200)
 console.log('Service worker: update with both tabs open, online navigation, offline fallback, draft and previous chunk preserved.')
}finally{
 await browser?.close()
 server.close()
}
