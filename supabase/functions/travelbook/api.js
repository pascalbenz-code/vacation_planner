import {convert,categories,entryCost,expenseProfile,planTypes} from './money.js'

export class Failure extends Error {
  constructor(message,status=400){super(message);this.status=status}
}
function check(ok,msg='Ungültige Eingabe'){if(!ok)throw new Failure(msg)}
function allow(ok){if(!ok)throw new Failure('Zugriff verweigert oder Freigabe abgelaufen.',403)}
function conflict(){throw new Failure('Zwischenzeitlich geändert. Bitte vergleiche deine Eingaben mit der aktuellen Version.',409)}
function uuid(id){check(typeof id==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id));return id}
function text(value='',required=false,length=160){
  check(typeof value==='string'&&value.length<=length&&(!required||value.trim()),'Text fehlt oder ist zu lang.')
  return value.trim()
}
function date(d){check(/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d),'Datum ungültig.');return d}
function positive(value){return /^\d{1,10}(\.\d{1,8})?$/.test(String(value))&&Number(value)>0}
function optionalEuro(value){
  if(value==null||value==='')return null
  check(/^\d{1,10}(\.\d{1,2})?$/.test(String(value)), 'Bitte einen gültigen EUR-Betrag eingeben.')
  return String(value)
}
function profile(fx){
  check(fx && /^[A-Z]{3}$/.test(fx.currency)&&Intl.supportedValuesOf('currency').includes(fx.currency),'Bitte einen gültigen Währungscode eingeben.')
  const rate=fx.currency==='EUR'?'1':String(fx.rate)
  check(positive(rate),'Bitte den Kurs für 1 EUR eingeben.')
  const quoteDate=fx.quoteDate?date(fx.quoteDate):null
  return quoteDate?{currency:fx.currency,rate,quoteDate}:{currency:fx.currency,rate}
}
function location(e){
  const coords=e.lat!=null&&e.lat!=='' || e.lng!=null&&e.lng!==''
  if(!coords)return {place:text(e.place),lat:null,lng:null}
  const lat=Number(e.lat),lng=Number(e.lng)
  check([e.lat,e.lng].every(n=>n!=null&&String(n).trim()) && Math.abs(lat)<=90&&Math.abs(lng)<=180,'Koordinaten unvollständig oder ungültig.')
  return {place:text(e.place),lat,lng}
}
export function visible(e,uid,editor){
  if(e.kind==='expense')return editor
  if(e.kind==='story'&&!e.published)return editor&&(!e.personal||e.author===uid)
  if(e.data.visibility==='private')return editor&&e.author===uid
  return editor||e.data.visibility==='public'
}
const tripFields='t.id,t.owner,t.title,t.start_date::text as start,t.end_date::text as "end",t.fx,t.share,t.version,t.cover,t.budget::text,t.plan_types'
const entries='select id,author,kind,day::text,source,personal,published,version,data from travelbook.entries where trip=$1'
const people=`select u.id,coalesce(nullif(left(u.raw_user_meta_data->>'name',60),''),split_part(u.email,'@',1)) as name
 from auth.users u where u.id=$2 or exists(select from travelbook.members m where m.trip=$1 and m.person=u.id and m.grant_id is null)`
async function project(q,t,uid){
  const editor=t.editor
  const rows=(await q(entries+' order by created',[t.id])).filter(e=>visible(e,uid,editor))
  const ids=new Set(rows.map(e=>e.id))
  const comments=await q(`select c.id,c.entry,c.author,c.body,c.created from travelbook.comments c
    join travelbook.entries e on e.id=c.entry where e.trip=$1 and (
      c.retained_visibility is null or ($2 and (c.retained_visibility='team' or c.author=$3))
    ) order by c.created`,[t.id,editor,uid])
  const items=rows.map(({data,personal,source,...e})=>{
    const item={...data,...e,source:ids.has(source)?source:null,comments:comments.filter(c=>c.entry===e.id)}
    if(!editor){
      delete item.author;delete item.fx;delete item.highlight;delete item.estimate;delete item.cost
      item.comments=item.comments.map(({body,id,created})=>({body,id,created}))
      if(item.files)item.files=item.files.map(({id,mime,name})=>({id,mime,name}))
    }
    return item
  })
  const activity=uid?await q(`select a.id::text,a.entry,a.section,a.message,a.created
    from travelbook.activity a
    where a.trip=$1 and a.actor<>$2
    and not exists(select from travelbook.activity_reads r where r.person=$2 and r.activity=a.id)
    and ($3 or a.audience='public') and (a.entry is null or a.entry=any($4::uuid[]))
    order by a.id desc limit 30`,[t.id,uid,editor,[...ids]]):[]
  const info={id:t.id,title:t.title,start:t.start,end:t.end,editor,items,cover:t.cover,activity}
  if(!editor)return info
  return {...info,version:t.version,owner:t.owner,fx:t.fx,budget:t.budget,planTypes:t.plan_types,share:t.owner===uid?t.share:null,people:await q(people,[t.id,t.owner])}
}
function audience(e){
  if(e.kind==='expense')return 'team'
  if(e.data.visibility==='private'||e.personal&&!e.published)return null
  return e.data.visibility==='public'&&(e.kind!=='story'||e.published)?'public':'team'
}
async function activity(q,t,uid,event,section,message,entry=null){
  if(event)await q('insert into travelbook.activity(trip,actor,entry,audience,section,message) values ($1,$2,$3,$4,$5,$6)',[t.id,uid,entry,event,section,message])
}
function expense(e,t,prev,stops,members){
  const stop=e.stop?stops.find(s=>s.id===e.stop):null
  check(!e.stop||stop,'Stopp fehlt.')
  const keep=prev&&(prev.stop||null)===(e.stop||null)&&!e.resetRate
  const fx=keep?prev.fx:!stop&&e.useTrip===false?{currency:'EUR',rate:'1'}:expenseProfile(t,stops,e)
  check(fx&&[fx.currency,'EUR'].includes(e.currency)&&positive(e.amount),'Betrag oder Kurs ungültig.')
  const value=convert(e.amount,e.currency,profile(fx))
  check(Number(value.amount)>0,'Betrag ist zu klein.')
  const payer=e.payer||null
  check(!e.shared||Array.isArray(e.people||[]),'Beteiligte fehlen.')
  const participants=e.shared?[...new Set(e.people||[])]:[]
  const valid=id=>members.some(p=>p.id===id)||prev?.people.includes(id)||prev?.payer===id
  check((!payer||valid(payer))&&participants.every(valid),'Person ist nicht mehr auf dieser Reise.')
  return {...value,payer,shared:!!e.shared,people:participants,stop:e.stop||null,tripWide:!!e.tripWide}
}
async function entryType(q,t,value,addType=false){
  const type=text(value,true,60)
  const existing=[...planTypes,...t.plan_types].find(v=>v.toLowerCase()===type.toLowerCase())
  if(existing)return existing
  if(!addType&&[...categories,'Ort','Restaurant','To-do','Idee'].includes(type))return type
  check(t.plan_types.length<100,'Maximal 100 zusätzliche Kategorien pro Reise.')
  await q('update travelbook.trips set plan_types=array_append(plan_types,$2) where id=$1',[t.id,type])
  return type
}
async function calculateCost(q,t,values,previous){
  const stops=await q(entries+" and kind='stop'",[t.id])
  const members=await q(people,[t.id,t.owner])
  return expense(values,t,previous,stops,members)
}
async function attachments(q,t,e,old,uid){
  check(Array.isArray(e.files||[])&&(e.files||[]).length<=24,'Maximal 24 Dateien pro Eintrag.')
  const files=[]
  for(const f of e.files||[]){
    const [file]=await q('select id,mime,author,name from travelbook.media where id=$1 and trip=$2 and entry=$3',[uuid(f.id),t.id,e.id])
    allow(file&&(file.author===uid||old?.data.files?.some(a=>a.id===file.id)))
    files.push({id:file.id,mime:file.mime,name:file.name,highlight:!!f.highlight})
  }
  return files
}
function entryVisibility(e,old,uid,kind){
  const visibility=e.visibility
  check(['team','public'].includes(visibility)||(kind==='plan'&&visibility==='private'&&(!old||old.author===uid)),'Sichtbarkeit nicht zulässig.')
  return visibility
}
async function save(q,t,uid,e,old,action){
  const id=uuid(e.id)
  const idea=e.kind==='idea'
  const kind=idea?'plan':e.kind
  if(idea)check(action==='save'&&!old?.day,'Nur eine Idee ohne Datum kann hier bearbeitet werden.')
  if(old){
    allow(visible(old,uid,true)&&old.kind===kind)
    if(!e.version&&old.author===uid)return {id}
    if(old.version!==e.version)conflict()
  } else if(e.version)conflict()
  const day=!idea&&e.day?date(e.day):null
  check(['plan','story','stop','expense'].includes(kind))
  check((!day&&kind==='plan')||(day&&((kind==='expense'&&e.tripWide)||(day>=t.start&&day<=t.end))),'Datum außerhalb der Reise.')
  let data={title:text(e.title,true)},published=old?.published||null,personal=old?.personal||false,source=old?.source||null
  if(kind==='expense'){
    data.category=await entryType(q,t,e.category,e.addType)
    Object.assign(data,await calculateCost(q,t,e,old?.data))
  }else if(idea){
    data={...old?.data,...data,body:text(e.body,false,30000),visibility:entryVisibility(e,old,uid,kind),
      rank:Number.isFinite(e.rank)?e.rank:old?.data.rank??Date.now()}
  }else{
    const visibility=entryVisibility(e,old,uid,kind)
    Object.assign(data,location(e),{visibility})
    if(kind==='stop'){
      check(date(e.until)>=day&&e.until<=t.end,'Zeitraum des Stopps prüfen.')
      data.until=e.until
      data.fx=t.fx.perStop?profile(e.fx):null
    }else{
      const links=text(e.links,false,4000)
      for(const url of links.split(/\s+/).filter(Boolean))check(/^https?:\/\/[^\s]+$/i.test(url)&&URL.canParse(url),'Links müssen mit https:// oder http:// beginnen.')
      Object.assign(data,{body:text(e.body,false,30000),links,files:await attachments(q,t,e,old,uid)})
      data.type=await entryType(q,t,e.type??old?.data.type??'Aktivität',e.addType)
      if(e.cost){
        const previous=old&&entryCost({...old.data,kind})
        const cost=await calculateCost(q,t,{...e.cost,day},previous)
        const planned=kind==='plan'||!!previous?.planned&&e.cost.confirmActual!==true
        data.cost={...cost,planned}
      }else if(e.cost===undefined&&old?.data.cost){
        data.cost=old.data.cost
      }
      if(kind==='plan'){
        if(e.cost===undefined&&!data.cost)data.estimate=optionalEuro(e.estimate??old?.data.estimate)
        Object.assign(data,{done:!!e.done,rank:Number.isFinite(e.rank)?e.rank:Date.now()})
      }else{
        if(!old&&e.source){
          const [plan]=await q(entries+" and kind='plan' and id=$2",[t.id,uuid(e.source)])
          allow(plan&&visible(plan,uid,true)&&plan.day===day)
          const [exists]=await q(entries+' and source=$2',[t.id,plan.id])
          if(exists){allow(visible(exists,uid,true));return {id:exists.id}}
          source=plan.id;personal=plan.data.visibility==='private'
        }
        data.highlight=!!e.highlight
        if(old?.data.convertedFromPlan)data.convertedFromPlan=true
        if(action==='publish')published=published||new Date().toISOString()
        if(action==='withdraw')published=null
      }
    }
  }
  if(old){
    const changed=await q('update travelbook.entries set day=$1,data=$2,published=$3,version=version+1 where id=$4 and version=$5 returning id',[day,data,published,id,e.version])
    if(!changed.length)conflict()
  }else{
    const inserted=await q('insert into travelbook.entries (id,trip,author,kind,day,source,personal,published,data) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict do nothing returning id',[id,t.id,uid,kind,day,source,personal,published,data])
    if(!inserted.length)conflict()
  }
  const scope=audience({kind,data,personal,published})
  const section=kind==='expense'?'kosten':kind==='stop'?'stopps':!day?'ideen':'tag'
  const subject=idea?'Idee':{plan:'Planung',story:'Erlebnis',stop:'Stopp',expense:'Ausgabe'}[kind]
  await activity(q,t,uid,scope,section,action==='publish'?'Erlebnis veröffentlicht':subject+(old?' geändert':' hinzugefügt'),id)
  return {id}
}

async function convertPlan(q,t,uid,plan,version){
  allow(plan)
  if(plan.kind==='story'&&plan.data.convertedFromPlan)return {id:plan.id}
  check(plan.kind==='plan'&&plan.day,'Die Planung braucht ein Datum.')
  if(plan.version!==version)conflict()
  const [story]=await q(entries+" and source=$2",[t.id,plan.id])
  const {title,body,place,lat,lng,links,files,visibility,type}=plan.data
  const inheritedCost=entryCost({...plan.data,kind:'plan'})
  if(visibility!=='public'){
    await q('update travelbook.comments set retained_visibility=$2 where entry=$1',[plan.id,visibility])
  }
  if(story){
    allow(visible(story,uid,true))
    const [hasComments]=await q('select id from travelbook.comments where entry=$1 limit 1',[plan.id])
    check(!story.published||(!files?.length&&!hasComments),'Ziehe die Veröffentlichung zurück, bevor du Anhänge oder Kommentare übernimmst.')
    const combined=[...story.data.files,...(files||[])]
    check(combined.length<=24,'Bitte reduziere die Anhänge auf insgesamt 24 Dateien.')
    await q('update travelbook.media set entry=$1 where trip=$2 and entry=$3',[story.id,t.id,plan.id])
    await q('update travelbook.comments set entry=$1 where entry=$2',[story.id,plan.id])
    const data={...story.data,type:story.data.type||type,files:combined}
    if(inheritedCost&&!data.cost)data.cost=inheritedCost
    await q('update travelbook.entries set data=$2,version=version+1 where id=$1',[story.id,data])
    await q('delete from travelbook.entries where id=$1',[plan.id])
  }else{
    const data={title,body,place,lat,lng,links,files,type,visibility:'public',highlight:false,convertedFromPlan:true}
    if(inheritedCost)data.cost=inheritedCost
    await q("update travelbook.entries set kind='story',personal=$2,data=$3,version=version+1 where id=$1",[plan.id,visibility==='private',data])
  }
  const id=story?.id||plan.id
  await activity(q,t,uid,visibility==='private'?null:'team','tag','Planung in Erlebnis übernommen',id)
  return {id}
}

// q is bound to a single transaction. Serialize changes within the trip, then
// check the particular entry's version, never a global last-write-wins snapshot.
export async function execute(q,uid,r){
  const {action,link}=r
  if(action==='list'||action==='file'){
    const trips=link
      ?await q('select '+tripFields+',false as editor from travelbook.trips t where share=$1',[uuid(link)])
      :uid?await q('select '+tripFields+`,(t.owner=$1 or m.grant_id is null) as editor from travelbook.trips t left join travelbook.members m on m.trip=t.id and m.person=$1
      where t.owner=$1 or (m.person is not null and (m.grant_id is null or m.grant_id=t.share)) order by start_date desc`,[uid]):[]
    if(link)allow(trips.length)
    if(action==='file'){
      const t=trips.find(a=>a.id===r.trip)
      allow(t)
      if(!r.entry){
        allow(t.cover?.id===r.id)
        return t.cover
      }
      const [e]=await q(entries+' and id=$2',[t.id,uuid(r.entry)])
      allow(e&&visible(e,uid,t.editor))
      const file=e.data.files?.find(f=>f.id===r.id)
      allow(file)
      return file
    }
    const result=[]
    for(const t of trips)result.push(await project(q,t,link?null:uid))
    return result
  }
  allow(uid)
  if(action==='notificationsSeen'){
    check(Array.isArray(r.ids)&&r.ids.length<=100&&r.ids.every(id=>typeof id==='string'&&/^\d{1,18}$/.test(id)))
    await q(`insert into travelbook.activity_reads(person,activity)
      select $1,a.id from travelbook.activity a join travelbook.trips t on t.id=a.trip
      where a.id=any($2::bigint[]) and (t.owner=$1 or exists(
        select from travelbook.members m where m.trip=t.id and m.person=$1
        and (m.grant_id is null or (m.grant_id=t.share and a.audience='public'))
      )) on conflict do nothing`,[uid,r.ids])
    return {}
  }
  if(action==='follow'){
    const [t]=await q('select id,owner from travelbook.trips where share=$1 for update',[uuid(link)])
    allow(t)
    if(t.owner!==uid)await q('insert into travelbook.members(trip,person,grant_id) values($1,$2,$3) on conflict(trip,person) do update set grant_id=$3 where members.grant_id is not null',[t.id,uid,link])
    return {id:t.id}
  }
  const trip=uuid(r.trip)
  if(action==='create'){
    const d=r.data
    check(date(d.start)<=date(d.end),'Ende liegt vor Beginn.')
    const result=await q('insert into travelbook.trips(id,owner,title,start_date,end_date,fx,budget) values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id',[trip,uid,text(d.title,true),d.start,d.end,{...profile(d.fx),perStop:!!d.fx.perStop},optionalEuro(d.budget)])
    if(!result.length){
      const [created]=await q('select owner from travelbook.trips where id=$1',[trip])
      if(created?.owner!==uid)conflict()
    }
    return {id:trip}
  }
  const [t]=await q('select '+tripFields+' from travelbook.trips t where id=$1 for update',[trip])
  allow(t)
  if(action==='unfollow'){
    await q('delete from travelbook.members where trip=$1 and person=$2 and grant_id is not null',[trip,uid])
    return {}
  }
  allow(t.owner===uid||(await q('select from travelbook.members where trip=$1 and person=$2 and grant_id is null',[trip,uid])).length)
  if(['share','revoke','invite','remove'].includes(action)){
    allow(t.owner===uid)
    if(action==='invite'){
      const [person]=await q('select id from auth.users where lower(email)=lower($1) and email_confirmed_at is not null and deleted_at is null',[text(r.email,true,320)])
      check(person&&person.id!==uid,'Kein anderes bestätigtes Konto unter dieser Adresse gefunden.')
      await q('insert into travelbook.members(trip,person) values($1,$2) on conflict(trip,person) do update set grant_id=null',[trip,person.id])
      await activity(q,t,uid,'team','tag','Mitreisende hinzugefügt')
    }else if(action==='remove'){
      await q('delete from travelbook.members where trip=$1 and person=$2',[trip,uuid(r.person)])
    }else{
      await q('update travelbook.trips set share=case when $2 then coalesce(share,gen_random_uuid()) else null end where id=$1',[trip,action==='share'])
      if(action==='revoke')await q('delete from travelbook.members where trip=$1 and grant_id is not null',[trip])
    }
    return {}
  }
  if(action==='trip'){
    const d=r.data
    if(t.version!==d.version)conflict()
    check(date(d.start)<=date(d.end))
    const [outside]=await q(`select id from travelbook.entries where trip=$1 and (day<$2 or day>$3 or (kind='stop' and (data->>'until')::date>$3)) and not(kind='expense' and (data->>'tripWide')::boolean) limit 1`,[trip,d.start,d.end])
    check(!outside,'Es liegen noch Einträge außerhalb des neuen Reisezeitraums.')
    if(!t.fx.perStop&&d.fx.perStop)await q(`update travelbook.entries set data=jsonb_set(data,'{fx}',$2::jsonb),version=version+1 where trip=$1 and kind='stop'`,[trip,profile(t.fx)])
    let cover=t.cover
    if(d.cover===null)cover=null
    if(d.cover&&d.cover!==t.cover?.id){
      const [file]=await q('select id,mime,name from travelbook.media where id=$1 and trip=$2 and entry=$2 and author=$3',[uuid(d.cover),trip,uid])
      allow(file?.mime.startsWith('image/'))
      cover=file
    }
    const budget=d.budget===undefined?t.budget:optionalEuro(d.budget)
    const scope=t.title!==d.title.trim()||t.start!==d.start||t.end!==d.end||cover?.id!==t.cover?.id?'public':'team'
    await q('update travelbook.trips set title=$1,start_date=$2,end_date=$3,fx=$4,version=version+1,budget=$6,cover=$7 where id=$5',[text(d.title,true),d.start,d.end,{...profile(d.fx),perStop:!!d.fx.perStop},trip,budget,cover])
    await activity(q,t,uid,scope,'tag','Reiseinformationen geändert')
    return {}
  }
  if(action==='budget'){
    if(t.version!==r.version)conflict()
    await q('update travelbook.trips set budget=$2,version=version+1 where id=$1',[trip,optionalEuro(r.budget)])
    await activity(q,t,uid,'team','kosten','Budget geändert')
    return {}
  }
  if(action==='uploadCover'){
    check(r.mime?.startsWith('image/'),'Bitte ein Bild auswählen.')
    r.entry=trip
  }
  if(action==='upload'||action==='uploadCover'){
    const [existing]=await q(entries+' and id=$2',[trip,uuid(r.entry)])
    if(action==='upload'){
      allow(r.entry!==trip)
      if(existing)allow(visible(existing,uid,true)&&['story','plan'].includes(existing.kind))
    }
    const [file]=await q('select * from travelbook.media where id=$1',[uuid(r.id)])
    if(file)allow(file.author===uid&&file.entry===r.entry&&file.trip===trip&&file.mime===r.mime)
    else await q('insert into travelbook.media(id,trip,entry,author,mime,name) values($1,$2,$3,$4,$5,$6)',[r.id,trip,r.entry,uid,r.mime,text(r.name,false,255)||null])
    return {existing:!!file}
  }
  const [old]=await q(entries+' and id=$2',[trip,uuid(r.entry)])
  if(old)allow(visible(old,uid,true))
  if(action==='convert'){
    return convertPlan(q,t,uid,old,r.version)
  }
  if(action==='comment'){
    allow(old&&['plan','story'].includes(old.kind))
    const inserted=await q('insert into travelbook.comments(id,entry,author,body) values($1,$2,$3,$4) on conflict do nothing returning id',[uuid(r.id),r.entry,uid,text(r.body,true,4000)])
    if(inserted.length)await activity(q,t,uid,audience(old),old.day?'tag':'ideen','Kommentar hinzugefügt',old.id)
    return {}
  }
  if(action==='delete'){
    allow(old)
    if(old.version!==r.version)conflict()
    if(old.kind==='stop')check(!(await q(`select id from travelbook.entries where trip=$1
      and ((kind='expense' and data->>'stop'=$2) or data->'cost'->>'stop'=$2) limit 1`,[trip,old.id])).length,'Diesem Stopp sind noch Kosten zugeordnet.')
    await q('delete from travelbook.entries where id=$1',[old.id])
    await activity(q,t,uid,audience(old),old.kind==='expense'?'kosten':old.kind==='stop'?'stopps':old.day?'tag':'ideen','Eintrag entfernt')
    return {}
  }
  check(['save','publish','withdraw'].includes(action)&&r.data.id===r.entry)
  return save(q,t,uid,r.data,old,action)
}
