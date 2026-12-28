import React,{useEffect,useRef,useState} from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {points} from './geo'
import {dayLabel,byDay,tripPath} from './client'
import {Empty,Field} from './ui'
const symbols={stop:'◆',plan:'○',story:'★'}
export default function MapView({t,day}){
 const ref=useRef(),map=useRef(),[filter,setFilter]=useState('')
 const items=t.items.filter(e=>e.day&&e.kind!=='expense'&&(!filter||e.day===filter||e.kind==='stop'&&e.day<=filter&&e.until>=filter)).sort(byDay)
 const dates=[...new Set([day,...t.items.filter(e=>e.day&&e.kind!=='expense').map(e=>e.day)])].sort()
 const visible=points(items)
 const signature=JSON.stringify(visible.map(e=>[e.id,e.lat,e.lng,e.title]))
 useEffect(()=>{
  if(!ref.current||!visible.length)return
  const m=L.map(ref.current,{scrollWheelZoom:false})
  map.current=m
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'origin',attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m)
  const coords=visible.map(e=>[e.lat,e.x])
  const route=visible.flatMap((e,i)=>e.kind==='stop'?[coords[i]]:[])
  if(route.length>1)L.polyline(route,{color:'#13657b',dashArray:'6,8'}).addTo(m)
  visible.forEach((e,i)=>{
    const label=document.createElement('span');label.textContent=e.title
    L.marker(coords[i],{title:e.title,icon:L.divIcon({className:'marker '+e.kind,html:symbols[e.kind],iconSize:[32,32]})}).addTo(m).bindPopup(label)
  })
  m.fitBounds(coords,{maxZoom:15,padding:[36,36]})
  return ()=>m.remove()
 },[signature])
 return <div className="stack">
 <div className="row between"><h2>Reisekarte</h2><a className="btn" href={'#/'+tripPath(t,'stopps',day)}>Stopps</a></div>
 <Field label="Zeitraum" value={filter} onChange={setFilter} options={[['','Gesamte Reise'],...dates.map(d=>[d,dayLabel(d)])]}/>
 {visible.length?<div ref={ref} className="map" aria-label="Karte der Reise"/>:<Empty title="Noch keine Kartenpunkte"><p>Zu den sichtbaren Einträgen fehlen Koordinaten.</p></Empty>}
 <small>◆ Stopp　○ Geplant　★ Erlebnis</small>
 {items.map(e=><button key={e.id} className="line" disabled={e.lat==null} onClick={()=>map.current?.setView([e.lat,visible.find(p=>p.id===e.id).x],15)}>{symbols[e.kind]} {e.title} · {dayLabel(e.day)} {e.lat==null&&'· Ohne Koordinaten'}</button>)}
 </div>
}
