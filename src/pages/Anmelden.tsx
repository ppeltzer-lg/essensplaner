import { useState, type FormEvent } from 'react'
import { supabase, fehlertext } from '../lib/supabase'
import Wichtel from '../components/Wichtel'

export default function Anmelden() {
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [fehler, setFehler] = useState('')
  const [laeuft, setLaeuft] = useState(false)

  async function absenden(e: FormEvent) {
    e.preventDefault()
    setFehler(''); setLaeuft(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: passwort })
    setLaeuft(false)
    if (error) setFehler(fehlertext(error))
  }

  return (
    <div className="auth">
      <form className="card stack" onSubmit={absenden}>
        <Wichtel groesse={140} className="wichtel-auth" />
        <div className="center stack" style={{ gap: 6 }}>
          <h1>Küchenwichtel</h1>
          <p className="muted">Euer heimlicher Helfer für die Frage: Was essen wir als Nächstes?</p>
        </div>
        <div className="field">
          <label htmlFor="email">E-Mail</label>
          <input id="email" className="input" type="email" autoComplete="username" inputMode="email"
            value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="pw">Passwort</label>
          <input id="pw" className="input" type="password" autoComplete="current-password"
            value={passwort} onChange={(e) => setPasswort(e.target.value)} required />
        </div>
        {fehler && <div className="error" role="alert">{fehler}</div>}
        <button className="btn block" disabled={laeuft}>{laeuft ? 'Einen Moment …' : 'Anmelden'}</button>
        <p className="muted center" style={{ fontSize: 14 }}>Du bleibst auf diesem Gerät angemeldet.</p>
      </form>
    </div>
  )
}
