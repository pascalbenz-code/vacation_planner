import React,{useState} from 'react'
import {Plus,Wallet} from 'lucide-react'
import {budgetBreakdown,settle,total,split} from '../supabase/functions/travelbook/money'
import {api,money,dayLabel,byDay} from './client'
import {useBook,Button,Empty,Field,Sheet,Feedback} from './ui'

export function BudgetEditor({t}){
 const {run,close,busy}=useBook()
 const [value,setValue]=useState(t.budget||'')
 return <Sheet title="Reisebudget" dirty={value!==(t.budget||'')}><form className="stack" onSubmit={event=>{
  event.preventDefault()
  run(async()=>{await api({action:'budget',trip:t.id,version:t.version,budget:value});close()},'Budget gespeichert')
 }}>
 <Field label="Budget in EUR (optional)" inputMode="decimal" value={value}
  onChange={v=>setValue(v.replace(',','.'))} pattern="[0-9]{1,10}([.][0-9]{1,2})?"/>
 <Feedback/>
 <div className="row actions">
 {t.budget!==null&&t.budget!==undefined&&<Button disabled={busy} onClick={()=>{
  run(async()=>{await api({action:'budget',trip:t.id,version:t.version,budget:null});close()},'Budget entfernt')
 }}>Budget entfernen</Button>}
 <Button type="submit" styleName="primary" disabled={busy}>Budget speichern</Button>
 </div>
 </form></Sheet>
}

const chartColors=[
 'var(--secondary)','var(--highlight)','var(--success)','var(--warning)',
 'var(--error)','var(--chart-purple)','var(--chart-blue)','var(--chart-orange)'
]

function BudgetChart({t,items}){
 const groups=Object.entries(Object.groupBy(items,e=>e.category))
 const {spent,planned,available,excess}=budgetBreakdown(t.budget,items,t.items.filter(e=>e.kind==='plan'))
 const parts=groups.map(([label,rows],i)=>({label,value:total(rows),color:chartColors[i%chartColors.length]}))
 parts.push(
  {label:'Verplant',value:planned,color:'var(--chart-planned)'},
  {label:'Freies Budget',value:available,color:'var(--control)'}
 )
 const chartTotal=parts.reduce((sum,p)=>sum+Number(p.value),0)
 let cursor=0
 const segments=parts.filter(p=>Number(p.value)>0).map(p=>{
  const start=cursor
  cursor+=Number(p.value)/chartTotal*100
  return p.color+' '+start+'% '+cursor+'%'
 })
 return <div className="budget-chart">
 <div aria-hidden="true" className="budget-ring" style={{background:segments.length?'conic-gradient('+segments.join(',')+')':undefined}}>
  <span>{money(t.budget)}</span>
 </div>
 <div className="stack budget-legend">
 <span className="row between"><b>Budget</b><strong>{money(t.budget)}</strong></span>
 <span className="row between"><b>Istkosten</b><strong>{money(spent)}</strong></span>
 <ul aria-label="Budget nach Kategorie">
 {parts.map(({label,value,color})=><li className="row between" key={label}>
  <span><i style={{background:color}}/>{label}</span><b>{money(value)}</b>
 </li>)}
 </ul>
 {Number(excess)>0&&<strong className="budget-excess">{Number(spent)>Number(t.budget)?'Über dem Budget':'Über Budget verplant'} · {money(excess)}</strong>}
 </div>
 </div>
}

export default function Costs({t,day}){
 const {open}=useBook()
 const items=t.items.filter(e=>e.kind==='expense').sort(byDay)
 const name=id=>t.people.find(p=>p.id===id)?.name||'Ehemaliges Mitglied'
 const byDate=Object.groupBy(items,e=>e.tripWide?'Reiseweit':e.day)
 const pay=settle(items),hasBudget=t.budget!=null
 return <div className="stack">
 <div className="row between"><h1>Kostenmonitor</h1>
 <Button icon={Plus} styleName="primary" onClick={()=>open({kind:'expense',t,day})}>Ausgabe</Button></div>
 <section className="panel stack">
 <div className="row between"><h2>Budget</h2><Button onClick={()=>open({kind:'budget',t})}>{hasBudget?'Budget bearbeiten':'Budget festlegen'}</Button></div>
 {hasBudget?<BudgetChart t={t} items={items}/>:<div className="row between"><span>Gesamtkosten</span><strong>{money(total(items))}</strong></div>}
 </section>
 {!items.length?<Empty icon={Wallet} title="Noch keine Ausgaben"/>:<>
 {pay.length>0&&<section className="stack"><h2>Kostenausgleich</h2>
 {pay.map(({from,to,amount})=><div className="row between" key={from+to}><span>{name(from)} → {name(to)}</span><b>{money(amount)}</b></div>)}
 </section>}
 <h2>Einzelpositionen</h2>
 {Object.entries(byDate).map(([key,rows])=><details open className="cost-group panel" key={key}>
 <summary><span>{key==='Reiseweit'?key:dayLabel(key)}</span><strong>{money(total(rows))}</strong></summary>
 {Object.entries(Object.groupBy(rows,e=>e.category)).map(([category,expenses])=><details open className="cost-category" key={category}>
 <summary><span>{category}</span><strong>{money(total(expenses))}</strong></summary>
 {expenses.map(e=><button key={e.id} className="cost-item stack left" onClick={()=>open({t,kind:'expense',item:e})}>
  <span className="row between"><b>{e.title}</b><strong>{money(e.euro)}</strong></span>
  {e.fx.currency!=='EUR'&&<small>{money(e.local,e.fx.currency)} = {money(e.euro)}</small>}
  <small>{e.payer?'Bezahlt von '+name(e.payer):'Zahler offen'} · {e.shared?'Gemeinsam':'Persönlich'}</small>
  {e.shared&&<small>{split(e).map(x=>name(x.id)+' '+money(x.amount)).join(' · ')||'Beteiligte offen'}</small>}
 </button>)}
 </details>)}
 </details>)}</>}
 </div>
}
