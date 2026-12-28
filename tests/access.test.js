import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,id} from './db.js'
import {convert,total,split,settle} from '../supabase/functions/travelbook/money.js'
const thb={currency:'THB',rate:'38'}
const data={title:'Thailand',start:'2027-01-01',end:'2027-01-10',fx:thb}
test('Rechte, Veröffentlichungen, Widerruf, Offline-Wiederholung, Kurshistorie',async()=>{
 const {api,users,db}=await setup()
 const {Pascal:p,Sabrina:s,Robin:r,Arianna:a}=users
 const trip=id(),b=id()
 const go=(uid,action,args={})=>api(uid,{trip,action,...args})
 const see=async(uid,link)=> (await go(uid,'list',{link})).find(t=>t.id===trip)
 const save=(uid,e,action='save')=>go(uid,action,{entry:e.id,data:e})
 for(const [owner,team,email] of [[p,trip,'sabrina'],[r,b,'arianna']]){
  await go(owner,'create',{trip:team,data})
  await go(owner,'invite',{trip:team,email:email+'@example.org'})
  await go(owner,'share',{trip:team})
  const link=(await go(owner,'list')).find(t=>t.id===team).share
  for(const person of (owner===p?[r,a]:[p,s]))await go(person,'follow',{link})
 }
 for(const uid of Object.values(users)){
  const trips=await go(uid,'list')
  assert.equal(trips.length,2)
  assert.equal(trips.filter(t=>t.editor).length,1)
 }
 const link=(await see(p)).share
 assert.equal((await see(null,link)).title,data.title)
 await assert.rejects(go(s,'revoke'),{status:403})
 await assert.rejects(go(r,'trip',{data}),{status:403})
 const plan={id:id(),day:data.start,kind:'plan',type:'Ort',title:'Privat',visibility:'private',lat:12,lng:151}
 const photo=id(),upload={entry:plan.id,id:photo,mime:'image/jpeg'}
 await go(p,'upload',upload);await go(p,'upload',upload)
 await save(p,{...plan,files:[{id:photo}]})
 await go(p,'comment',{entry:plan.id,id:id(),body:'Privat'})
 const common={...plan,id:id(),visibility:'team',title:'Team'}
 await save(s,common)
 await save(s,{...plan,id:id(),visibility:'public',title:'Public'})
 assert.equal((await see(s)).items.length,2)
 assert.equal((await see(null,link)).items.length,1)
 await save(s,{...common,version:1})
 await assert.rejects(save(p,{...common,version:1}),{status:409})
 const draft={...plan,id:id(),kind:'story',visibility:'public',source:plan.id}
 await save(p,draft)
 assert.equal((await save(p,{...draft,id:id()})).id,draft.id)
 assert.equal((await see(s)).items.length,2)
 assert.equal((await see(r)).items.length,1)
 await save(p,{...draft,version:1},'publish')
 const published=(await see(r)).items.find(e=>e.published)
 assert.ok(published)
 assert.deepEqual(published.files,[])
 assert.deepEqual(published.comments,[])
 assert.equal(published.source,null)
 await assert.rejects(go(null,'file',{...upload,link}),{status:403})
 await assert.rejects(go(s,'file',upload),{status:403})
 await save(p,{...draft,version:2,visibility:'team'})
 assert.equal((await see(r)).items.length,1)
 const quick={id:id(),day:data.start,kind:'story',title:'Offline',visibility:'public',files:[{id:id()}]}
 const file={id:quick.files[0].id,entry:quick.id,mime:'image/jpeg'}
 await go(s,'upload',file)
 await save(s,quick);await save(s,quick)
 assert.equal((await see(p)).items.filter(e=>e.id===quick.id&&!e.published).length,1)
 await save(s,{...quick,version:1},'publish')
 assert.equal((await go(null,'file',{...file,link})).id,file.id)
 await save(s,{...quick,version:2},'withdraw')
 await assert.rejects(go(null,'file',{...file,link}),{status:403})
 const stop={id:id(),kind:'stop',title:'Bangkok',day:data.start,until:data.end,visibility:'public'}
 await save(p,stop)
 const exp={id:id(),kind:'expense',title:'Essen',category:'Essen und Getränke',amount:'950',currency:'THB',stop:stop.id,day:data.start}
 await save(s,exp)
 await go(p,'trip',{data:{...data,version:1,fx:{...thb,rate:'40',perStop:true}}})
 await save(s,{...stop,version:2,fx:{...thb,rate:'50'}})
 await save(p,{...exp,id:id()})
 await save(p,{...exp,id:id(),stop:null,currency:'EUR',amount:'12.32',tripWide:true})
 const costs=(await see(p)).items.filter(e=>e.kind==='expense')
 assert.equal(costs[0].euro,'25.00');assert.equal(costs[1].euro,'19.00')
 assert.equal(total(costs),'56.32')
 assert.ok((await see(r)).items.every(e=>!e.fx&&e.kind!=='expense'))
 await assert.rejects(save(r,exp),{status:403})
 await go(p,'revoke')
 await assert.rejects(see(null,link),{status:403})
 assert.equal(await see(a),undefined)
 await go(p,'remove',{person:s})
 assert.equal(await see(s),undefined)
 await db.close()
})
test('Dezimalrechnung und Restcent',()=>{
 assert.equal(convert('50','EUR',thb).local,'1900.00')
 assert.equal(convert('1','EUR',{currency:'JPY',rate:'160.55'}).local,'161')
 const e={euro:'10.00',people:['a','b','c'],payer:'a',shared:true}
 assert.equal(split(e)[0].amount,'3.34')
 assert.equal(settle([e])[1].amount,'3.33')
})
