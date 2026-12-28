import Decimal from 'decimal.js'

export const categories = ['Unterkunft','An- und Abreise','Transport vor Ort','Essen und Getränke','Aktivitäten und Eintritte','Einkäufe','Reisevorbereitung','Sonstiges']
export const planTypes = ['Transfer','Unterkunft','Aktivität','Verpflegung']

export function categoryOptions(trip){
  const used=trip?.items?.map(entry=>entry.kind==='expense'?entry.category:entry.type)||[]
  return [...new Set([...planTypes,...(trip?.planTypes||[]),...used.filter(Boolean)])]
}

export function entryCost(entry){
  if(entry.cost)return entry.cost
  if(entry.kind==='plan'&&Number(entry.estimate)>0){
    return {...convert(entry.estimate,'EUR',{currency:'EUR',rate:'1'}),planned:true,people:[]}
  }
  return null
}

export function stopCurrency(trip, stop) {
  const fx = stop?.data?.fx ?? stop?.fx
  return trip.fx.perStop && fx ? fx : trip.fx
}

export function expenseProfile(trip, stops, expense) {
  const stop = stops.find(s => s.id === expense.stop)
  if (stop || expense.tripWide || !trip.fx.perStop) return stopCurrency(trip, stop)
  const atDate = stops.filter(s => s.day <= expense.day && (s.data?.until ?? s.until) >= expense.day)
  return stopCurrency(trip, atDate.length === 1 ? atDate[0] : null)
}

export function budgetBreakdown(budget, items, plans) {
  const spent = new Decimal(total(items))
  const planned = new Decimal(total(plans))
  const delta = new Decimal(budget).minus(spent).minus(planned)
  return {
    spent: spent.toFixed(2), planned: planned.toFixed(2),
    available: Decimal.max(0, delta).toFixed(2), excess: Decimal.max(0, delta.neg()).toFixed(2)
  }
}
export function digits(currency) {
  return new Intl.NumberFormat('de-DE',{style:'currency',currency}).resolvedOptions().maximumFractionDigits
}
export function convert(input, currency, fx) {
  if(!fx || !(currency==='EUR'||currency===fx.currency)||!new Decimal(fx.rate).isPositive()||new Decimal(fx.rate).isZero()) throw Error('Kurs fehlt')
  const amount=new Decimal(input).toFixed(digits(currency))
  const euro=currency==='EUR'?amount:new Decimal(amount).div(fx.rate).toFixed(2)
  const local=currency==='EUR'?new Decimal(amount).mul(fx.rate).toFixed(digits(fx.currency)):amount
  return {amount,currency,euro,local,fx}
}
export const total = items => items.reduce((sum,e)=>sum.plus(e.euro),new Decimal(0)).toFixed(2)

// Allocate whole cents. The first participants receive the leftover cents.
export function split(e){
  const n=e.people.length
  if(!n)return []
  const cents=new Decimal(e.euro).mul(100)
  return e.people.map((id,i)=>({id,amount:cents.divToInt(n).plus(cents.mod(n).gt(i)?1:0).div(100).toFixed(2)}))
}
export function settle(items){
  const balances=new Map()
  function credit(id,n){balances.set(id,(balances.get(id)||new Decimal(0)).plus(n))}
  for(const e of items.filter(e=>e.shared&&e.payer&&e.people.length)){
    credit(e.payer,e.euro)
    for(const share of split(e))credit(share.id,'-'+share.amount)
  }
  const transfers=[]
  for(const [from] of balances)for(const [to] of balances){
    if(balances.get(from).gte(0)||balances.get(to).lte(0))continue
    const n=Decimal.min(balances.get(from).neg(), balances.get(to))
    credit(from,n);credit(to,n.neg())
    transfers.push({from,to,amount:n.toFixed(2)})
  }
  return transfers
}
