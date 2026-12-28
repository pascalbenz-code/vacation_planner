import React,{useState} from 'react'
import {ArrowRight,Eye,EyeOff,ArrowLeft,Mail,LockKeyhole} from 'lucide-react'
import {auth} from './client'
import {Brand,Button,Field} from './ui'
export default function Auth({back}){
 const [signup,mode]=useState(false),[email,setEmail]=useState(''),[name,setName]=useState(''),[password,setPass]=useState(''),[show,toggle]=useState(false)
 const [error,warn]=useState(''),[busy,wait]=useState(false),[info,message]=useState('')
 async function submit(e){
  e.preventDefault();wait(true);warn('');message('')
  try{
   const {data,error}=signup?await auth.signUp({email:email.trim(),password,options:{data:{name:name.trim()},emailRedirectTo:location.origin+'/'}}):await auth.signInWithPassword({email:email.trim(),password})
   if(error)throw error
   if(!data.session){message('Prüfe dein Postfach und bestätige deine E-Mail-Adresse. Melde dich anschließend hier an.');mode(false)}
   else if(back)back()
  }catch(err){
   warn(({invalid_credentials:'E-Mail-Adresse oder Passwort ist falsch.',email_not_confirmed:'Bitte bestätige zuerst deine E-Mail-Adresse.',over_email_send_rate_limit:'Zu viele E-Mails angefordert. Bitte versuche es später erneut.',user_already_exists:'Dieses Konto existiert bereits.'})[err.code]||'Anmeldung fehlgeschlagen. Prüfe deine Eingaben und die Verbindung.')
  }finally{wait(false)}
 }
 return <div className="auth">
 <section className="landscape"><Brand/><div className="slogan"><h1>Jede Reise erzählt<br/>eine Geschichte<span>.</span></h1><p>Gemeinsam planen, Erlebnisse festhalten und Erinnerungen teilen.</p></div></section>
 <div className="welcome"><form onSubmit={submit} className="stack">
 {back&&<Button icon={ArrowLeft} styleName="ghost" onClick={back}>Zur Reise</Button>}
 <div><h1>{signup?'Konto erstellen':'Willkommen zurück'}</h1><p>{signup?'Starte dein persönliches Reisetagebuch.':'Melde dich bei my Travelbook an.'}</p></div>
 {signup&&<Field required maxLength={60} autoComplete="name" label="Dein Name" value={name} onChange={setName}/>}
 <div className="with-icon"><Mail/><Field label="E-Mail-Adresse" placeholder="name@beispiel.de" required autoComplete="email" type="email" value={email} onChange={setEmail}/></div>
 <div className="with-icon"><LockKeyhole/><Field label="Passwort" placeholder={signup?'Mindestens 8 Zeichen':'Dein Passwort'} minLength={signup?8:1} required autoComplete={signup?'new-password':'current-password'} type={show?'text':'password'} value={password} onChange={setPass}/><Button label={show?'Passwort ausblenden':'Passwort zeigen'} styleName="ghost" icon={show?EyeOff:Eye} onClick={()=>toggle(!show)}/></div>
 {error&&<p role="alert">{error}</p>}{info&&<p role="status">{info}</p>}
 <Button styleName="primary" type="submit" disabled={busy}>{busy?'Einen Moment …':signup?'Registrieren':'Anmelden'} <ArrowRight size={19}/></Button>
 <p className="center">{signup?'Du hast schon ein Konto?':'Noch kein Konto?'} <button type="button" className="inline" onClick={()=>{mode(!signup);warn('');message('')}}>{signup?'Anmelden':'Jetzt registrieren'}</button></p>
 </form></div></div>
}
