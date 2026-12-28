import React,{useState} from 'react'
import {Plus,Wallet} from 'lucide-react'
import {settle,total,split} from '../supabase/functions/travelbook/money'
import {money,dayLabel,byDay} from './client'
import {useBook,Button,Empty,Field} from './ui'
export default function Costs({t,day}){
 const {open}=useBook(),[group,setGroup]=useState('Kategorie')
 const items=t.items.filter(e=>e.kind==='expense').sort(byDay)
 const name=id=>t.people.find(p=>p.id===id)?.name||'Ehemaliges Mitglied'
 const stop=e=>e.stop?t.items.find(s=>s.id===e.stop)?.title+' · '+t.items.find(s=>s.id===e.stop)?.day:'Ohne Stopp'
 const groups=Object.groupBy(items,e=>group==='Kategorie'?e.category:group==='Tag'?e.tripWide?'Reiseweit':dayLabel(e.day):stop(e))
 const pay=settle(items)
 return <div className="stack">
 <div className="panel row between"><div><small>Gesamtkosten</small><h1>{money(total(items))}</h1></div>
 <Button icon={Plus} styleName="primary" onClick={()=>open({kind:'expense',t,day})}>Ausgabe</Button></div>
 {!items.length?<Empty icon={Wallet} title="Noch keine Ausgaben"/>:<>
 <Field label="Auswertung nach" options={['Kategorie','Tag','Stopp']} value={group} onChange={setGroup}/>
 {Object.entries(groups).map(([k,rows])=><div key={k}><div className="row between"><span>{k}</span><b>{money(total(rows))}</b></div><progress value={total(rows)} max={total(items)} aria-label={k}/></div>)}
 <h2>Kostenausgleich</h2>
 {pay.length?pay.map(({from,to,amount})=><div className="row between" key={from+to}><span>{name(from)} → {name(to)}</span><b>{money(amount)}</b></div>):<p>Keine offenen Zahlungen mit vollständiger Zuordnung.</p>}
 <small>Einbezogen sind gemeinsame Ausgaben mit Zahler und Beteiligten. Restcent gehen in der angegebenen Reihenfolge an die ersten Beteiligten.</small>
 <h2>Einzelpositionen</h2>
 {items.map(e=><button key={e.id} className="panel stack left" onClick={()=>open({t,kind:'expense',item:e})}>
 <span className="row between"><b>{e.title}</b><strong>{money(e.euro)}</strong></span>
 <small>{dayLabel(e.day)} · {e.category} · {e.tripWide?'Reiseweit · ':''}{stop(e)}</small>
 <span>Original {money(e.amount,e.currency)} · {e.currency==='EUR'?money(e.local,e.fx.currency):money(e.euro)} · 1 EUR = {e.fx.rate} {e.fx.currency}</span>
 <small>{e.payer?'Bezahlt von '+name(e.payer):'Zahler offen'} · {e.shared?'Gemeinsam':'Persönlich'}</small>
 {e.shared&&<small>{split(e).map(x=>name(x.id)+' '+money(x.amount)).join(' · ')||'Beteiligte offen'}</small>}
 </button>)}</>}
 </div>
}
