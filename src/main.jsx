import React,{useState,useEffect,useRef,useCallback,lazy,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {Plane,Newspaper,Map,CalendarDays,Wallet,Plus,ChevronRight,Settings,Users,LogOut,ArrowLeft,RefreshCw,WifiOff,Camera,Trash2} from 'lucide-react'
import {auth,emailConfirmationCallback,api,today,dayLabel,go,link,tripPath,queue,sync,get,set,del} from './client'
import {Book,Brand,Button,Empty,Feedback,useBook} from './ui'
import {Editor,Access} from './Editor'
import {Entry,Journal,Album,Remember} from './Journal'
import Costs from './Costs'
import Auth from './Auth'
import './tokens.css'
import './app.css'
const MapView=lazy(()=>import('./Map.jsx'))

function Home(){
 const {trips,open}=useBook()
 const group=edit=>trips.filter(t=>t.editor===edit).map(t=>
 <a className="panel row between trip" key={t.id} href={'#/'+tripPath(t)}>
 <div><small>{dayLabel(t.start)} – {dayLabel(t.end)}</small>
 <h2>{t.title}</h2><p>{1+Math.round((Date.parse(t.end)-Date.parse(t.start))/86400000)} Tage · {t.editor?t.people.length+' Reisende':'Folge ich'}</p></div><ChevronRight/></a>)
 const own=group(true),following=group(false)
 return <div className="stack">
 <div className="hero"><h1>Meine Reisen</h1><Button icon={Plus} styleName="primary" onClick={()=>open({kind:'trip'})}>Neue Reise</Button></div>
 {own.length?<><h2>Eigene und gemeinsame Reisen</h2>{own}</>:<Empty icon={Plane} title="Wohin geht deine nächste Reise?"><p>Lege eine Reise an, um Tage zu planen und Mitreisende hinzuzufügen.</p></Empty>}
 {following.length>0&&<><h2>Gefolgte Reisen</h2>{following}</>}
 </div>
}
function Feed(){
 const {trips}=useBook()
 const posts=trips.flatMap(t=>t.items.filter(e=>e.published).map(e=>({t,e}))).sort((a,b)=>Date.parse(b.e.published)-Date.parse(a.e.published))
 return <div className="stack"><h1>Travel News</h1>
 {posts.length?posts.map(({t,e})=><Entry key={e.id} t={t} e={e} feed/>):<Empty icon={Newspaper} title="Noch keine Beiträge"><p>Hier erscheinen veröffentlichte Erlebnisse aus eigenen und gefolgten Reisen.</p></Empty>}</div>
}
function Trip({t,day,tab,login}){
 const {uid,run,open,busy}=useBook()
 const tabs=[['tag','Tage'],['ideen','Ideen'],['stopps','Stopps'],['chronik','Chronik'],['karte','Karte'],...t.editor?[['kosten','Kosten']]:[]]
 if(!tabs.some(([id])=>id===tab))tab='tag'
 const guest=link()
 return <div className="stack">
 <div className="row between">
 <Button icon={ArrowLeft} styleName="ghost" onClick={()=>go('')}>{guest&&!uid?'Anmelden':'Alle Reisen'}</Button>
 {t.editor?<div className="row compact">
 <Button icon={Settings} label="Reise bearbeiten" onClick={()=>open({kind:'trip',item:t,t})}/>
 {uid===t.owner&&<Button icon={Users} onClick={()=>open({kind:'access',t})}>Teilen</Button>}</div>:
 guest?<Button disabled={busy} styleName="primary" onClick={()=>uid?run(async()=>{await api({action:'follow',link:guest});go('reise/'+t.id+'/chronik')},'Reise geöffnet',false):login()}>{uid?'Reise folgen':'Anmelden und folgen'}</Button>:
 <Button onClick={()=>run(async()=>{await api({action:'unfollow',trip:t.id});go('')},'Entfolgt')}>Entfolgen</Button>}
 </div>
 <div className="hero small"><h1>{t.title}</h1><p>{dayLabel(t.start)} – {dayLabel(t.end)}</p>{t.people&&<small>{t.people.map(p=>p.name).join(' · ')}</small>}</div>
 <nav className="tabs" aria-label="Reisebereiche">{tabs.map(([id,n])=><a key={id} href={'#/'+tripPath(t,id,day)} aria-current={tab===id?'page':undefined}>{n}</a>)}</nav>
 {tab==='karte'?<Suspense fallback={<p>Karte wird geladen …</p>}><MapView t={t} day={day}/></Suspense>:tab==='kosten'?<Costs t={t} day={day}/>:<Journal key={tab+day} t={t} tab={tab} day={day}/>}
 </div>
}
function Workspace({user,path,confirmed}){
 const uid=user?.id,share=link()
 const [mode,id,tab='tag',selected]=path.split('/')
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
 const active=mode==='news'?'news':t?(['karte','kosten'].includes(tab)?tab:'tag'):''
 const nav=[['','Reisen',Plane],['news','News',Newspaper]]
 if(t)nav.splice(1,0,['tag','Tage',CalendarDays],['karte','Karte',Map],...t.editor?[['kosten','Kosten',Wallet]]:[])
 const links=nav.map(([route,name,Icon])=><a key={name} href={'#/'+(route===''||route==='news'?route:tripPath(t,route,day))} aria-current={active===route?'page':undefined}><Icon size={20}/>{name}</a>)
 const current=modal?.t&&trips.find(x=>x.id===modal.t.id)
 return <Book.Provider value={{uid,trips,refresh,open,close,error,busy,run,syncNow,limits}}>
 <header><div className="bar row between"><Brand/>
 {!share&&<nav aria-label="Hauptnavigation">{links}</nav>}
 {user&&<Button icon={LogOut} label="Abmelden" styleName="ghost" onClick={()=>{if(confirm('Von my Travelbook abmelden?'))run(async()=>{await del('trips:'+uid).catch(()=>{});await auth.signOut({scope:'local'})},'',false)}}/>}
 </div></header>
 <main className="shell stack">
 {confirmed&&<p className="notice" role="status">Deine E-Mail-Adresse ist bestätigt. Du bist angemeldet.</p>}
 {!online&&<p className="notice"><WifiOff/> Offline · Neue Schnelleinträge bleiben bis zur Übertragung auf diesem Gerät.</p>}
 {pending.length>0&&<div className="panel stack"><b>{pending.length} ausstehende Entwürfe</b>{pending.map(([key,{item,error}])=><div className="row between" key={key}><small>{item.title} · {dayLabel(item.day)} · {error?'Fehlgeschlagen – '+error:'Wartet'}</small><Button label="Entwurf löschen" icon={Trash2} onClick={()=>confirm('Lokalen Entwurf mit Fotos löschen?')&&run(async()=>{await del(key);queued(await queue(uid))})}/></div>)}<Button icon={RefreshCw} disabled={!online||busy} onClick={()=>run(syncNow)}>Erneut übertragen</Button></div>}
 {problem&&<div className="panel stack"><p role="alert">{problem}</p><Button onClick={refresh}>Erneut laden</Button></div>}
 {!modal&&<Feedback/>}
 {!loaded?<p role="status">Reisen werden geladen …</p>:!online&&!share?<div className="stack"><h1>Offline erfassen</h1>{trips.map(trip=><Button key={trip.id} icon={Camera} onClick={()=>open({kind:'quick',t:trip,day:t===trip?day:trip.start})}>{trip.title}</Button>)}{!trips.length&&<p>Lade deine Reisen einmal online, um Schnelleinträge zu erfassen.</p>}</div>:
 t?<Trip t={t} tab={tab} day={day} login={()=>ask(true)}/>:share||mode==='reise'?<Empty title="Reise nicht verfügbar"><a href="#/">Zur Übersicht</a></Empty>:mode==='news'?<Feed/>:<Home/>}
 </main>
 {modal&&(modal.kind==='access'?current?.owner===uid&&<Access t={current}/>:modal.kind==='remember'?<Remember item={modal.item}/>:modal.kind==='album'?current?.editor&&<Album t={current}/>:<Editor key={modal.kind} modal={modal}/>)}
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
