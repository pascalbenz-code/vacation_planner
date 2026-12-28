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
 if(blob){form.set('request',payload);form.set('file',blob)}
 else headers.set('Content-Type','application/json')
 const res=await handle(new Request('http://127.0.0.1/',{method:'POST',headers,body:blob?form:payload}))
 if(res.status!==status)throw Error(action+': '+res.status+' '+await res.text())
 return res
}
try{
 await call('list',{},false,undefined,401)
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
 const data={id:entry,day,title:'Moment',kind:'story',visibility:'public',files:[{id}]}
 await call('save',{data})
 await call('file',{link},false,undefined,403)
 await call('publish',{data:{...data,version:1}})
 const response=await call('file',{link},false)
 assert.equal(response.headers.get('content-type'),'image/png')
 assert.deepEqual(new Uint8Array(await response.arrayBuffer()),bytes)
 await call('revoke')
 await call('file',{link},false,undefined,403)
 console.log('Edge OK: session, JSON, signature validation, upload retry, private draft, publication, download, revocation')
}finally{
 await local.shutdown()
}
