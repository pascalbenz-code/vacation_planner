import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MailCheck } from 'lucide-react'
import { auth } from './client'
import { Brand, Button, Field } from './ui'

const errorMessages = {
  invalid_credentials: 'E-Mail-Adresse oder Passwort ist falsch.',
  over_email_send_rate_limit: 'Zu viele E-Mails angefordert. Warte etwas und versuche es erneut.',
  over_request_rate_limit: 'Zu viele Anfragen. Warte etwas und versuche es erneut.',
  user_already_exists: 'Für diese E-Mail-Adresse gibt es bereits ein Konto.',
  email_address_invalid: 'Gib eine gültige E-Mail-Adresse ein.',
}

export default function Auth({ back, confirmationFailed = false }) {
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [linkFailed, setLinkFailed] = useState(confirmationFailed)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const heading = useRef(null)
  const emailRedirectTo = new URL('/', window.location.origin).href

  useEffect(() => {
    if (pendingEmail || confirmationFailed) heading.current?.focus()
  }, [pendingEmail, confirmationFailed])

  function showConfirmation(address, notice = '') {
    setPendingEmail(address)
    setPassword('')
    setShowPassword(false)
    setStatus(notice)
  }

  function showForm(register) {
    setPendingEmail('')
    setSignup(register)
    setError('')
    setStatus('')
    setPassword('')
    setShowPassword(false)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const address = email.trim()
    setBusy(true)
    setError('')
    setLinkFailed(false)
    try {
      const result = signup
        ? await auth.signUp({
            email: address,
            password,
            options: { data: { name: name.trim() }, emailRedirectTo },
          })
        : await auth.signInWithPassword({ email: address, password })

      if (result.error) {
        if (result.error.code === 'email_not_confirmed') {
          showConfirmation(address)
          return
        }
        throw result.error
      }
      if (signup && !result.data.session) {
        showConfirmation(address, 'Öffne den Bestätigungslink in deiner E-Mail.')
      } else if (back) {
        back()
      }
    } catch (err) {
      setError(errorMessages[err.code] || (signup
        ? 'Registrierung fehlgeschlagen. Prüfe deine Eingaben und die Verbindung.'
        : 'Anmeldung fehlgeschlagen. Prüfe deine Eingaben und die Verbindung.'))
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    if (busy) return
    setBusy(true)
    setError('')
    setStatus('')
    try {
      const { error } = await auth.resend({
        type: 'signup',
        email: pendingEmail,
        options: { emailRedirectTo },
      })
      if (error) throw error
      setStatus('Falls deine Adresse noch unbestätigt ist, erhältst du einen neuen Link.')
    } catch (err) {
      setError(errorMessages[err.code] || 'Die E-Mail konnte nicht erneut angefordert werden. Versuche es später noch einmal.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={'auth' + (pendingEmail ? ' auth-pending' : '')}>
      <section className="landscape">
        <Brand />
        <div className="slogan">
          <h1>Jede Reise erzählt<br />eine Geschichte<span>.</span></h1>
          <p>Gemeinsam planen, Erlebnisse festhalten und Erinnerungen teilen.</p>
        </div>
      </section>
      <main className="welcome">
        {pendingEmail ? (
          <section className="stack confirmation" aria-labelledby="confirmation-heading">
            <div className="confirmation-icon"><MailCheck size={26} aria-hidden="true" /></div>
            <div>
              <h1 id="confirmation-heading" tabIndex={-1} ref={heading}>E-Mail bestätigen</h1>
              <p>Prüfe das Postfach für <strong>{pendingEmail}</strong>.</p>
              <p role="status">{status || 'Öffne den Bestätigungslink, um dein Konto zu aktivieren.'}</p>
            </div>
            <p className="confirmation-help">Keine Mail erhalten? Sieh auch im Spam-Ordner nach.</p>
            {error && <p role="alert">{error}</p>}
            <Button styleName="primary" icon={Mail} disabled={busy} onClick={resend}>
              {busy ? 'Wird angefordert …' : 'E-Mail erneut senden'}
            </Button>
            <Button styleName="ghost" icon={ArrowLeft} disabled={busy} onClick={() => showForm(signup)}>
              {signup ? 'E-Mail-Adresse korrigieren' : 'E-Mail-Adresse ändern'}
            </Button>
            {signup && <Button styleName="ghost" disabled={busy} onClick={() => showForm(false)}>Zur Anmeldung</Button>}
            {back && <Button styleName="ghost" disabled={busy} onClick={back}>Zur Reise</Button>}
          </section>
        ) : (
          <form onSubmit={submit} className="stack">
            {back && <Button icon={ArrowLeft} styleName="ghost" onClick={back}>Zur Reise</Button>}
            <div>
              <h1 tabIndex={-1} ref={heading}>{signup ? 'Konto erstellen' : 'Willkommen zurück'}</h1>
              <p>{signup ? 'Du bestätigst deine E-Mail-Adresse im nächsten Schritt.' : 'Melde dich bei my Travelbook an.'}</p>
            </div>
            {linkFailed && (
              <p role="alert">Dieser Bestätigungslink konnte nicht eingelöst werden. Melde dich mit deinem Passwort an. Falls dein Konto noch nicht bestätigt ist, kannst du einen neuen Link anfordern.</p>
            )}
            {signup && <Field required maxLength={60} autoComplete="name" label="Dein Name" value={name} onChange={setName} />}
            <div className="with-icon">
              <Mail />
              <Field label="E-Mail-Adresse" placeholder="name@beispiel.de" required autoComplete="email" type="email" value={email} onChange={setEmail} />
            </div>
            <div className="with-icon">
              <LockKeyhole />
              <Field label="Passwort" placeholder={signup ? 'Mindestens 8 Zeichen' : 'Dein Passwort'} minLength={signup ? 8 : 1} required autoComplete={signup ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} value={password} onChange={setPassword} />
              <Button label={showPassword ? 'Passwort ausblenden' : 'Passwort zeigen'} styleName="ghost" icon={showPassword ? EyeOff : Eye} onClick={() => setShowPassword(!showPassword)} />
            </div>
            {error && <p role="alert">{error}</p>}
            <Button styleName="primary" type="submit" disabled={busy}>
              {busy ? 'Einen Moment …' : signup ? 'Registrieren' : 'Anmelden'} <ArrowRight size={19} />
            </Button>
            <p className="center">
              {signup ? 'Du hast schon ein Konto?' : 'Noch kein Konto?'}{' '}
              <button type="button" className="inline" disabled={busy} onClick={() => showForm(!signup)}>
                {signup ? 'Anmelden' : 'Jetzt registrieren'}
              </button>
            </p>
          </form>
        )}
      </main>
    </div>
  )
}
