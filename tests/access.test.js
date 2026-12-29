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

test('Titelbild, Planungsarten, Budget, Übernahme und Benachrichtigungen achten auf Rollen',async()=>{
 const {api,users,db}=await setup()
 const {Pascal:p,Sabrina:s,Robin:r}=users
 const trip=id(),entry=id(),file=id(),cover=id()
 const go=(uid,action,args={})=>api(uid,{trip,action,...args})
 const see=async uid=>(await go(uid,'list'))[0]
 try{
  await go(p,'create',{data})
  await go(p,'invite',{email:'sabrina@example.org'})
  await go(p,'share')
  const link=(await see(p)).share
  await go(r,'follow',{link})
  await go(p,'uploadCover',{id:cover,mime:'image/png',name:'Thailand.png'})
  await go(p,'trip',{data:{...data,version:1,cover}})
  await go(p,'budget',{version:2,budget:'120.50'})
  await go(p,'upload',{entry,id:file,mime:'image/png',name:'Boot.png'})
  await go(p,'save',{entry,data:{id:entry,kind:'plan',type:'Souvenir',title:'Boot',
    day:data.start,visibility:'team',files:[{id:file}],estimate:'20'}})
  await go(s,'comment',{entry,id:id(),body:'Gute Idee'})
  const guest=(await go(null,'list',{link}))[0]
  assert.equal(guest.cover.id,cover)
  assert.equal((await go(null,'file',{id:cover,link})).name,'Thailand.png')
  assert.equal(guest.budget,undefined)
  assert.equal(guest.activity.length,0)
  assert.ok((await see(r)).activity.every(a=>a.message==='Reiseinformationen geändert'))
  assert.ok(!(await see(p)).activity.some(a=>a.message==='Budget geändert'))
  const editor=await see(s)
  assert.equal(editor.budget,'120.50')
  assert.deepEqual(editor.planTypes,['Souvenir'])
  assert.ok(editor.activity.some(a=>a.message==='Budget geändert'))
  await go(s,'notificationsSeen',{ids:editor.activity.map(a=>a.id)})
  assert.equal((await see(s)).activity.length,0)
  await assert.rejects(go(r,'convert',{entry,version:1}),{status:403})
  await assert.rejects(go(s,'convert',{entry,version:0}),{status:409})
  assert.equal((await see(s)).items[0].kind,'plan')
  assert.equal((await go(s,'convert',{entry,version:1})).id,entry)
  assert.equal((await go(s,'convert',{entry,version:1})).id,entry)
  const [story]=(await see(p)).items
  assert.equal(story.kind,'story')
  assert.equal(story.comments[0].body,'Gute Idee')
  assert.equal(story.files[0].name,'Boot.png')
  await assert.rejects(go(r,'file',{entry,id:file}),{status:403})
  await go(s,'publish',{entry,data:story})
  assert.equal((await go(r,'file',{entry,id:file})).name,'Boot.png')
  assert.deepEqual((await see(r)).items[0].comments,[])
  await go(p,'revoke')
  assert.equal(await see(r),undefined)
 }finally{await db.close()}
})

test('Gemeinsame Kategorien und Kosten bleiben am Eintrag und sind für Leser unsichtbar',async()=>{
 const {api,users,db}=await setup()
 const {Pascal:p,Sabrina:s,Robin:r}=users
 const trip=id(),entry=id(),story=id(),stop=id(),expense=id(),other=id()
 const go=(uid,action,args={})=>api(uid,{trip,action,...args})
 const save=(uid,e,action='save')=>go(uid,action,{entry:e.id,data:e})
 const see=async uid=>(await go(uid,'list'))[0]
 const get=async(uid,id)=>(await see(uid)).items.find(e=>e.id===id)
 try{
  await go(p,'create',{data:{...data,fx:{...thb,perStop:true}}})
  await go(p,'invite',{email:'sabrina@example.org'})
  await go(p,'share')
  const link=(await see(p)).share
  await go(r,'follow',{link})
  await save(p,{id:stop,kind:'stop',title:'Bangkok',day:data.start,until:data.end,visibility:'public',fx:{currency:'THB',rate:'40'}})
  const cost={amount:'600',currency:'THB',payer:p,shared:true,people:[p,s],stop,tripWide:false}
  const plan={id:entry,kind:'plan',type:'Souvenir',day:data.start,title:'Boot',visibility:'public',cost}
  await assert.rejects(save(p,{...plan,type:'Ungültig',cost:{...cost,amount:'0'}}),{status:400})
  assert.equal(await get(p,entry),undefined)
  assert.deepEqual((await see(p)).planTypes,[])
  await save(p,plan)
  await save(p,plan)
  const stored=await get(s,entry)
  assert.deepEqual(stored.cost,{
   amount:'600.00',currency:'THB',local:'600.00',euro:'15.00',fx:{currency:'THB',rate:'40'},
   payer:p,shared:true,people:[p,s],stop,tripWide:false,planned:true
  })
  assert.equal((await get(r,entry)).cost,undefined)
  assert.equal((await get(r,entry)).estimate,undefined)
  await assert.rejects(go(p,'delete',{entry:stop,version:1}),{status:400})
  await assert.rejects(save(r,{...stored,cost}),{status:403})
  await save(s,{id:expense,kind:'expense',title:'Souvenirstand',day:data.start,category:'souvenir',amount:'8',currency:'EUR'})
  assert.equal((await get(p,expense)).category,'Souvenir')
  await save(s,{id:other,kind:'expense',title:'Bus',day:data.start,category:'Busticket',amount:'12',currency:'EUR'})
  assert.deepEqual((await see(p)).planTypes,['Souvenir','Busticket'])

  await go(s,'convert',{entry,version:stored.version})
  const converted=await get(s,entry)
  assert.equal(converted.kind,'story')
  assert.equal(converted.type,'Souvenir')
  assert.deepEqual(converted.cost,stored.cost)
  await save(p,{...converted,title:'Bootsfahrt',day:data.end,
   cost:{...converted.cost,amount:'800',confirmActual:true}},'publish')
  const finished=await get(p,entry)
  assert.equal(finished.day,data.end)
  assert.equal(finished.cost.euro,'20.00')
  assert.equal(finished.cost.planned,false)
  assert.equal((await get(r,entry)).cost,undefined)
  assert.equal((await see(p)).items.filter(e=>e.cost).length,1)

  await save(s,{id:story,kind:'story',title:'Fahrt',day:data.start,type:'Busticket',visibility:'team',cost:{...cost,tripWide:true}})
  assert.equal((await get(p,story)).cost.tripWide,true)
  const saved=await get(s,story)
  await save(s,{...saved,cost:null})
  assert.equal((await get(p,story)).cost,undefined)
 }finally{await db.close()}
})

test('Ideen speichern nur ihre Angaben und behalten die Freigabe und vorhandene Daten',async()=>{
 const {api,users,db}=await setup()
 const {Pascal:p,Sabrina:s,Robin:r}=users
 const trip=id(),idea=id(),legacy=id(),dated=id()
 const go=(uid,action,args={})=>api(uid,{trip,action,...args})
 const save=(uid,e)=>go(uid,'save',{entry:e.id,data:e})
 const get=async(uid,id,link)=>(await go(uid,'list',{link}))[0].items.find(e=>e.id===id)
 try{
  await go(p,'create',{data})
  await go(p,'invite',{email:'sabrina@example.org'})
  await go(p,'share')
  const link=(await go(p,'list'))[0].share
  await go(r,'follow',{link})
  const note={id:idea,kind:'idea',title:'Museum',body:'Am Hafen',visibility:'private'}
  await save(p,{...note,day:data.start,place:'Hafen',type:'Eigene Kategorie',cost:{amount:'100'}})
  const saved=await get(p,idea)
  assert.equal(saved.day,null)
  assert.equal(saved.body,note.body)
  assert.equal(saved.visibility,'private')
  assert.equal(saved.place,undefined)
  assert.equal(saved.cost,undefined)
  assert.equal(saved.type,undefined)
  assert.equal(await get(s,idea),undefined)
  assert.equal(await get(r,idea),undefined)
  await assert.rejects(save(s,{...note,version:1}),{status:403})
  await save(p,{...note,version:1,visibility:'team'})
  assert.equal((await get(s,idea)).visibility,'team')
  await save(s,{...note,version:2,visibility:'public'})
  assert.equal((await get(null,idea,link)).visibility,'public')
  await assert.rejects(save(p,{...note,version:1}),{status:409})

  const previous={id:legacy,kind:'plan',type:'Ort',title:'Alter Entwurf',body:'Notiz',place:'Bangkok',visibility:'team'}
  await save(p,previous)
  await save(p,{id:legacy,kind:'idea',version:1,title:'Überarbeitet',body:'Neue Notiz',visibility:'team'})
  assert.equal((await get(p,legacy)).place,'Bangkok')
  await save(p,{...previous,id:dated,day:data.start})
  await assert.rejects(save(p,{...note,id:dated,version:1}),{status:400})
  assert.equal((await get(p,dated)).day,data.start)
 }finally{await db.close()}
})
