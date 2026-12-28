import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
import {execute} from '../supabase/functions/travelbook/api.js'
export const id=()=>crypto.randomUUID()
export async function setup(){
  const db=new PGlite()
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
  create table storage.buckets(id text primary key,name text,public boolean);
  create table auth.users(id uuid primary key,email text,email_confirmed_at timestamp default now(),deleted_at timestamp,raw_user_meta_data jsonb);`)
  await db.exec(await readFile('supabase/migrations/20261227181347_travelbook.sql','utf8'))
  const users={}
  for(const name of ['Pascal','Sabrina','Robin','Arianna']){
    users[name]=id()
    await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[users[name],name+'@example.org',JSON.stringify({name})])
  }
  const api=(uid,r)=>db.transaction(tx=>execute(async (s,a)=>(await tx.query(s,a)).rows,uid,r))
  return {api,users,db}
}
