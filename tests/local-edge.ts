import assert from 'node:assert/strict'
const files = new Map<string, Blob>()
const local = Deno.serve({hostname:'127.0.0.1',port:0}, async req=>{
 const path=new URL(req.url).pathname
 if(path==='/auth/v1/user'&&req.headers.get('authorization')==='Bearer editor'){
   return Response.json({id:Deno.env.get('TEST_USER'),email_confirmed_at:new Date().toISOString()})
 }
 if(path.startsWith('/storage/v1/object/')){
   const key=path.split('/').at(-1)!
   if(req.method==='POST'){
     const blob=await req.blob()
     if(blob.type==='image/png'&&blob.size>0){
       files.set(key,blob)
       return Response.json({Key:key})
     }
   }else if(files.has(key))return new Response(files.get(key))
 }
 return Response.json({message:'Not authorized'},{status:401})
})
Deno.env.set('SUPABASE_URL','http://127.0.0.1:'+local.addr.port)
const fetchOriginal=globalThis.fetch
globalThis.fetch=(input,init)=>{
 const url=new URL(input instanceof Request?input.url:input)
 if(url.hostname==='api.frankfurter.dev'){
   assert.equal(url.pathname,'/v2/rates')
   assert.equal(url.searchParams.get('base'),'EUR')
   const quote=url.searchParams.get('quotes')
   return Promise.resolve(quote==='THB'
     ?Response.json([{base:'EUR',quote,rate:39.7,date:'2027-02-01'}])
     :new Response(null,{status:503}))
 }
 return fetchOriginal(input,init)
}
let handle:(req:Request)=>Promise<Response>
// Capture the registered handler without binding the Edge Runtime's default port.
Object.defineProperty(Deno,'serve',{value:(handler:typeof handle)=>{handle=handler}})
await import('../supabase/functions/travelbook/index.ts')
const trip=crypto.randomUUID(),entry=crypto.randomUUID(),id=crypto.randomUUID()
async function call(action:string,params={},user=true,blob?:Blob,status=200){
 const payload=JSON.stringify({action,trip,entry,id,...params})
 const headers=new Headers()
 if(user)headers.set('Authorization','Bearer editor')
 const form=new FormData()
 if(blob){form.set('request',payload);form.set('file',blob,'Original.png')}
 else headers.set('Content-Type','application/json')
 const res=await handle(new Request('http://127.0.0.1/',{method:'POST',headers,body:blob?form:payload}))
 if(res.status!==status)throw Error(action+': '+res.status+' '+await res.text())
 return res
}
try{
 await call('list',{},false,undefined,401)
 await call('rate',{currency:'THB'},false,undefined,401)
 assert.deepEqual(await (await call('rate',{currency:'THB'})).json(),{rate:'39.7',date:'2027-02-01'})
 await call('rate',{currency:'USD'},true,undefined,503)
 const day='2027-02-01'
 await call('create',{data:{title:'Test',start:day,end:day,fx:{currency:'EUR'}}})
 await call('share')
 const {trips}=await (await call('list')).json()
 const link=trips[0].share
 assert.equal(trips[0].fx.rate,'1')
 await call('upload',{},true,new Blob(['invalid'],{type:'image/png'}),400)
 const bytes=await Deno.readFile('public/icon-192.png')
 const photo=new Blob([bytes],{type:'image/png'})
 await call('upload',{},true,photo)
 await call('upload',{},true,photo)
 assert.equal(files.size,1)
 const data={id:entry,day,title:'Moment',kind:'story',type:'Verpflegung',visibility:'public',files:[{id}],
  cost:{amount:'12.50',currency:'EUR',payer:Deno.env.get('TEST_USER'),shared:true,people:[Deno.env.get('TEST_USER')]}}
 await call('save',{data})
 await call('file',{link},false,undefined,403)
 await call('publish',{data:{...data,version:1}})
 const editor=await (await call('list')).json()
 assert.equal(editor.trips[0].items[0].cost.euro,'12.50')
 const guest=await (await call('list',{link},false)).json()
 assert.equal(guest.trips[0].items[0].cost,undefined)
 const response=await call('file',{link},false)
 assert.equal(response.headers.get('content-type'),'image/png')
 assert.deepEqual(new Uint8Array(await response.arrayBuffer()),bytes)
 const cover=crypto.randomUUID()
 await call('uploadCover',{id:cover},true,photo)
 await call('trip',{data:{title:'Test',start:day,end:day,version:1,fx:{currency:'EUR'},cover}})
 const picture=await call('file',{link,entry:null,id:cover},false)
 assert.deepEqual(new Uint8Array(await picture.arrayBuffer()),bytes)
 await call('revoke')
 await call('file',{link},false,undefined,403)
 console.log('Edge OK: session, rates and fallback, file signature, upload retries, original bytes for attachment and cover, publication and revocation')
}finally{
 await local.shutdown()
}
