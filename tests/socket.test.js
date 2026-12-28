import test from 'node:test'
import assert from 'node:assert/strict'
import {PGLiteSocketServer} from '@electric-sql/pglite-socket'
import postgres from 'postgres'
import {execute} from '../supabase/functions/travelbook/api.js'
import {setup,id} from './db.js'
import {points} from '../src/geo.js'

test('Kartenrahmen bei Stadtroute und Datumsgrenze',()=>{
 assert.deepEqual(points([{lat:1,lng:179},{lat:2,lng:-179},{lat:null,lng:null}]).map(e=>e.x),[179,181])
 assert.deepEqual(points([{lat:10,lng:11},{lat:10.1,lng:11.2}]).map(e=>e.x),[11,11.2])
 assert.deepEqual(points([{lat:0,lng:0}]).map(e=>e.x),[0])
})
test('Postgres.js im Edge-Modus mit dem PostgreSQL-Drahtprotokoll',async()=>{
 const {db,users}=await setup()
 const server=new PGLiteSocketServer({db,port:0,host:'127.0.0.1'})
 await server.start()
 const sql=postgres({host:'127.0.0.1',port:server.port,username:'postgres',database:'postgres',prepare:false,max:1})
 const trip=id()
 const go=(action,args={})=>sql.begin(tx=>execute((s,a)=>tx.unsafe(s,a),users.Pascal,{action,trip,...args}))
 try{
  const data={title:'Berlin',start:'2027-01-02',end:'2027-01-05',fx:{currency:'EUR',rate:'1'}}
  await go('create',{data})
  const [book]=await go('list')
  assert.equal(book.fx.currency,'EUR')
  assert.equal(book.start,data.start)
  const entry=id()
  await go('publish',{entry,data:{id:entry,day:data.start,kind:'story',title:'Berlin',visibility:'public'}})
  const [row]=(await go('list'))[0].items
  assert.equal(row.title,'Berlin')
  assert.equal(row.day,data.start)
  await go('share')
  assert.ok((await go('list'))[0].share)
 }finally{await sql.end();await server.stop();await db.close()}
})
