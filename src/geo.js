// Cut the longitude circle at the largest empty interval.
export function points(items){
 const list=items.filter(e=>e.lat!=null&&e.lng!=null&&e.kind!=='expense')
 if(!list.length)return []
 const xs=list.map(e=>e.lng).sort((a,b)=>a-b)
 let start=xs[0],max=xs[0]+360-xs.at(-1)
 for(let i=1;i<xs.length;i++)if(xs[i]-xs[i-1]>max){max=xs[i]-xs[i-1];start=xs[i]}
 return list.map(e=>({...e,x:e.lng<start?e.lng+360:e.lng}))
}
