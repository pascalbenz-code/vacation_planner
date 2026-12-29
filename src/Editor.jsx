import React,{useEffect,useRef,useState} from 'react'
import {Camera,X,Star,LocateFixed,Trash2,Send,Link2,UserPlus} from 'lucide-react'
import {api,saveItem,uuid,enqueue,go,today,tripPath,money,link} from './client'
import {Button,Field,Check,Sheet,Media,Feedback,useBook} from './ui'
import {categoryOptions,convert,entryCost,expenseProfile,stopCurrency} from '../supabase/functions/travelbook/money.js'
import {Fx} from './Currency'

export const entryLabels={plan:'my Travelplan',story:'my Traveldiary',quick:'Schnelleintrag',expense:'Ausgabe',stop:'Stopp',trip:'Reise'}
export const visibilityNames={team:'Mitreisende',public:'Public · Alle mit Lesefreigabe',private:'Nur ich'}
const decimal=v=>v.replace(',','.')
function ExpenseFields({d,patch,t,original}){
 const stops=t.items.filter(e=>e.kind==='stop')
 const multiple=new Set([t.fx.currency,...stops.map(s=>stopCurrency(t,s).currency)]).size>1
 const keep=original?.fx&&!d.resetRate
 const fx=keep?original.fx:expenseProfile(t,stops,d)
 const curr=fx.currency
 let amount
 try{if(d.amount)amount=convert(d.amount,d.currency,fx)}catch{}
 const participants=new Map(t.people.map(p=>[p.id,p.name]))
 for(const id of [original?.payer,...(original?.people||[])].filter(Boolean)){
  if(!participants.has(id))participants.set(id,'Ehemaliges Mitglied')
 }
 const people=[...participants]
 return <>
 <Check value={d.tripWide} onChange={tripWide=>patch({
  tripWide,...(!keep&&!d.stop?{currency:'EUR'}:{})
 })}>Reiseweit · keinem Tag zuordnen</Check>
 {multiple&&<Field label="Währung zum Stopp" value={d.stop||''} options={ [['','Automatisch · '+expenseProfile(t,stops,{...d,stop:null}).currency],...stops.map(s=>[s.id,s.title+' · '+s.day+' · '+stopCurrency(t,s).currency])] } onChange={stop=>patch({stop,currency:'EUR',resetRate:true})}/>}
 {keep&&fx.currency!==expenseProfile(t,stops,d).currency&&<Button onClick={()=>patch({resetRate:true,currency:'EUR'})}>Aktuelle Reisewährung übernehmen</Button>}
 <div className="pair"><Field label="Betrag" value={d.amount} inputMode="decimal" required onChange={v=>patch({amount:decimal(v)})}/>
 <Field label="Eingabewährung" value={d.currency} options={curr==='EUR'?['EUR']:['EUR',curr]} onChange={currency=>patch({currency})}/></div>
 {amount&&curr!=='EUR'&&<output className="notice">{money(amount.local,curr)} = {money(amount.euro)}</output>}
 <Field label="Bezahlt von" value={d.payer} options={[['','Keine Angabe'],...people]} onChange={payer=>patch({payer})}/>
 <Check value={d.shared} onChange={v=>patch({shared:v,people:v?t.people.map(p=>p.id):[]})}>Gemeinsam abrechnen</Check>
 {d.shared&&<fieldset><legend>Beteiligte · gleiche Anteile</legend>{people.map(([id,n])=><Check key={id} value={d.people.includes(id)} onChange={v=>patch({people:v?[...d.people,id]:d.people.filter(x=>x!==id)})}>{n}</Check>)}</fieldset>}
 </>
}
function storedDraft(key,fallback){
 if(key)try{return JSON.parse(sessionStorage.getItem(key))||fallback}catch{}
 return fallback
}
function storeDraft(key,value){
 if(key)try{
  if(value)sessionStorage.setItem(key,JSON.stringify(value))
  else sessionStorage.removeItem(key)
 }catch{}
}
function TripProgress({name,saved,onContinue}){
 const message=useRef()
 useEffect(()=>{if(saved)message.current?.focus()},[saved])
 return <div className="creation-progress stack" role={saved?'status':undefined}>
 <div className={'creation-ring'+(saved?' complete':'')} role="progressbar" aria-label="Reise speichern"
  aria-valuenow={saved?100:undefined}><img src="/mark.svg" alt="" width="58"/></div>
 {saved?<><strong ref={message} tabIndex={-1} className="creation-congrats">Herzlichen Glückwunsch, „{name}“ wurde erstellt!</strong>
 <Button styleName="primary" onClick={onContinue}>Zur Reise</Button></>:<p role="status">Reise wird gespeichert …</p>}
 </div>
}
export function IdeaEditor({modal}){
 const {run,uid,busy,close}=useBook()
 const {t,item,showIdeas}=modal
 const [initial]=useState(()=>({id:item?.id||uuid(),title:item?.title||'',body:item?.body||'',visibility:item?.visibility||'team'}))
 const [d,update]=useState(initial)
 const field=(key,label,options)=><Field label={label} value={d[key]} onChange={value=>update({...d,[key]:value})} {...options}/>
 const visibility=Object.entries(visibilityNames).filter(([v])=>v!=='private'||!item?.author||item.author===uid)
 function submit(event){
  event.preventDefault()
  run(async()=>{
   await api({action:'save',trip:t.id,entry:d.id,data:{...d,kind:'idea',version:item?.version}})
   close()
   if(showIdeas)go(tripPath(t,'ideen'))
  },'Idee gespeichert')
 }
 return <Sheet title={item?.version?'Idee bearbeiten':'Idee hinzufügen'} dirty={d!==initial}>
  <form className="stack" onSubmit={submit}>
   {field('title','Titel',{required:true,maxLength:160})}
   {field('body','Beschreibung',{rows:4,maxLength:30000})}
   {field('visibility','Teilen mit',{options:visibility})}
   <Feedback/>
   <div className="row actions">
    {item?.version&&<Button label="Eintrag löschen" icon={Trash2} styleName="danger" disabled={busy} onClick={()=>{
     if(confirm('Idee und zugehörige Kommentare löschen?'))run(async()=>{
      await api({action:'delete',trip:t.id,entry:d.id,version:item.version})
      close()
     },'Idee gelöscht')
    }}/>}
    <Button type="submit" styleName="primary" disabled={busy}>Speichern</Button>
   </div>
  </form>
 </Sheet>
}
export function Editor({modal}){
 const {run,uid,busy,close,limits,syncNow,error,refresh,trips}=useBook()
 const {kind,t,item,day}=modal
 const isTrip=kind==='trip',story=kind==='story',plan=kind==='plan',quick=kind==='quick',expense=kind==='expense'
 const draft=kind==='trip'&&!item?'travelbook:trip-draft:'+uid:null
 const [originalCost]=useState(()=>item&&entryCost(item))
 const [initial]=useState(()=>storedDraft(draft,{
  id:uuid(),kind:kind==='quick'?'story':kind,title:'',day:day===undefined?t?.start:day,
  start:today(),end:today(),until:day||t?.start,fx:kind==='stop'&&t?.fx.perStop&&t.items.some(e=>e.kind==='stop')?{currency:'',rate:''}:t?.fx||{currency:'EUR',rate:'1',perStop:false},
  type:'Aktivität',visibility:['quick','story'].includes(kind)?'public':'team',files:[],
  category:'Aktivität',currency:'EUR',people:[],...item,
  cost:{currency:'EUR',people:[],...originalCost}
 }))
 const [d,update]=useState(initial),[warning,warn]=useState(''),[progress,advance]=useState(null)
 const [customType,setCustomType]=useState(false)
 const [withCosts,setWithCosts]=useState(!!originalCost)
 useEffect(()=>{if(d!==initial&&!progress)storeDraft(draft,d)},[d,draft,initial,progress])
 const patch=value=>update(old=>({...old,...value}))
 const patchFx=value=>update(old=>({...old,fx:{...old.fx,...value}}))
 const patchCost=value=>update(old=>({...old,cost:{...old.cost,...value}}))
 const field=(k,label,options={})=><Field label={label} value={d[k]} onChange={v=>patch({[k]:v})} {...options}/>
 const dateProps={type:'date',required:!plan||!!initial.day,min:expense&&d.tripWide?undefined:t?.start,max:expense&&d.tripWide?undefined:t?.end}
 async function submit(event){
  event.preventDefault()
  const action=event.nativeEvent.submitter?.value||'save'
  if((action==='publish'||(d.published&&action==='save'))&&!confirm('Beitrag für „'+visibilityNames[d.visibility]+'“ veröffentlichen?'))return
  if(!navigator.onLine&&!quick)return warn('Zurzeit offline. Lass das Formular bis zur Wiederverbindung geöffnet.')
  if(quick&&!d.body?.trim()&&!d.files.length)return warn('Bitte Text oder ein Foto hinzufügen.')
  await run(async()=>{
   if(quick){
    await enqueue(uid,t.id,{...d,cost:undefined,title:d.body?.trim().split('\n')[0].slice(0,100)||'Fotomoment'})
    await syncNow()
   }else if(isTrip){
    if(draft)advance('saving')
    try{
     if(d.cover?.blob)await api({action:'uploadCover',trip:d.id,id:d.cover.id},d.cover.blob)
     await api({action:d.version?'trip':'create',trip:d.id,data:{
      title:d.title,start:d.start,end:d.end,fx:d.fx,version:d.version,cover:d.cover?.id??null
     }})
    }catch(error){advance(null);throw error}
    if(draft){
     storeDraft(draft,null)
     advance('saved')
     return
    }
   }else{
    const data={...d,addType:customType,cost:undefined}
    if(expense)data.useTrip=undefined
    if(plan||story)data.cost=withCosts?{...d.cost,confirmActual:story&&action!=='withdraw'}:null
    await saveItem(t.id,data,action)
   }
   close()
   if(isTrip)go('reise/'+d.id+'/tag/'+d.start)
   else if(!modal.fromCosts&&!link()&&(plan||story)&&!d.published&&action!=='publish')go(tripPath(t,d.day?'tag':'ideen',d.day||''))
  },draft?'':quick?'Entwurf erfasst':action==='publish'?'Veröffentlicht':'Gespeichert')
 }
 function locate(){
   if(!navigator.geolocation)return warn('Auf diesem Gerät ist kein Standort verfügbar.')
   navigator.geolocation.getCurrentPosition(({coords})=>{warn('');patch({lat:coords.latitude,lng:coords.longitude})},()=>warn('Standort nicht verfügbar. Bitte Koordinaten eingeben.'))
 }
 function choose(files){
  warn('')
  const add=[]
  for(const blob of files){
   if(!limits.types.includes(blob.type)||blob.size>limits[blob.type.split('/')[0]])return warn('Dateiformat oder Größe nicht unterstützt.')
   add.push({id:uuid(),blob,mime:blob.type})
  }
  if(d.files.length+add.length>24)return warn('Maximal 24 Dateien.')
  patch({files:[...d.files,...add]})
 }
 const latest=trips.find(x=>x.id===t?.id)
 const changed=isTrip?latest:latest?.items.find(e=>e.id===d.id)
 const visibility=Object.entries(visibilityNames).filter(([v])=>v!=='private'||plan&&(!d.author||d.author===uid))
 const types=categoryOptions(latest||t)
 const typeKey=expense?'category':'type'
 const formTitle=quick?entryLabels[kind]:entryLabels[kind]+(d.version?' bearbeiten':isTrip?' anlegen':' hinzufügen')
 return <Sheet title={formTitle} dirty={!draft&&(d!==initial||withCosts!==!!originalCost)}>
 {progress?<TripProgress name={d.title} saved={progress==='saved'} onContinue={()=>{close();go('reise/'+d.id+'/tag/'+d.start)}}/>:
 <form className="stack" onSubmit={submit}>
 {!quick&&field('title',isTrip?'Reisename':kind==='expense'?'Bezeichnung':'Titel',{required:true,maxLength:160,placeholder:isTrip?'z. B. Thailand im Frühjahr':''})}
 {isTrip?<><div className="pair">
 {field('start','Beginn',{type:'date',required:true,onChange:start=>patch({start,end:start>d.end?start:d.end})})}{field('end','Ende',{type:'date',required:true,min:d.start})}
 </div><Field label="Währungsmodus" value={d.fx.perStop?'stop':'all'} options={[['all','Eine Landeswährung für die ganze Reise'],['stop','Landeswährung je Stopp']]} onChange={v=>patch({fx:{...d.fx,perStop:v==='stop'}})}/>
 <Fx value={d.fx} onChange={patchFx}/><small>Auswertung in EUR. Änderungen gelten nur für neue Ausgaben.</small>
 {d.version&&<fieldset className="stack"><legend>Titelbild</legend>
 {d.cover&&<Media file={d.cover} trip={d.id} alt="Aktuelles Titelbild" large/>}
 <label className="upload"><Camera size={19}/>Eigenes Titelbild auswählen
 <input type="file" accept={limits.types.filter(m=>m.startsWith('image/')).join(',')} onChange={event=>{
  const blob=event.target.files[0]
  event.target.value=''
  if(!blob)return
  if(!blob.type.startsWith('image/')||!limits.types.includes(blob.type)||blob.size>limits.image){
   warn('Bildformat oder Größe nicht unterstützt.')
   return
  }
  warn('')
  patch({cover:{id:uuid(),mime:blob.type,blob}})
 }}/></label>
 {d.cover&&<Button onClick={()=>patch({cover:null})}>Standardbild verwenden</Button>}
 </fieldset>}</>:<>
 {(plan||story||expense)&&<>
 <Field label={expense?'Kategorie':'Art'} value={customType?'':d[typeKey]} options={[...types,['',expense?'Weitere Kategorie hinzufügen':'Weitere Art hinzufügen']]} onChange={type=>{
  setCustomType(type==='')
  patch({[typeKey]:type})
 }}/>
 {customType&&field(typeKey,expense?'Neue Kategorie':'Neue Art',{required:true,maxLength:60,placeholder:'z. B. Souvenir'})}
 </>}
 <div className={kind==='stop'?'pair':''}>{field('day',kind==='stop'?'Von':'Datum',{...dateProps,onChange:day=>{
  const next={day:day||null,until:day>d.until?day:d.until}
  if(expense&&!d.stop&&!d.version)next.currency='EUR'
  if((plan||story)&&!d.cost.stop&&!originalCost)next.cost={...d.cost,currency:'EUR'}
  patch(next)
 }})}
 {kind==='stop'&&field('until','Bis',{...dateProps,min:d.day})}</div>
 {(plan||story)&&<fieldset className="stack"><legend>{plan?'Geplante Kosten':'Kosten'}</legend>
 <Check value={withCosts} onChange={setWithCosts}>Kosten erfassen</Check>
 {withCosts&&<>
 {story&&originalCost?.planned&&<small>Aus dem Plan übernommen. Beim Speichern werden diese Kosten als Istkosten erfasst.</small>}
 <ExpenseFields d={{...d.cost,day:d.day}} patch={patchCost} t={t} original={originalCost}/>
 </>}
 </fieldset>}
 {expense?<ExpenseFields d={d} patch={patch} t={t} original={initial.version?initial:null}/>:<>
 {(story||plan||quick)&&field('body',plan?'Notizen':'Was hast du erlebt?',{rows:4,maxLength:30000})}
 {!quick&&<>
 {field('place','Ort',{required:kind==='stop'})}
 <details open={d.lat!=null}><summary>Koordinaten für die Karte</summary>
 <div className="pair">{field('lat','Breitengrad',{type:'number',step:'any',min:-90,max:90})}{field('lng','Längengrad',{type:'number',step:'any',min:-180,max:180})}</div>
 <Button icon={LocateFixed} onClick={locate}>Standort übernehmen</Button></details>
 {kind==='stop'&&t.fx.perStop&&<Fx value={d.fx} onChange={patchFx}/>}
 {(story||plan)&&field('links','Links · eine URL je Zeile',{rows:2,placeholder:'https://…'})}
 {plan&&d.type==='To-do'&&<Check value={d.done} onChange={done=>patch({done})}>Erledigt</Check>}
 </>}
 {(story||plan||quick)&&<>
 <label className="upload"><Camera size={19}/>{quick?'Fotos hinzufügen':'Fotos oder Videos hinzufügen'}
 <input type="file" multiple accept={limits.types.filter(m=>!quick||m.startsWith('image')).join(',')} onChange={e=>{choose(e.target.files);e.target.value=''}}/></label>
 <small>Fotos bis {limits.image/1048576} MB{!quick&&' · Videos bis '+limits.video/1048576+' MB'}</small>
 {d.files.map(f=><div className="row" key={f.id}>
 <Media actions file={f} entry={d.id} trip={t.id} alt={d.title}/>
 {story&&f.mime.startsWith('image')&&<Button icon={Star} aria-pressed={!!f.highlight} label="Foto als Highlight markieren" onClick={()=>patch({files:d.files.map(a=>a.id===f.id?{...f,highlight:!f.highlight}:a)})}/>}
 <Button icon={X} label="Datei entfernen" onClick={()=>patch({files:d.files.filter(x=>x.id!==f.id)})}/></div>)}
 </>}
 {!quick&&field('visibility',story?'Sichtbarkeit bei Veröffentlichung':'Sichtbarkeit',{options:visibility})}
 {story&&<Check value={d.highlight} onChange={highlight=>patch({highlight})}>Als Highlight markieren</Check>}
 {quick&&<small>Wird als Entwurf gespeichert und bei Verbindung übertragen. Es erfolgt keine Veröffentlichung.</small>}
 </>}
 </>}
 {warning&&<p role="alert">{warning}</p>}
 <Feedback/>
 {d.version&&changed&&d.version!==changed.version&&<details open><summary>Neuere Version ansehen</summary><p>{changed.title} · {changed.day||changed.start}</p><p className="prose">{changed.body||changed.place||changed.amount}</p><small>Kopiere deine Änderungen vor dem Neuladen.</small></details>}
 {error&&<Button onClick={async()=>{if(confirm('Eingaben verwerfen und aktuellen Stand laden?')){close();await refresh()}}}>Aktuellen Stand laden</Button>}
 <div className="row actions">
 {draft&&<Button styleName="ghost" disabled={busy} onClick={()=>{if(confirm('Reiseentwurf verwerfen?')){storeDraft(draft,null);close()}}}>Entwurf verwerfen</Button>}
 <Button type="submit" value="save" styleName={story&&!d.published?'':'primary'} disabled={busy}>{(story&&!d.published)||quick?'Entwurf speichern':'Speichern'}</Button>
 {story&&!d.published&&<Button type="submit" value="publish" icon={Send} styleName="primary" disabled={busy}>Veröffentlichen</Button>}
 {story&&d.published&&<Button type="submit" value="withdraw" disabled={busy}>Veröffentlichung zurücknehmen</Button>}
 {d.version&&!isTrip&&<Button label="Eintrag löschen" icon={Trash2} styleName="danger" disabled={busy} onClick={()=>confirm('Eintrag und zugehörige Kommentare löschen?')&&run(async()=>{await api({action:'delete',trip:t.id,entry:d.id,version:d.version});close()},'Gelöscht')}/>}
 </div></form>}</Sheet>
}
export function Access({t}){
 const {uid,run,busy}=useBook(),[email,setEmail]=useState(''),[copied,copy]=useState(false)
 const send=(action,extra={})=>run(()=>api({action,trip:t.id,...extra}),'Zugänge aktualisiert')
 const url=location.origin+'/#/lesen/'+t.share
 return <Sheet title="Reise teilen"><div className="stack">
 {t.people.map(p=><div className="row between" key={p.id}>{p.name}{uid===p.id?<small>Ersteller</small>:<Button disabled={busy} onClick={()=>confirm('Zugang widerrufen?')&&send('remove',{person:p.id})}>Entfernen</Button>}</div>)}
 <form className="stack" onSubmit={e=>{e.preventDefault();send('invite',{email})}}>
 <Field label="E-Mail eines registrierten Kontos" type="email" required value={email} onChange={setEmail}/>
 <small>Das Konto erhält sofort Bearbeitungsrechte und sieht die Reise in seiner Übersicht.</small>
 <Button type="submit" icon={UserPlus} disabled={busy}>Mitreisende hinzufügen</Button></form>
 <h3>Leselink</h3><p>Alle mit diesem Link können öffentliche Pläne, Stopps und Beiträge lesen.</p>
 {t.share?<><input aria-label="Leselink" readOnly value={url} onFocus={e=>e.target.select()}/><Button icon={Link2} onClick={async()=>{try{await navigator.clipboard.writeText(url);copy(true)}catch{copy(false)}}}>{copied?'Kopiert':'Link kopieren'}</Button>
 <Button styleName="danger" disabled={busy} onClick={()=>confirm('Link und alle darüber erteilten Lesezugänge widerrufen?')&&send('revoke')}>Link widerrufen</Button></>:<Button disabled={busy} onClick={()=>send('share')}>Leselink erstellen</Button>}
 <Feedback/></div></Sheet>
}
