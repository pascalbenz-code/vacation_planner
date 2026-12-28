import {createClient} from '@supabase/supabase-js'
import {get,set,del,entries} from 'idb-keyval'
const host=import.meta.env.VITE_SUPABASE_URL
const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
// The auth client removes callback parameters after exchanging the session.
const callbackParams = new URLSearchParams(location.hash.slice(1))
export const emailConfirmationCallback = callbackParams.get('type') === 'signup'
  || callbackParams.has('error_code') && !location.hash.startsWith('#/')
export const auth=createClient(host,key).auth
export const uuid=()=>crypto.randomUUID()
export const today=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
export const dayLabel=(day,options={day:'numeric',month:'short',year:'numeric'})=>new Date(day+'T12:00Z').toLocaleDateString('de-DE',{...options,timeZone:'UTC'})
export const shift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
export const money=(n,c='EUR')=>Intl.NumberFormat('de-DE',{style:'currency',currency:c}).format(n)
export const byDay=(a,b)=>(a.day||'').localeCompare(b.day||'')||(a.rank||0)-(b.rank||0)
export const link=()=>location.hash.startsWith('#/lesen/')?location.hash.split('/')[2]:null
export function go(path){location.hash='#/'+path}
export const tripPath=(t,tab='tag',day='')=>(link()?'lesen/'+link():'reise/'+t.id)+'/'+tab+'/'+day
export async function api(request,file,asUser){
 const guest=request.link&&['list','file'].includes(request.action)
 const session=guest?null:(await auth.getSession()).data.session
 if(!guest&&(!session||asUser&&session.user.id!==asUser))throw Error('Bitte erneut anmelden.')
 let body=JSON.stringify(request)
 const headers={apikey:key}
 if(session)headers.Authorization='Bearer '+session.access_token
 if(file){
   const form=new FormData()
   form.append('request',body);form.append('file',file);body=form
 }else headers['Content-Type']='application/json'
 let response
 try{response=await fetch(host+'/functions/v1/travelbook',{method:'POST',headers,body,cache:'no-store'})}
 catch{throw Error('Verbindung fehlgeschlagen. Prüfe deinen Internetzugang.')}
 if(!response.ok){
   const err=await response.json().catch(()=>({}))
   throw Object.assign(Error(err.message||'Anfrage fehlgeschlagen.'),{status:response.status})
 }
 return request.action==='file'?response.blob():response.json()
}
export async function saveItem(trip,item,action='save',asUser){
 const files=[]
 for(const f of item.files||[]){
   if(f.blob)await api({action:'upload',trip,entry:item.id,id:f.id},f.blob,asUser)
   files.push({id:f.id,highlight:f.highlight})
 }
 const data={...item,files,comments:undefined}
 return api({action,trip,entry:item.id,data},null,asUser)
}
export const queue=async uid=>(await entries()).filter(([k])=>String(k).startsWith('draft:'+uid+':'))
export const enqueue=(uid,trip,item)=>set('draft:'+uid+':'+item.id,{trip,item})
export async function sync(uid){
 for(const [key,{trip,item}] of await queue(uid)){
   try{await saveItem(trip,item,'save',uid);await del(key)}
   catch(error){await set(key,{trip,item,error:error.message})}
 }
}
export {get,set,del}
