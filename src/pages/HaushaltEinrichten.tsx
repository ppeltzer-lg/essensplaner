import { useState, type FormEvent } from 'react'
import { supabase, fehlertext } from '../lib/supabase'
import { useAuth } from '../lib/auth'

export default function HaushaltEinrichten() {
  const { neuLaden } = useAuth()
  const [modus, setModus] = useState<'neu' | 'beitreten'>('neu')
  const [anzeigename, setAnzeigename] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [fehler, setFehler] = useState('')
  const [laeuft, setLaeuft] = useState(false)

  async function absenden(e: FormEvent) {
    e.preventDefault()
    setFehler(''); setLaeuft(true)
    const { error } = modus === 'neu'
      ? await supabase.rpc('haushalt_anlegen', { p_name: name, p_anzeigename: anzeigename })
      : await supabase.rpc('haushalt_beitreten', { p_code: code, p_anzeigename: anzeigename })
    if (error) { setFehler(fehlertext(error)); setLaeuft(false); return }
    await neuLaden()
  }

  return (
    <div className="auth">
      <form className="card stack" onSubmit={absenden}>
        <div className="center stack" style={{ gap: 6 }}>
          <span style={{ fontSize: 44 }}>🏡</span>
          <h1>Willkommen!</h1>
          <p className="muted">Eure Rezepte und Pläne gehören zu einem gemeinsamen Haushalt.</p>
        </div>
        <div className="segmented" role="group" aria-label="Haushalt">
          <button type="button" aria-pressed={modus === 'neu'} onClick={() => setModus('neu')}>Neu anlegen</button>
          <button type="button" aria-pressed={modus === 'beitreten'} onClick={() => setModus('beitreten')}>Mit Code beitreten</button>
        </div>
        <div className="field">
          <label htmlFor="an">Wie sollen wir dich nennen?</label>
          <input id="an" className="input" maxLength={40} value={anzeigename}
            onChange={(e) => setAnzeigename(e.target.value)} placeholder="z. B. Patrick" required />
        </div>
        {modus === 'neu' && (
          <p className="hinweis-klein">
            Hat jemand von euch den Haushalt schon angelegt? Dann bitte <b>„Mit Code beitreten“</b> wählen –
            sonst habt ihr zwei getrennte Haushalte und seht nicht dieselben Daten.
          </p>
        )}
        {modus === 'neu' ? (
          <div className="field">
            <label htmlFor="hn">Name eures Haushalts</label>
            <input id="hn" className="input" maxLength={80} value={name}
              onChange={(e) => setName(e.target.value)} placeholder="z. B. Familie Muster" required />
          </div>
        ) : (
          <div className="field">
            <label htmlFor="code">Einladungscode</label>
            <input id="code" className="input" value={code} autoCapitalize="characters"
              onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Steht in den Einstellungen" required
              style={{ letterSpacing: '.15em', fontWeight: 700 }} />
          </div>
        )}
        {fehler && <div className="error" role="alert">{fehler}</div>}
        <button className="btn block" disabled={laeuft}>
          {laeuft ? 'Einen Moment …' : modus === 'neu' ? 'Haushalt anlegen' : 'Beitreten'}
        </button>
      </form>
    </div>
  )
}
