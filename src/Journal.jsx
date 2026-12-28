import React,{useState} from 'react'
import {Star,BookOpen,MapPin,Camera,Plus,Pencil,Bookmark,Send,ArrowUp,ArrowDown,MessageCircle,CheckCircle,Printer,ArrowLeft,ArrowRight} from 'lucide-react'
import {api,saveItem,uuid,link,byDay,dayLabel,shift,go,tripPath} from './client'
import {useBook,Button,Field,Media,Check,Sheet,Empty,Feedback} from './ui'
import {visibilityNames} from './Editor'

export function Entry({t,e,feed=false,plans}){
 const {run,busy,open,trips,refresh}=useBook()
 const [comment,input]=useState(''),[comments,expand]=useState(false)
 const edit=t.editor,plan=e.kind==='plan',story=e.kind==='story',stop=e.kind==='stop'
 const existing=plan&&t.items.find(a=>a.source===e.id)
 const modify=patch=>run(()=>saveItem(t.id,{...e,...patch}),'Gespeichert')
 const move=n=>{
   const i=plans.findIndex(p=>p.id===e.id)
   const other=plans[i+n]
   if(!other)return
   const next=plans[i+2*n]
   modify({rank:next?(other.rank+next.rank)/2:other.rank+n*1024})
 }
 function experience(){
   if(existing)return open({kind:'story',t,item:existing})
   run(async()=>{
    const {day,title,body,place,lat,lng,links}=e
    const saved=await saveItem(t.id,{id:uuid(),kind:'story',day,title,body,place,lat,lng,links,visibility:'public',source:e.id})
    const data=await refresh()
    const item=data?.find(a=>a.id===t.id)?.items.find(x=>x.id===saved.id)
    if(item)open({t,kind:'story',item})
   },'Entwurf angelegt',false)
 }
 const person=id=>t.people?.find(p=>p.id===id)?.name||'Mitreisende'
 const notes=e.comments||[]
 return <article className="panel stack">
 <div className="row between">
 <div className="row compact">
 {feed&&<button className="inline" onClick={()=>go(tripPath(t,'tag',e.day))}>{t.title}</button>}
 <small>{stop?'Stopp':story?e.published?'Veröffentlicht':'Entwurf':e.type}</small>
 {edit&&<small className="badge">{visibilityNames[e.visibility]}</small>}
 {e.highlight&&<Star className="pink" size={18}/>}
 </div>
 {edit&&<Button icon={Pencil} label="Bearbeiten" styleName="ghost" onClick={()=>open({t,item:e,kind:e.kind})}/>}
 </div>
 <div><h3>{e.title}</h3>
 {story&&<small>Erlebt am {dayLabel(e.day)}{e.published&&' · Veröffentlicht '+new Date(e.published).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})}</small>}
 {stop&&<small>{dayLabel(e.day)} – {dayLabel(e.until)}{edit&&' · 1 EUR = '+(t.fx.perStop?e.fx:t.fx).rate+' '+(t.fx.perStop?e.fx:t.fx).currency}</small>}
 {e.place&&<p className="row compact"><MapPin size={16}/>{e.place}</p>}</div>
 {e.body&&<div className="prose">{e.body}</div>}
 {e.links?.split(/\s+/).filter(Boolean).map((a,i)=><a key={i} href={a} target="_blank" rel="noopener noreferrer">{a}</a>)}
 {e.files?.length>0&&<div className="gallery">{e.files.map(f=><div key={f.id}>{f.highlight&&<small className="pink">★ Highlight</small>}<Media large file={f} trip={t.id} entry={e.id} alt={e.title}/></div>)}</div>}
 {plan&&e.type==='To-do'&&(edit?<Check value={e.done} onChange={done=>modify({done})}>Erledigt</Check>:<small>{e.done?'Erledigt':'Offen'}</small>)}
 {!stop&&<div className="row compact">
 {edit&&plan&&e.day&&<Button icon={CheckCircle} disabled={busy} onClick={experience}>{existing?'Erlebnis öffnen':'Als erlebt übernehmen'}</Button>}
 {edit&&plans?.length>1&&[-1,1].map(n=><Button key={n} icon={n<0?ArrowUp:ArrowDown} styleName="ghost" disabled={busy||!plans[plans.indexOf(e)+n]} label={n<0?'Nach oben':'Nach unten'} onClick={()=>move(n)}/>)}
 {feed&&trips.some(a=>a.editor)&&<Button icon={Bookmark} onClick={()=>open({kind:'remember',item:e})}>Ort merken</Button>}
 {(edit||notes.length>0)&&<Button icon={MessageCircle} label="Kommentare" styleName="ghost" aria-expanded={comments} onClick={()=>expand(!comments)}>{notes.length}</Button>}
 </div>}
 {comments&&<div className="stack">{notes.map(c=><div key={c.id}><small>{edit&&person(c.author)+' · '}{new Date(c.created).toLocaleDateString('de-DE')}</small><div className="prose">{c.body}</div></div>)}
 {edit&&<form className="row" onSubmit={ev=>{ev.preventDefault();const body=comment;run(async()=>{await api({action:'comment',id:uuid(),trip:t.id,entry:e.id,body});input('')},'Kommentiert')}}>
 <input aria-label="Kommentar" required maxLength={4000} value={comment} onChange={ev=>input(ev.target.value)} placeholder="Kommentar schreiben…"/><Button type="submit" disabled={busy} icon={Send} label="Kommentar senden"/></form>}</div>}
 </article>
}
export function Remember({item}){
 const {trips,open}=useBook()
 return <Sheet title="Als Idee merken"><div className="stack"><p>Wähle die Zielreise. Du kannst Ort, Text und Sichtbarkeit vor dem Speichern anpassen.</p>
 {trips.filter(t=>t.editor).map(t=><Button key={t.id} onClick={()=>{
  const {title,body,links,place,lat,lng}=item
  open({t,kind:'plan',day:null,item:{title,body,links,place,lat,lng}})
 }}>{t.title}</Button>)}</div></Sheet>
}
export function Journal({t,tab,day}){
 const {open}=useBook(),[search,query]=useState(''),[stars,toggle]=useState(false)
 const ideas=tab==='ideen',stops=tab==='stopps',history=tab==='chronik'
 const all=t.items.filter(e=>e.kind!=='expense'&&(ideas?!e.day:stops?e.kind==='stop':history?e.kind==='story'&&(!stars||e.highlight||e.files?.some(f=>f.highlight)):e.day===day||e.kind==='stop'&&e.day<=day&&e.until>=day)).sort(byDay)
 const match=e=>[e.title,e.place,e.body,e.links,...e.comments.map(c=>c.body)].join(' ').toLowerCase().includes(search.toLowerCase())
 const items=all.filter(match)
 const add=kind=>open({kind,t,day:ideas?null:day})
 const jump=d=>go(tripPath(t,'tag',d))
 const show=e=><Entry key={e.id} e={e} t={t} plans={e.kind==='plan'&&!search?all.filter(p=>p.kind==='plan'):undefined}/>
 return <div className="stack">
 {tab==='tag'?<>
 <div className="row between">
 <Button icon={ArrowLeft} disabled={day<=t.start} label="Vorheriger Tag" onClick={()=>jump(shift(day,-1))}/>
 <label className="day">Tag {Math.round((Date.parse(day)-Date.parse(t.start))/86400000)+1} · {dayLabel(day,{weekday:'long'})}
 <input aria-label="Reisetag" type="date" min={t.start} max={t.end} value={day} onChange={e=>{const d=e.target.value;if(d>=t.start&&d<=t.end)jump(d)}}/></label>
 <Button icon={ArrowRight} disabled={day>=t.end} label="Nächster Tag" onClick={()=>jump(shift(day,1))}/>
 </div>
 {t.editor&&<div className="row quick-actions"><Button styleName="primary" icon={Camera} onClick={()=>add('quick')}>Schnelleintrag</Button><Button icon={Plus} onClick={()=>add('plan')}>Plan</Button><Button icon={Plus} onClick={()=>add('story')}>Erlebnis</Button></div>}
 </>:<div className="row between"><h2>{ideas?'Ideen ohne Datum':stops?'Stationen':'Reisechronik'}</h2>
 {t.editor&&(ideas||stops)&&<Button styleName="primary" icon={Plus} onClick={()=>add(ideas?'plan':'stop')}>{ideas?'Idee':'Stopp'}</Button>}
 {history&&t.editor&&<div className="row"><Button icon={Star} aria-pressed={stars} onClick={()=>toggle(!stars)}>Highlights</Button><Button icon={Printer} onClick={()=>open({kind:'album',t})}>Album</Button></div>}</div>}
 {all.length>0&&<input type="search" aria-label="Einträge durchsuchen" placeholder="Einträge durchsuchen" value={search} onChange={e=>query(e.target.value)}/>}
 {!items.length?<Empty icon={BookOpen} title={search?'Keine Treffer':stars?'Noch keine Highlights':'Noch keine Einträge'}><p>{!t.editor?'Hier erscheinen die freigegebenen Inhalte.':ideas?'Sammle Ideen und ordne sie später einem Reisetag zu.':stops?'Ergänze die Stationen deiner Reise.':history?'Halte deine Erlebnisse in der Tagesansicht fest.':'Plane diesen Tag oder halte dein erstes Erlebnis fest.'}</p></Empty>:tab==='tag'?<>
 {items.filter(e=>e.kind==='stop').map(show)}
 {['plan','story'].map(k=>items.some(e=>e.kind===k)&&<React.Fragment key={k}><h2>{k==='plan'?'Planung':'Erlebnisse'}</h2>{items.filter(e=>e.kind===k).map(show)}</React.Fragment>)}
 </>:items.map(show)}
 </div>
}
export function Album({t}){
 const {run,busy}=useBook()
 const [shared,share]=useState(true),[selection,select]=useState([]),[coords,include]=useState(true)
 const stories=trip=>trip.items.filter(e=>e.kind==='story'&&(!shared||e.published&&e.visibility==='public')).sort(byDay)
 const ids=e=>[e.id,...e.files.filter(f=>f.mime.startsWith('image')).map(f=>f.id)]
 const option=(id,label)=><Check key={id} value={selection.includes(id)} onChange={v=>select(v?[...selection,id]:selection.filter(x=>x!==id))}>{label}</Check>
 async function print(){
   const fresh=(await api({action:'list'})).trips.find(a=>a.id===t.id)
   if(!fresh?.editor)throw Error('Zugriff widerrufen.')
   const album=document.createElement('main');album.id='album'
   const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;album.append(el);return el}
   add('h1',fresh.title)
   const urls=[]
   try{
    let count=0
    for(const e of stories(fresh)){
      if(!ids(e).some(id=>selection.includes(id)))continue
      count++
      add('h2',dayLabel(e.day)+' · '+e.title+(e.highlight?' ★':''))
      if(selection.includes(e.id))add('p',e.body)
      if(coords){add('p',e.place);if(e.lat!=null)add('a',e.lat+', '+e.lng+' · Auf Karte öffnen').href='https://www.openstreetmap.org/?mlat='+e.lat+'&mlon='+e.lng+'#map=14/'+e.lat+'/'+e.lng}
      for(const f of e.files.filter(f=>selection.includes(f.id)&&f.mime.startsWith('image'))){
       const url=URL.createObjectURL(await api({action:'file',trip:t.id,entry:e.id,id:f.id}))
       urls.push(url);const img=add('img','');img.src=url;await img.decode()
      }
    }
    if(!count)throw Error('Keine freigegebenen Einträge ausgewählt.')
    document.body.append(album);window.print()
   }finally{album.remove();urls.forEach(url=>URL.revokeObjectURL(url))}
 }
 return <Sheet title="Reisealbum"><div className="stack">
 <Check value={shared} onChange={v=>{share(v);select([])}}>Teilbar · nur öffentliche Beiträge</Check>
 <Check value={coords} onChange={include}>Orte und Kartenlinks hinzufügen</Check>
 <p>Titel und Datum begleiten jede Auswahl. Exportierte Kopien lassen sich nicht widerrufen.</p>
 <Button onClick={()=>select(stories(t).flatMap(e=>e.highlight?ids(e):e.files.filter(f=>f.highlight).map(f=>f.id)))}>Highlights auswählen</Button>
 {stories(t).map(e=><fieldset key={e.id}><legend>{e.title}</legend>{option(e.id,'Text übernehmen')}{e.files.filter(f=>f.mime.startsWith('image')).map((f,i)=><div className="row" key={f.id}><Media file={f} trip={t.id} entry={e.id} alt={e.title}/>{option(f.id,'Foto '+(i+1))}</div>)}</fieldset>)}
 <Feedback/><Button icon={Printer} styleName="primary" disabled={!selection.length||busy} onClick={()=>run(print,'',false)}>Drucken oder als PDF sichern</Button>
 </div></Sheet>
}
