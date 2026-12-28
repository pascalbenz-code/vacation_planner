import {chromium,webkit} from 'playwright'
import {setup} from './db.js'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const {db,users,api}=await setup()
const limits={types:['image/jpeg','image/webp','image/png','video/mp4'],image:10485760,video:33554432}
const url=process.env.APP_URL||'http://127.0.0.1:4210'
const sizes=[[320,568],[375,812],[390,844],[393,852],[402,874],[430,932],[768,1024],[1440,900],[844,390]]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
page.setDefaultTimeout(5200)
const errors=[]
const mailRequests=[]
page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
page.on('dialog',d=>d.accept())
const screenshot=async n=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+n+'.png',fullPage:true})}
const click=name=>page.getByRole('button',{name,exact:true}).click()
const wait=t=>page.getByText(t,{exact:true}).first().waitFor()
const field=name=>page.getByLabel(name,{exact:true})
async function sweep(section){
 for(const [width,height] of sizes){
   await page.setViewportSize({width,height})
   const wide=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth||[...document.querySelectorAll('dialog[open]')].some(s=>s.scrollWidth>s.clientWidth+1))
   assert.ok(!wide,section+' overflow '+width)
 }
 await page.setViewportSize({width:390,height:844})
}
const allowed={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'}
await page.route('https://tile.openstreetmap.org/**',r=>r.abort())
await page.route(/\/(auth\/v1\/|functions\/v1\/travelbook)/,async route=>{
 const req=route.request()
 if(req.method()==='OPTIONS')return route.fulfill({headers:allowed,status:204})
 const json=(data,status=200)=>route.fulfill({json:data,status,headers:allowed})
 const user={id:users.Pascal,email:'pascal@example.org',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{name:'Pascal'},created_at:new Date().toISOString()}
 const requestUrl=new URL(req.url())
 if(['/auth/v1/signup','/auth/v1/resend'].includes(requestUrl.pathname)){
  mailRequests.push({path:requestUrl.pathname,redirect:requestUrl.searchParams.get('redirect_to'),email:req.postDataJSON().email})
  return json({user})
 }
 if(requestUrl.pathname==='/auth/v1/user')return json(user)
 if(requestUrl.pathname.includes('/auth/'))return json({user,access_token:'test-session',refresh_token:'test-refresh',expires_in:3600,token_type:'bearer'})
 const form=req.headers()['content-type']?.includes('multipart')?await new Response(req.postDataBuffer(),{headers:req.headers()}).formData():null
 const r=form?JSON.parse(form.get('request')):req.postDataJSON()
 if(form)r.mime=form.get('file').type
 try{
  const result=await api(req.headers().authorization?user.id:null,r)
  if(r.action==='file')return route.fulfill({body:readFileSync('public/icon-192.png'),contentType:'image/png',headers:allowed})
  return json(r.action==='list'?{trips:result,limits}:result)
 }catch(e){console.error(r.action,e.message);return json({message:e.message},e.status||500)}
})
try{
 await page.goto(url+'/#error=access_denied&error_code=otp_expired')
 await page.getByRole('alert').getByText(/Bestätigungslink konnte nicht eingelöst/).waitFor()
 assert.equal(new URL(page.url()).hash,'')
 await wait('Willkommen zurück')
 await sweep('auth')
 await click('Jetzt registrieren')
 await field('Dein Name').fill('Pascal')
 await field('E-Mail-Adresse').fill('pascal@example.org')
 await field('Passwort').fill('localtest')
 await click('Registrieren')
 await wait('E-Mail bestätigen')
 assert.equal(await page.getByLabel('Passwort',{exact:true}).count(),0)
 assert.equal(await page.locator('#confirmation-heading').evaluate(el=>el===document.activeElement),true)
 await sweep('email confirmation')
 await click('E-Mail erneut senden')
 await wait('Falls deine Adresse noch unbestätigt ist, erhältst du einen neuen Link.')
 assert.deepEqual(mailRequests,['signup','resend'].map(path=>({
   path:'/auth/v1/'+path,redirect:new URL('/',url).href,email:'pascal@example.org'
 })))
 await click('E-Mail-Adresse korrigieren')
 await wait('Konto erstellen')
 assert.equal(await field('Passwort').inputValue(),'')
 await click('Anmelden')
 await field('E-Mail-Adresse').fill('pascal@example.org')
 await field('Passwort').fill('localtest')
 await click('Anmelden')
 await click('Neue Reise')
 await field('Reisename').fill('Südthailand')
 await field('Landeswährung').fill('THB')
 await field('1 EUR in THB').fill('38')
 await sweep('trip editor')
 await click('Speichern')
 await wait('Südthailand')
 await click('Plan')
 await field('Titel').fill('Besuch im Nationalpark')
 await field('Ort').fill('Khao Sok')
 await page.locator('summary').click()
 await field('Breitengrad').fill('8.9')
 await field('Längengrad').fill('98.5')
 await click('Speichern')
 await wait('Besuch im Nationalpark')
 await screenshot('trip')
 await sweep('day')
 await click('Als erlebt übernehmen')
 await wait('Entwurf speichern')
 assert.equal(await page.getByRole('combobox',{name:'Sichtbarkeit bei Veröffentlichung'}).inputValue(),'public')
 await field('Was hast du erlebt?').fill('Morgens auf dem See.')
 await click('Veröffentlichen')
 await wait('Morgens auf dem See.')
 await page.locator('.tabs').getByText('Kosten').click()
 await click('Ausgabe')
 await field('Bezeichnung').fill('Boot')
 await page.getByText('Reisekurs verwenden',{exact:false}).click()
 await page.getByRole('combobox',{name:'Eingabewährung'}).selectOption('THB')
 await field('Betrag').fill('950')
 await click('Speichern')
 await wait('Boot')
 await sweep('costs')
 await screenshot('costs')
 await page.locator('.tabs').getByText('Karte').click()
 await page.locator('.leaflet-container').waitFor()
 await page.locator('.tabs').getByText('Tage').click()
 await click('Teilen')
 await click('Leselink erstellen')
 const share=await field('Leselink').inputValue()
 await click('Schließen')
 await page.goto(share)
 await wait('Morgens auf dem See.')
 assert.equal(await page.getByText('Kosten',{exact:true}).count(),0)
 await page.goto(url+'/#/')
 await page.locator('.trip').click()
 await wait('Schnelleintrag')
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 await page.context().setOffline(true)
 await page.getByRole('button',{name:'Südthailand'}).click()
 await field('Was hast du erlebt?').fill('Offline im Wald')
 await page.locator('input[type=file]').setInputFiles('public/icon-192.png')
 await click('Entwurf speichern')
 await page.getByText('ausstehende Entwürfe',{exact:false}).waitFor()
 await page.reload()
 await page.getByText('ausstehende Entwürfe',{exact:false}).waitFor()
 await page.context().setOffline(false)
 await wait('Entwurf')
 const trip=(await api(users.Pascal,{action:'list'}))[0]
 assert.equal(trip.items.filter(e=>e.body==='Offline im Wald'&&!e.published&&e.files.length===1).length,1)
 assert.equal(trip.items.find(e=>e.kind==='expense').euro,'25.00')
 // Use synthetic credentials with the local mock Auth server to exercise link handling.
 await page.evaluate(()=>localStorage.clear())
 const confirmation=new URL('/',url)
 confirmation.hash=new URLSearchParams({
  access_token:'synthetic-confirmation',refresh_token:'synthetic-refresh',
  expires_in:'3600',token_type:'bearer',type:'signup'
 }).toString()
 // A query string forces a fresh document even if the app is already at the root.
 confirmation.searchParams.set('test','confirmation')
 await page.goto(confirmation.href)
 await wait('Deine E-Mail-Adresse ist bestätigt. Du bist angemeldet.')
 assert.equal(new URL(page.url()).hash,'')
 await wait('Meine Reisen')
 assert.deepEqual(errors,[])
 console.log('Browser OK: signup, resend, callback, login, trip, plans, publishing, expenses, map, link, offline reload + photo. WebKit installed:',existsSync(webkit.executablePath()))
} catch(e) {console.error(await page.locator('body').innerText());await screenshot('failure');throw e}
finally{await browser.close();await db.close()}
