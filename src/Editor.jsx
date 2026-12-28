import React,{useState} from 'react'
import {Camera,X,Star,LocateFixed,Trash2,Send,Link2,UserPlus} from 'lucide-react'
import {api,saveItem,uuid,enqueue,go,today,tripPath,money,link} from './client'
import {Button,Field,Check,Sheet,Media,Feedback,useBook} from './ui'
import {categories,convert} from '../supabase/functions/travelbook/money.js'

const labels={plan:'Plan',story:'Erlebnis',quick:'Schnelleintrag',expense:'Ausgabe',stop:'Stopp',trip:'Reise'}
export const visibilityNames={team:'Mitreisende',public:'Public · Alle mit Lesefreigabe',private:'Nur ich'}
const decimal=v=>v.replace(',','.')
function Fx({value,onChange}){
 const patch=v=>onChange({...value,...v})
 return <div className="pair">
 <Field label="Landeswährung" required pattern="[A-Z]{3}" maxLength={3} value={value.currency} onChange={v=>patch({currency:v.toUpperCase(),rate:v.toUpperCase()==='EUR'?'1':''})}/>
 <Field label={'1 EUR in '+value.currency} required inputMode="decimal" disabled={value.currency==='EUR'} value={value.rate} onChange={v=>patch({rate:decimal(v)})}/></div>
}
function ExpenseFields({d,patch,field,t,original}){
 const stops=t.items.filter(e=>e.kind==='stop')
 const stop=stops.find(e=>e.id===d.stop)
 const keep=original.version&&(original.stop||'')===(d.stop||'')&&!d.resetRate
 const fx=keep?original.fx:stop?(t.fx.perStop?stop.fx:t.fx):d.useTrip?t.fx:{currency:'EUR',rate:'1'}
 const curr=fx.currency
 let amount
 try{if(d.amount)amount=convert(d.amount,d.currency,fx)}catch{}
 const participants=t.people.map(p=>[p.id,p.name])
 return <>
 <Check value={d.tripWide} onChange={v=>patch({tripWide:v})}>Reiseweit · keinem Tag zuordnen</Check>
 {field('category','Kategorie',{options:categories})}
 <Field label="Stopp und Kursquelle" value={d.stop||''} options={ [['','Ohne Stopp'],...stops.map(s=>[s.id,s.title+' · '+s.day+' · '+(t.fx.perStop?s.fx:t.fx).currency])] } onChange={v=>patch({stop:v,currency:'EUR',resetRate:true,useTrip:false})}/>
 {!stop&&<Check value={d.useTrip} onChange={v=>patch({useTrip:v,currency:'EUR',resetRate:true})}>Reisekurs verwenden ({t.fx.currency})</Check>}
 {keep&&<Check value={false} onChange={()=>patch({resetRate:true,currency:'EUR'})}>Auf aktuellen Kurs umstellen</Check>}
 <div className="pair">{field('amount','Betrag',{inputMode:'decimal',required:true,onChange:v=>patch({amount:decimal(v)})})}
 {field('currency','Eingabewährung',{options:curr==='EUR'?['EUR']:['EUR',curr]})}</div>
 <div className="notice">1 EUR = {fx.rate} {curr}{amount&&<strong> · {money(amount.euro)}{curr!=='EUR'&&' / '+money(amount.local,curr)}</strong>}</div>
 {field('payer','Bezahlt von',{options:[['','Keine Angabe'],...participants]})}
 <Check value={d.shared} onChange={v=>patch({shared:v,people:v?t.people.map(p=>p.id):[]})}>Gemeinsam abrechnen</Check>
 {d.shared&&<fieldset><legend>Beteiligte · gleiche Anteile</legend>{participants.map(([id,n])=><Check key={id} value={d.people.includes(id)} onChange={v=>patch({people:v?[...d.people,id]:d.people.filter(x=>x!==id)})}>{n}</Check>)}</fieldset>}
 </>
}
export function Editor({modal}){
 const {run,uid,busy,close,limits,syncNow,error,refresh,trips}=useBook()
 const {kind,t,item,day}=modal
 const [initial]=useState(()=>({
  id:uuid(),kind:kind==='quick'?'story':kind,title:'',day:day===undefined?t?.start:day,
  start:today(),end:today(),until:day||t?.start,fx:kind==='stop'&&t?.fx.perStop&&t.items.some(e=>e.kind==='stop')?{currency:'',rate:''}:t?.fx||{currency:'EUR',rate:'1',perStop:false},
  type:day===null?'Idee':'Aktivität',visibility:['quick','story'].includes(kind)?'public':'team',files:[],
  category:categories[0],currency:'EUR',people:[],...item
 }))
 const [d,update]=useState(initial),[warning,warn]=useState('')
 const patch=value=>update(old=>({...old,...value}))
 const field=(k,label,options={})=><Field label={label} value={d[k]} onChange={v=>patch({[k]:v})} {...options}/>
 const isTrip=kind==='trip',story=kind==='story',plan=kind==='plan',quick=kind==='quick'
 const dateProps={type:'date',required:true,min:d.tripWide?undefined:t?.start,max:d.tripWide?undefined:t?.end}
 async function submit(event){
  event.preventDefault()
  const action=event.nativeEvent.submitter?.value||'save'
  if((action==='publish'||(d.published&&action==='save'))&&!confirm('Beitrag für „'+visibilityNames[d.visibility]+'“ veröffentlichen?'))return
  if(!navigator.onLine&&!quick)return warn('Zurzeit offline. Lass das Formular bis zur Wiederverbindung geöffnet.')
  if(quick&&!d.body?.trim()&&!d.files.length)return warn('Bitte Text oder ein Foto hinzufügen.')
  await run(async()=>{
   if(quick){
    await enqueue(uid,t.id,{...d,title:d.body?.trim().split('\n')[0].slice(0,100)||'Fotomoment'})
    await syncNow()
   }else if(isTrip){
    await api({action:d.version?'trip':'create',trip:d.id,data:{title:d.title,start:d.start,end:d.end,fx:d.fx,version:d.version}})
   }else await saveItem(t.id,d,action)
   close()
   if(isTrip)go('reise/'+d.id+'/tag/'+d.start)
   else if(!link()&&['plan','story'].includes(kind)&&!d.published&&action!=='publish')go(tripPath(t,d.day?'tag':'ideen',d.day||''))
  },quick?'Entwurf erfasst':action==='publish'?'Veröffentlicht':'Gespeichert')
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
 return <Sheet title={quick?labels[kind]:labels[kind]+(d.version?' bearbeiten':isTrip?' anlegen':' hinzufügen')} dirty={d!==initial}>
 <form className="stack" onSubmit={submit}>
 {!quick&&field('title',isTrip?'Reisename':kind==='expense'?'Bezeichnung':'Titel',{required:true,maxLength:160,placeholder:isTrip?'z. B. Thailand im Frühjahr':''})}
 {isTrip?<><div className="pair">
 {field('start','Beginn',{type:'date',required:true,onChange:start=>patch({start,end:start>d.end?start:d.end})})}{field('end','Ende',{type:'date',required:true,min:d.start})}
 </div><Field label="Währungsmodus" value={d.fx.perStop?'stop':'all'} options={[['all','Eine Landeswährung für die ganze Reise'],['stop','Landeswährung je Stopp']]} onChange={v=>patch({fx:{...d.fx,perStop:v==='stop'}})}/>
 <Fx value={d.fx} onChange={fx=>patch({fx})}/><small>Auswertung in EUR. Änderungen gelten nur für neue Ausgaben.</small></>:<>
 {plan&&field('type','Art',{options:['Ort','Unterkunft','Aktivität','Restaurant','To-do','Idee']})}
 <div className={kind==='stop'?'pair':''}>{field('day',kind==='stop'?'Von':plan?'Tag · leer lassen für Ideen':'Datum',{...dateProps,required:!plan,onChange:day=>patch({day:day||null,until:day>d.until?day:d.until})})}
 {kind==='stop'&&field('until','Bis',{...dateProps,min:d.day})}</div>
 {kind==='expense'?<ExpenseFields d={d} patch={patch} field={field} t={t} original={initial}/>:<>
 {(story||plan||quick)&&field('body',plan?'Notizen':'Was hast du erlebt?',{rows:4,maxLength:30000})}
 {!quick&&<>
 {field('place','Ort',{required:kind==='stop'})}
 <details open={d.lat!=null}><summary>Koordinaten für die Karte</summary>
 <div className="pair">{field('lat','Breitengrad',{type:'number',step:'any',min:-90,max:90})}{field('lng','Längengrad',{type:'number',step:'any',min:-180,max:180})}</div>
 <Button icon={LocateFixed} onClick={locate}>Standort übernehmen</Button></details>
 {kind==='stop'&&t.fx.perStop&&<Fx value={d.fx} onChange={fx=>patch({fx})}/>}
 {(story||plan)&&field('links','Links · eine URL je Zeile',{rows:2,placeholder:'https://…'})}
 {plan&&d.type==='To-do'&&<Check value={d.done} onChange={done=>patch({done})}>Erledigt</Check>}
 </>}
 {(story||plan||quick)&&<>
 <label className="upload"><Camera size={19}/>{quick?'Fotos hinzufügen':'Fotos oder Videos hinzufügen'}
 <input type="file" multiple accept={limits.types.filter(m=>!quick||m.startsWith('image')).join(',')} onChange={e=>{choose(e.target.files);e.target.value=''}}/></label>
 <small>Fotos bis {limits.image/1048576} MB{!quick&&' · Videos bis '+limits.video/1048576+' MB'}</small>
 {d.files.map(f=><div className="row" key={f.id}>
 <Media file={f} entry={d.id} trip={t.id} alt={d.title}/>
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
 <Button type="submit" value="save" styleName={story&&!d.published?'':'primary'} disabled={busy}>{(story&&!d.published)||quick?'Entwurf speichern':'Speichern'}</Button>
 {story&&!d.published&&<Button type="submit" value="publish" icon={Send} styleName="primary" disabled={busy}>Veröffentlichen</Button>}
 {story&&d.published&&<Button type="submit" value="withdraw" disabled={busy}>Veröffentlichung zurücknehmen</Button>}
 {d.version&&!isTrip&&<Button label="Eintrag löschen" icon={Trash2} styleName="danger" disabled={busy} onClick={()=>confirm('Eintrag und zugehörige Kommentare löschen?')&&run(async()=>{await api({action:'delete',trip:t.id,entry:d.id,version:d.version});close()},'Gelöscht')}/>}
 </div></form></Sheet>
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
