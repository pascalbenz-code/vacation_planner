import React,{useEffect,useRef,useState} from 'react'
import {RefreshCw} from 'lucide-react'
import {api,dayLabel} from './client'
import {Button,Field} from './ui'

const display=new Intl.DisplayNames(['de'],{type:'currency'})
const currencies=Intl.supportedValuesOf('currency').map(code=>({code,name:display.of(code)}))
const normalized=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase()

function CurrencyPicker({value,choose}){
 const [query,search]=useState(null)
 const input=useRef()
 const term=normalized(query?.trim()||'')
 const matches=currencies.filter(({code,name})=>normalized(code+' '+name).includes(term))
 const exact=matches.find(({code})=>normalized(code)===term)
 const visible=exact?[exact,...matches.filter(m=>m!==exact)]:matches
 function select(code){
  choose(code)
  input.current.focus()
  search(null)
 }
 return <div onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))search(null)}}>
  <label>Landeswährung
   <input ref={input} type="search" value={query??value} placeholder="Kürzel oder Name"
    aria-expanded={query!==null} aria-controls={query!==null?'currency-options':undefined}
    autoComplete="off" required
    onFocus={()=>search(value)} onClick={()=>{if(query===null)search(value)}}
    onChange={e=>search(e.target.value)}
    onKeyDown={e=>{
     if(e.key==='Escape'&&query!==null){e.preventDefault();e.stopPropagation();search(null)}
     if(e.key==='Enter'&&query!==null){
      e.preventDefault()
      const option=exact||(visible.length===1?visible[0]:null)
      if(option)select(option.code)
     }
    }}/>
  </label>
  {query!==null&&<div id="currency-options" className="currency-options" role="group" aria-label="Gefundene Währungen">
   {visible.slice(0,20).map(({code,name})=><button type="button" className="line" key={code} onClick={()=>select(code)}>{code} · {name}</button>)}
   {!matches.length&&<p role="status">Keine Währung gefunden.</p>}
  </div>}
 </div>
}

export function Fx({value,onChange}){
 const [status,setStatus]=useState('')
 const generation=useRef(0)
 const change=useRef(onChange)
 change.current=onChange
 const {currency,rate,quoteDate}=value
 async function request(code){
  const revision=++generation.current
  setStatus('Kurs wird abgerufen …')
  try{
   const quote=await api({action:'rate',currency:code})
   if(revision!==generation.current)return
   change.current({rate:quote.rate,quoteDate:quote.date})
   setStatus('')
  }catch(e){if(revision===generation.current)setStatus(e.message)}
 }
 useEffect(()=>{
  if(currency&&currency!=='EUR'&&!rate)request(currency)
  return ()=>{++generation.current}
 },[])
 function select(code){
  if(code===currency)return
  ++generation.current
  setStatus('')
  onChange({currency:code,rate:code==='EUR'?'1':'',quoteDate:null})
  if(code!=='EUR')request(code)
 }
 return <div className="stack">
  <div className="pair">
   <CurrencyPicker value={currency} choose={select}/>
   <Field label={currency?'1 EUR in '+currency:'Kurs für 1 EUR'} required inputMode="decimal" disabled={!currency||currency==='EUR'}
    value={rate} onChange={v=>{++generation.current;setStatus('');onChange({rate:v.replace(',','.'),quoteDate:null})}}/>
  </div>
  {currency&&currency!=='EUR'&&<div className="row compact">
   <Button icon={RefreshCw} onClick={()=>request(currency)}>Aktuellen Kurs abrufen</Button>
   {quoteDate&&<small>Frankfurter · {dayLabel(quoteDate)}</small>}
  </div>}
  {status&&<small role="status">{status}</small>}
 </div>
}
