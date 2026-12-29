import React,{useState,useEffect,useRef,useCallback,lazy,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {Plane,Newspaper,Map,CalendarDays,Wallet,Plus,ChevronRight,Settings,Users,LogOut,RefreshCw,WifiOff,Camera,Trash2,Bell,BookOpen} from 'lucide-react'
import {auth,emailConfirmationCallback,api,today,dayLabel,go,link,tripPath,queue,sync,get,set,del} from './client'
import {Book,Brand,Button,Empty,Feedback,Media,Sheet,useBook} from './ui'
import {Editor,IdeaEditor,Access,entryLabels} from './Editor'
import {Entry,Journal,Album,Remember} from './Journal'
import Costs,{BudgetEditor} from './Costs'
import Auth from './Auth'
import './tokens.css'
import './app.css'
const MapView=lazy(()=>import('./Map.jsx'))

function Home(){
 const {trips,open}=useBook()
 const group=edit=>trips.filter(t=>t.editor===edit).map(t=>
 <a className="panel row between trip" key={t.id} href={'#/'+tripPath(t)}>
 {t.cover?<Media file={t.cover} trip={t.id} alt=""/>:<img className="default-cover" src="/alpen.webp" alt=""/>}
 <div><small>{dayLabel(t.start)} – {dayLabel(t.end)}</small>
 <h2>{t.title}</h2><p>{1+Math.round((Date.parse(t.end)-Date.parse(t.start))/86400000)} Tage · {t.editor?t.people.length+' Reisende':'Folge ich'}</p></div><ChevronRight/></a>)
 const own=group(true),following=group(false)
 return <div className="stack">
 <div className="hero"><h1>Meine Reisen</h1><Button icon={Plus} styleName="primary" onClick={()=>open({kind:'trip'})}>Neue Reise</Button></div>
 {own.length?<><h2>Eigene und gemeinsame Reisen</h2>{own}</>:<Empty icon={Plane} title="Wohin geht deine nächste Reise?"><p>Lege eine Reise an, um Tage zu planen und Mitreisende hinzuzufügen.</p></Empty>}
 {following.length>0&&<><h2>Gefolgte Reisen</h2>{following}</>}
 </div>
}
function Feed({t,day}){
 const {trips}=useBook()
 const posts=trips.flatMap(t=>t.items.filter(e=>e.published).map(e=>({t,e}))).sort((a,b)=>Date.parse(b.e.published)-Date.parse(a.e.published))
 return <div className="stack"><div className="row between"><h1>Newsfeed</h1>
 {t&&<a className="btn" href={'#/'+tripPath(t,'chronik',day)}>Reisechronik</a>}</div>
 {posts.length?posts.map(({t,e})=><Entry key={e.id} t={t} e={e} feed/>):<Empty icon={Newspaper} title="Noch keine Beiträge"><p>Hier erscheinen veröffentlichte Erlebnisse aus eigenen und gefolgten Reisen.</p></Empty>}</div>
}
function BottomNav({t,tab,day,mode}){
 const {open}=useBook()
 const [creating,show]=useState(false)
 const trigger=useRef(),createNav=useRef()
 useEffect(()=>show(false),[tab,day,mode,t?.id])
 useEffect(()=>{
  if(!creating)return
  const dismiss=event=>{if(!createNav.current?.contains(event.target))show(false)}
  document.addEventListener('pointerdown',dismiss)
  return ()=>document.removeEventListener('pointerdown',dismiss)
 },[creating])
 const destinations=[['news','Newsfeed',Newspaper]]
 if(t){
  destinations.push(['tag','Tage',CalendarDays])
  if(t.editor)destinations.push(['create','Erstellen',Plus])
  destinations.push(['karte','Karte',Map])
  if(t.editor)destinations.push(['kosten','Kostenmonitor',Wallet])
 }
 const current=t?({ideen:'tag',chronik:'news',stopps:'karte'}[tab]||tab):mode==='news'?'news':null
 const selected=creating?'create':current
 const position=destinations.findIndex(([route])=>route===selected)
 return <nav className="bottom-nav" aria-label="Hauptnavigation">
 <div className="bottom-nav-items" data-has-selection={position>=0} data-menu-open={creating}
  style={{'--nav-count':destinations.length,'--pill-position':Math.max(0,position)}}>
 {destinations.map(([route,label,Icon])=>{
  if(route!=='create')return <a key={route} className="bottom-nav-item" data-selected={route===selected}
   href={'#/'+(t?tripPath(t,route,day):route)} aria-current={route===current?'page':undefined}>
   <Icon size={20}/><span>{route==='kosten'?<>Kosten<wbr/>monitor</>:label}</span>
  </a>
  return <div key={route} ref={createNav} className="create-nav"
   onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}
   onKeyDown={e=>{if(e.key==='Escape'&&creating){trigger.current.focus();show(false)}}}>
   <button ref={trigger} type="button" className="bottom-nav-item" data-selected={creating}
    aria-expanded={creating} aria-controls={creating?'create-actions':undefined}
    onClick={()=>show(!creating)}><Icon size={21}/>{label}</button>
   {creating&&<div className="stack create-actions" id="create-actions" role="group" aria-label="Eintrag erstellen">
    {[['plan',entryLabels.plan,CalendarDays],['story',entryLabels.story,BookOpen],['expense',entryLabels.expense,Wallet]].map(([kind,label,icon])=><Button key={kind} icon={icon} onClick={()=>{
     trigger.current.focus()
     show(false)
     open({kind,t,day})
    }}>{label}</Button>)}
   </div>}
  </div>
 })}
 </div>
 </nav>
}
function TripSettings({t,login}){
 const {uid,trips,open,close,run,busy}=useBook()
 const share=link()
 return <Sheet title="Einstellungen"><div className="stack">
 {t?<><h3>{t.title}</h3>
 {t.editor?<><Button icon={Settings} onClick={()=>open({kind:'trip',item:t,t})}>Reise bearbeiten</Button>
 {uid===t.owner&&<Button icon={Users} onClick={()=>open({kind:'access',t})}>Teilen</Button>}</>:
 share?<Button disabled={busy} styleName="primary" onClick={()=>uid?run(async()=>{await api({action:'follow',link:share});go('reise/'+t.id+'/chronik')},'Reise geöffnet',false):login()}>{uid?'Reise folgen':'Anmelden und folgen'}</Button>:
 <Button onClick={()=>run(async()=>{await api({action:'unfollow',trip:t.id});close();go('')},'Entfolgt')}>Entfolgen</Button>}</>:
 trips.length?trips.map(trip=><Button key={trip.id} onClick={()=>open({kind:'settings',t:trip})}>{trip.title}</Button>):<p>Du hast noch keine Reisen.</p>}
 <Feedback/>
 </div></Sheet>
}
function Notifications(){
 const {trips,run,close,busy}=useBook()
 const items=trips.flatMap(t=>(t.activity||[]).map(event=>({t,event})))
  .sort((a,b)=>b.event.id.length-a.event.id.length||b.event.id.localeCompare(a.event.id)).slice(0,100)
 return <Sheet title="Benachrichtigungen"><div className="stack">
 {items.length?<><Button disabled={busy} onClick={()=>run(()=>api({action:'notificationsSeen',ids:items.map(x=>x.event.id)}))}>Angezeigte als gelesen markieren</Button>
 {items.map(({t,event})=>{
  const entry=t.items.find(e=>e.id===event.entry)
  let section=event.section
  if(entry?.kind==='plan'||entry?.kind==='story')section=entry.day?'tag':'ideen'
  return <a className="panel stack" key={event.id} href={'#/'+tripPath(t,section,entry?.day||'')} onClick={e=>{
   e.preventDefault()
   run(async()=>{await api({action:'notificationsSeen',ids:[event.id]});close();go(tripPath(t,section,entry?.day||''))})
  }}><strong>{event.message}</strong><small>{t.title}{entry?' · '+entry.title:''} · {new Date(event.created).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})}</small></a>
 })}</>:<p>Keine neuen Änderungen an deinen Reisen.</p>}
 <Feedback/>
 </div></Sheet>
}
function WorkspaceDialog({modal,trip,uid,login}){
 if(!modal)return null
 switch(modal.kind){
  case 'access': return trip&&trip.owner===uid?<Access t={trip}/>:null
  case 'remember': return <Remember item={modal.item}/>
  case 'idea': return trip?.editor?<IdeaEditor key={modal.item?.id} modal={modal}/>:null
  case 'album': return trip?.editor?<Album t={trip}/>:null
  case 'budget': return trip?.editor?<BudgetEditor t={trip}/>:null
  case 'settings': return <TripSettings key={trip?.id} t={trip} login={login}/>
  case 'notifications': return <Notifications/>
  default: return <Editor key={modal.kind} modal={modal}/>
 }
}
function Trip({t,day,tab}){
 if(tab==='news')return <Feed t={t} day={day}/>
 if(tab==='karte')return <Suspense fallback={<p>Karte wird geladen …</p>}><MapView t={t} day={day}/></Suspense>
 if(tab==='kosten')return <Costs t={t} day={day}/>
 return <Journal key={tab+day} t={t} tab={tab} day={day}/>
}
function Workspace({user,path,confirmed}){
 const uid=user?.id,share=link()
 const [mode,id,section='tag',selected]=path.split('/')
 const [trips,update]=useState([]),[loaded,ready]=useState(false),[modal,show]=useState(null),[login,ask]=useState(false)
 const [limits,configure]=useState({types:['image/jpeg','image/webp','image/png'],image:10485760,video:33554432})
 const [error,warn]=useState(''),[notice,notify]=useState(''),[busy,wait]=useState(false),[pending,queued]=useState([]),[online,connect]=useState(navigator.onLine),[problem,report]=useState('')
 const lock=useRef(false),syncLock=useRef(false),serial=useRef(0),timer=useRef()
 const open=m=>{warn('');show(m)}
 const close=()=>open(null)
 const refresh=useCallback(async()=>{
   if(!uid&&!share)return
   const seq=++serial.current
   const cache='trips:'+uid
   try{
    if(!navigator.onLine)throw Error('Offline')
    const result=await api({action:'list',link:share})
    if(seq!==serial.current)return
    update(result.trips);configure(result.limits);report('')
    if(!share){
     const remembered=result.trips.filter(t=>t.editor).map(({id,title,start,end})=>({id,title,start,end}))
     set(cache,{remembered,limits:result.limits}).catch(()=>{})
    }
    show(m=>{
     if(!m?.t)return m
     const current=result.trips.find(t=>t.id===m.t.id&&t.editor)
     if(m.kind==='settings')return result.trips.some(t=>t.id===m.t.id)?m:null
     if(!current||m.item?.version&&m.kind!=='trip'&&!current.items.some(e=>e.id===m.item.id))return null
     return m
    })
    return result.trips
   }catch(e){
    if(seq!==serial.current)return
    if(!navigator.onLine&&!share){
     const stored=await get(cache).catch(()=>null)
     if(stored)configure(stored.limits)
     update((stored?.remembered||[]).map(t=>({...t,editor:true,people:[],items:[]})))
     show(m=>['access','album','remember'].includes(m?.kind)?null:m)
    }else{
     if(e.status===401||e.status===403||share){update([]);show(null)}
     report(e.message)
    }
   }finally{if(seq===serial.current)ready(true)}
 },[uid,share])
 const syncNow=useCallback(async()=>{
   if(!uid||share||syncLock.current)return
   syncLock.current=true
   try{
    if(navigator.onLine)await sync(uid)
    queued(await queue(uid))
   }catch{report('Lokaler Speicher ist nicht verfügbar.')}
   finally{syncLock.current=false}
 },[uid,share])
 useEffect(()=>{
   async function load(){connect(navigator.onLine);await syncNow();await refresh()}
   load()
   const poll=setInterval(()=>{if(!document.hidden&&navigator.onLine&&!lock.current)refresh()},25000)
   window.addEventListener('online',load);window.addEventListener('offline',load);window.addEventListener('focus',load)
   return ()=>{++serial.current;clearInterval(poll);clearTimeout(timer.current);window.removeEventListener('online',load);window.removeEventListener('offline',load);window.removeEventListener('focus',load)}
 },[refresh,syncNow])
 useEffect(()=>{close();ask(false);window.scrollTo(0,0)},[path])
 async function run(fn,msg='',reload=true){
   if(lock.current)return
   lock.current=true;wait(true);warn('')
   try{
     await fn()
     if(reload)await refresh()
     if(msg){notify(msg);clearTimeout(timer.current);timer.current=setTimeout(()=>notify(''),2000)}
   }catch(e){warn(e.message||'Fehler beim Speichern.')}
   finally{lock.current=false;wait(false)}
 }
 if(login&&!user)return <Auth back={()=>ask(false)}/>
 const t=share?trips[0]:mode==='reise'?trips.find(x=>x.id===id):null
 const d=/^\d{4}-\d{2}-\d{2}$/.test(selected)&&Number.isFinite(Date.parse(selected))?selected:today(),day=t&&d>=t.start&&d<=t.end?d:t?.start
 const tab=['news','tag','ideen','stopps','chronik','karte',...(t?.editor?['kosten']:[])].includes(section)?section:'tag'
 const current=modal?.t&&trips.find(x=>x.id===modal.t.id)
 const unread=trips.some(trip=>trip.activity?.length)
 return <Book.Provider value={{uid,trips,refresh,open,close,error,busy,run,syncNow,limits}}>
 <header><div className="bar row between"><Brand/>
 <div className="row compact header-actions">
 {user&&!share&&<Button icon={Bell} label={unread?'Benachrichtigungen · ungelesen':'Benachrichtigungen'} styleName={'ghost notification-button'+(unread?' unread':'')} onClick={()=>open({kind:'notifications'})}/>}
 {(user||t)&&<Button icon={Settings} label="Einstellungen" styleName="ghost" onClick={()=>open({kind:'settings',t})}/>}
 {user&&<Button icon={LogOut} label="Abmelden" styleName="ghost" onClick={()=>{if(confirm('Von my Travelbook abmelden?'))run(async()=>{await del('trips:'+uid).catch(()=>{});await auth.signOut({scope:'local'})},'',false)}}/>}
 </div>
 </div></header>
 <main className="shell stack">
 {confirmed&&<p className="notice" role="status">Deine E-Mail-Adresse ist bestätigt. Du bist angemeldet.</p>}
 {!online&&<p className="notice"><WifiOff/> Offline · Neue Schnelleinträge bleiben bis zur Übertragung auf diesem Gerät.</p>}
 {pending.length>0&&<div className="panel stack"><b>{pending.length} ausstehende Entwürfe</b>{pending.map(([key,{item,error}])=><div className="row between" key={key}><small>{item.title} · {dayLabel(item.day)} · {error?'Fehlgeschlagen – '+error:'Wartet'}</small><Button label="Entwurf löschen" icon={Trash2} onClick={()=>confirm('Lokalen Entwurf mit Fotos löschen?')&&run(async()=>{await del(key);queued(await queue(uid))})}/></div>)}<Button icon={RefreshCw} disabled={!online||busy} onClick={()=>run(syncNow)}>Erneut übertragen</Button></div>}
 {problem&&<div className="panel stack"><p role="alert">{problem}</p><Button onClick={refresh}>Erneut laden</Button></div>}
 {!modal&&<Feedback/>}
 {!loaded?<p role="status">Reisen werden geladen …</p>:!online&&!share?<div className="stack"><h1>Offline erfassen</h1>{trips.map(trip=><Button key={trip.id} icon={Camera} onClick={()=>open({kind:'quick',t:trip,day:t===trip?day:trip.start})}>{trip.title}</Button>)}{!trips.length&&<p>Lade deine Reisen einmal online, um Schnelleinträge zu erfassen.</p>}</div>:
 t?<Trip t={t} tab={tab} day={day}/>:share||mode==='reise'?<Empty title="Reise nicht verfügbar"><a href="#/">Zur Übersicht</a></Empty>:mode==='news'?<Feed/>:<Home/>}
 </main>
 {loaded&&online&&(!share||t)&&<BottomNav t={t} tab={tab} day={day} mode={mode}/>}
 <WorkspaceDialog modal={modal} trip={current} uid={uid} login={()=>{close();ask(true)}}/>
 {notice&&<div className="toast" role="status">{notice}</div>}
 </Book.Provider>
}
function App(){
 const [user,setUser]=useState(undefined),[path,setPath]=useState(location.hash.slice(2))
 const [confirmation,setConfirmation]=useState(emailConfirmationCallback ? 'checking' : null)
 useEffect(()=>{
   const {data}=auth.onAuthStateChange((_,session)=>setUser(session?.user||null))
   let mounted=true
   if(emailConfirmationCallback){
     auth.initialize().then(({error})=>{
       if(!mounted)return
       if(location.hash&&!location.hash.startsWith('#/')){
         history.replaceState(history.state,'',location.pathname+location.search)
       }
       setPath(location.hash.slice(2))
       setConfirmation(error?'failed':'confirmed')
     })
   }
   const route=()=>setPath(location.hash.slice(2))
   window.addEventListener('hashchange',route)
   return ()=>{mounted=false;data.subscription.unsubscribe();window.removeEventListener('hashchange',route)}
 },[])
 if(user===undefined||confirmation==='checking')return <main className="shell"><Brand/>{emailConfirmationCallback&&<p role="status">E-Mail-Bestätigung wird geprüft …</p>}</main>
 if(!user&&!link())return <Auth confirmationFailed={confirmation==='failed'}/>
 return <Workspace path={path} user={user} confirmed={confirmation==='confirmed'&&!path} key={(user?.id||'guest')+link()}/>
}
createRoot(document.querySelector('#root')).render(<App/>)
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js')
