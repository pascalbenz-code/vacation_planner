// Run the actual Edge entrypoint with local Auth, Storage and PostgreSQL only.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {PGLiteSocketServer} from '@electric-sql/pglite-socket'
import {setup} from './db.js'

const {db,users}=await setup()
const server=new PGLiteSocketServer({db,maxConnections:4,idleTimeout:120000,port:0,host:'127.0.0.1'})
try{
 await server.start()
 const deno=spawn(process.env.DENO || 'deno',[
  'run','--no-lock','--node-modules-dir=auto','--config=supabase/functions/travelbook/deno.json',
  '--allow-net=127.0.0.1','--allow-env','--allow-read=public,supabase','tests/local-edge.ts'
 ],{stdio:'inherit',env:{
  PATH:process.env.PATH,HOME:process.env.HOME,...process.env.DENO_DIR?{DENO_DIR:process.env.DENO_DIR}:{},
  TEST_USER:users.Pascal,SUPABASE_DB_URL:'postgres://postgres:local@127.0.0.1:'+server.port+'/postgres',
  SUPABASE_SERVICE_ROLE_KEY:'isolated-test-only'
 }})
 const [status]=await once(deno,'exit')
 if(status!==0)throw Error('Local Deno test failed')
}finally{
 await server.stop()
 await db.close()
}
