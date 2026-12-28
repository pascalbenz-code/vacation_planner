import postgres from 'npm:postgres@3.4.7'
import {createClient} from 'npm:@supabase/supabase-js@2.121.0'
import {execute, Failure} from './api.js'

const env=(key:string)=>Deno.env.get(key)!
const sql=postgres(env('SUPABASE_DB_URL'),{prepare:false,max:2,idle_timeout:15,connect_timeout:10})
const admin=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false}})
const bucket=admin.storage.from('travelbook')
const headers={
  'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'
}
const formats=['image/jpeg','image/webp','image/png','video/mp4','video/webm']
const limits={
  types:(env('MEDIA_TYPES')||formats.join(',')).split(',').filter(s=>formats.includes(s)),
  image:Number(env('IMAGE_MB')||10)*1048576,
  video:Number(env('VIDEO_MB')||32)*1048576
}
async function validate(file: File){
  const max=file.type.startsWith('video/')?limits.video:limits.image
  if(!limits.types.includes(file.type)||!(file.size<=max))throw new Failure('Dateityp oder Größe nicht zulässig.')
  const b=new Uint8Array(await file.slice(0,16).arrayBuffer())
  const match=(...v:number[])=>v.every((x,i)=>b[i]===x)
  const tag=(i:number)=>String.fromCharCode(...b.slice(i,i+4))
  const valid: Record<string,boolean>={
    'image/jpeg':match(255,216,255),'image/png':match(137,80,78,71,13,10,26,10),
    'image/webp':tag(0)==='RIFF'&&tag(8)==='WEBP',
    'video/webm':match(26,69,223,163),'video/mp4':tag(4)==='ftyp'
  }
  if(!valid[file.type])throw new Failure('Datei passt nicht zum Format.')
}
const rates=new Map<string,{rate:string,date:string,fetched:number}>()
async function latestRate(currency:string){
  if(!Intl.supportedValuesOf('currency').includes(currency)||currency==='EUR')throw new Failure('Währung ungültig.')
  const cached=rates.get(currency)
  if(cached&&Date.now()-cached.fetched<600000)return {rate:cached.rate,date:cached.date}
  try{
    const url=new URL('https://api.frankfurter.dev/v2/rates')
    url.search=new URLSearchParams({base:'EUR',quotes:currency}).toString()
    const response=await fetch(url,{signal:AbortSignal.timeout(6000)})
    if(!response.ok)throw Error('Rate provider unavailable')
    const [quote]=await response.json()
    if(quote.base!=='EUR'||quote.quote!==currency||!Number.isFinite(quote.rate)||quote.rate<=0||
      !/^\d{4}-\d{2}-\d{2}$/.test(quote.date))throw Error('Invalid quote')
    const rate=quote.rate.toFixed(8).replace(/\.?0+$/,'')
    if(Number(rate)<=0||Number(rate)>=1e10)throw Error('Rate outside supported range')
    const date=quote.date
    rates.set(currency,{rate,date,fetched:Date.now()})
    return {rate,date}
  }catch{
    throw new Failure('Aktueller Kurs nicht verfügbar. Bitte gib den Kurs manuell ein.',503)
  }
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers})
  try{
    if(req.method!=='POST')throw new Failure('POST erforderlich.',405)
    let uid=null
    const token=req.headers.get('authorization')?.replace(/^Bearer /i,'')
    if(token){
      const {data,error}=await admin.auth.getUser(token)
      if(error||!data.user?.email_confirmed_at)throw new Failure('Bitte erneut anmelden.',401)
      uid=data.user.id
    }
    const form=req.headers.get('content-type')?.startsWith('multipart/form-data')?await req.formData():null
    const input=form?JSON.parse(String(form.get('request'))):await req.json()
    const file=form?.get('file')
    if(!uid&&(!input.link||!['list','file'].includes(input.action)))throw new Failure('Anmeldung erforderlich.',401)
    if(input.action==='rate')return Response.json(await latestRate(input.currency),{headers})
    const upload=['upload','uploadCover'].includes(input.action)
    if(upload){
      if(!(file instanceof File))throw new Failure('Datei fehlt.')
      await validate(file)
      input.mime=file.type
      input.name=[...file.name.replace(/[\u0000-\u001f\u007f/\\]/g,'_')].join('').slice(0,255)
    }
    const result=await sql.begin(async db=>{
      const query=(statement:string,args:never[]=[])=>db.unsafe(statement,args)
      const value=await execute(query,uid,input)
      if(upload&&!value.existing){
        // Send the validated body directly without creating a second multipart envelope.
        const {error}=await bucket.upload(input.id,(file as File).stream(),{contentType:input.mime,upsert:false,cacheControl:'0'})
        if(error && !('statusCode' in error&&String(error.statusCode)==='409'))throw new Failure('Upload fehlgeschlagen.',503)
      }
      return value
    })
    if(input.action==='file'){
      const {data,error}=await bucket.download(result.id)
      if(error)throw new Failure('Datei nicht verfügbar.',404)
      return new Response(data,{headers:{...headers,'Content-Type':result.mime,'Content-Disposition':'attachment'}})
    }
    return Response.json(input.action==='list'?{trips:result,limits}:result,{headers})
  }catch(e){
    if(e instanceof Failure)return Response.json({message:e.message},{status:e.status,headers})
    console.error('Travelbook API',e instanceof Error?e.name:'failure')
    return Response.json({message:'Anfrage fehlgeschlagen. Bitte erneut versuchen.'},{status:500,headers})
  }
})
