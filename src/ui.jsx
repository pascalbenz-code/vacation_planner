import React,{createContext,useContext,useId,useState,useEffect,useRef} from 'react'
import {X,LoaderCircle,MapPin,ImageOff} from 'lucide-react'
import {api,link} from './client'
export const Book=createContext(null)
export const useBook=()=>useContext(Book)
export function Brand(){return <a className="brand" href="#/"><img width="38" src="/mark.svg" alt=""/><img width="176" src="/wordmark.svg" alt="my Travelbook"/></a>}
export function Button({children,icon:Icon,label,styleName='',...rest}){return <button type="button" className={'btn '+styleName} aria-label={label} title={label} {...rest}>{Icon&&<Icon size={19}/>}{children}</button>}
export function Empty({children,icon:Icon=MapPin,title}){return <div className="empty"><Icon size={30}/><h3>{title}</h3>{children}</div>}
export function Sheet({title,children,dirty=false}){
 const ref=useRef(),{close,busy}=useBook()
 const cancel=()=>{if(!busy&&(!dirty||confirm('Ungespeicherte Eingaben verwerfen?')))close()}
 useEffect(()=>{const dialog=ref.current;dialog.showModal();return ()=>dialog.close()},[])
 return <dialog aria-labelledby="modal-heading" ref={ref} onCancel={e=>{e.preventDefault();cancel()}}>
 <div className="row between"><h2 id="modal-heading">{title}</h2><Button label="Schließen" icon={X} styleName="ghost" onClick={cancel}/></div>
 {children}
 </dialog>
}
export function Feedback(){const {error,busy}=useBook();return <>{error&&<p role="alert">{error}</p>}{busy&&<p role="status"><LoaderCircle className="spin"/> Einen Moment …</p>}</>}
export function Field({label,value,onChange,options,...props}){
 const id=useId()
 const common={value:value??'',onChange:e=>onChange(e.target.value),'aria-labelledby':id,...props}
 return <label><span id={id}>{label}</span>{options?<select {...common}>{options.map(o=>{const [key,label]=Array.isArray(o)?o:[o,o];return <option key={key} value={key}>{label}</option>})}</select>:props.rows?<textarea {...common}/>:<input {...common}/>}</label>
}
export function Check({value,onChange,children}){return <label className="check"><input type="checkbox" checked={!!value} onChange={e=>onChange(e.target.checked)}/>{children}</label>}
export function Media({file,trip,entry,alt,large=false,actions=false}){
 const [src,setSrc]=useState(null)
 const host=useRef(),share=link()
 useEffect(()=>{
  let url,live=true
  setSrc(null)
  const obs=new IntersectionObserver(async ([e])=>{
   if(!e.isIntersecting)return
   obs.disconnect()
   try{
    const blob=file.blob||await api({action:'file',trip,entry,id:file.id,link:share})
    if(live){url=URL.createObjectURL(blob);setSrc(url)}
   }catch{if(live)setSrc(false)}
  },{rootMargin:'200px'})
  obs.observe(host.current)
  return ()=>{live=false;obs.disconnect();if(url)URL.revokeObjectURL(url)}
 },[file.id,file.blob,trip,entry,share])
 const extension={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'}[file.mime]||'bin'
 const name=file.name||file.blob?.name||'Anhang.'+extension
 return <>
 <div ref={host} className={'media '+(large?'large':'')}>{src===null?<LoaderCircle className="spin"/>:!src?<ImageOff aria-label="Datei nicht verfügbar"/>:file.mime.startsWith('video')?<video src={src} playsInline controls aria-label={alt}/>:<img src={src} alt={alt}/>}</div>
 {actions&&src&&<div className="row compact media-actions">
  <a className="btn ghost" href={src} target="_blank" rel="noopener noreferrer" aria-label={name+' öffnen'}>Öffnen</a>
  <a className="btn ghost" href={src} download={name} aria-label={name+' herunterladen'}>Herunterladen</a>
 </div>}
 </>
}
