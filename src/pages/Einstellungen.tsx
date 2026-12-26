import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase, fehlertext } from '../lib/supabase'
import { AutoSymbol } from '../components/EinkaufsAuto'
import { useAuth } from '../lib/auth'
import { ladeDesign, speichereDesign, type Design } from '../lib/theme'
import { dollar, ladeMonatskosten, type Monatskosten } from '../lib/kosten'
import { beobachteInstallation, installieren, kannInstallieren, laeuftAlsApp } from '../lib/install'

export default function Einstellungen() {
  const { session, haushalt, mitglieder, ich, neuLaden } = useAuth()
  const [design, setDesign] = useState<Design>(ladeDesign())
  const [name, setName] = useState(ich?.anzeigename ?? '')
  const [nameOk, setNameOk] = useState('')
  const [pw, setPw] = useState('')
  const [pwMeldung, setPwMeldung] = useState<{ ok: boolean; text: string } | null>(null)
  const [kopiert, setKopiert] = useState(false)
  const [, neuZeichnen] = useState(0)
  const [kosten, setKosten] = useState<Monatskosten | null>(null)

  useEffect(() => { ladeMonatskosten().then(setKosten).catch(() => {}) }, [])

  useEffect(() => beobachteInstallation(() => neuZeichnen((n) => n + 1)), [])

  function waehleDesign(d: Design) { setDesign(d); speichereDesign(d) }

  async function nameSpeichern(e: FormEvent) {
    e.preventDefault()
    if (!session || !haushalt) return
    const { error } = await supabase.from('mitglieder').update({ anzeigename: name.trim() })
      .eq('user_id', session.user.id)
    setNameOk(error ? fehlertext(error) : 'Gespeichert ✓')
    if (!error) neuLaden()
  }

  async function passwortAendern(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 8) { setPwMeldung({ ok: false, text: 'Bitte mindestens 8 Zeichen.' }); return }
    const { error } = await supabase.auth.updateUser({ password: pw })
    setPwMeldung(error ? { ok: false, text: fehlertext(error) } : { ok: true, text: 'Neues Passwort gespeichert ✓' })
    if (!error) setPw('')
  }

  async function codeKopieren() {
    if (!haushalt) return
    await navigator.clipboard?.writeText(haushalt.einladungscode)
    setKopiert(true); setTimeout(() => setKopiert(false), 2000)
  }

  return (
    <main className="page">
      <p className="kicker">Einstellungen</p>
      <h1>Mehr</h1>

      <section className="card stack">
        <h2>Aussehen</h2>
        <div className="segmented" role="group" aria-label="Design">
          {(['auto', 'hell', 'dunkel'] as Design[]).map((d) => (
            <button key={d} type="button" aria-pressed={design === d} onClick={() => waehleDesign(d)}>
              {d === 'auto' ? '🌓 Automatisch' : d === 'hell' ? '☀️ Hell' : '🌙 Dunkel'}
            </button>
          ))}
        </div>
      </section>

      <Link to="/mehr/vehikel" className="tile saf">
        <span className="ico" aria-hidden><AutoSymbol /></span>
        <span><b>Dein Einkaufs-Vehikel</b><small>Auto, Bulli, Fahrrad … und die Farbe dazu</small></span>
        <span className="badge">›</span>
      </Link>

      <Link to="/mehr/katalog" className="tile herb">
        <span className="ico" aria-hidden>🏷️</span>
        <span><b>Kategorien & Zutaten</b><small>Kategorien erweitern, Abteilungen und Vorrat festlegen</small></span>
        <span className="badge">›</span>
      </Link>

      <Link to="/werkstatt" className="tile herb">
        <span className="ico" aria-hidden>🖥️</span>
        <span><b>Rezept-Werkstatt</b><small>Am PC: Zutaten, Schritte und Fotos in einem Rutsch pflegen</small></span>
        <span className="badge">›</span>
      </Link>

      <Link to="/mehr/entdecken" className="tile saf">
        <span className="ico" aria-hidden>✨</span>
        <span><b>Entdecken & KI-Kosten</b><small>{kosten
          ? `Diesen Monat: ${dollar(kosten.summe)} · Kategorien fürs Entdecken`
          : 'Kategorien fürs Entdecken, Kosten der KI'}</small></span>
        <span className="badge">›</span>
      </Link>

      <Link to="/mehr/salat" className="tile herb">
        <span className="ico" aria-hidden>🥬</span>
        <span><b>Beilagensalat</b><small>Eure Salat-Mischung für die Einkaufsliste</small></span>
        <span className="badge">›</span>
      </Link>

      {!laeuftAlsApp() && (
        <section className="card stack">
          <h2>Als App installieren</h2>
          {kannInstallieren() ? (
            <>
              <p className="muted">Dann liegt der Küchenwichtel wie eine normale App auf dem Startbildschirm.</p>
              <button className="btn" onClick={installieren}>📲 Jetzt installieren</button>
            </>
          ) : (
            <p className="muted">Im Browser-Menü (⋮) auf <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b> tippen.</p>
          )}
        </section>
      )}

      {haushalt && (
        <section className="card stack">
          <h2>Haushalt „{haushalt.name}“</h2>
          <p className="muted">Mitglieder: {mitglieder.map((m) => m.anzeigename).join(', ')}</p>
          <p>Mit diesem Code tritt jemand eurem Haushalt bei:</p>
          <div className="code">{haushalt.einladungscode}</div>
          <button className="btn ghost" onClick={codeKopieren}>{kopiert ? 'Kopiert ✓' : 'Code kopieren'}</button>
        </section>
      )}

      <form className="card stack" onSubmit={nameSpeichern}>
        <h2>Dein Name</h2>
        <div className="row">
          <input className="input" maxLength={40} value={name} onChange={(e) => { setName(e.target.value); setNameOk('') }} required aria-label="Anzeigename" />
          <button className="btn">Speichern</button>
        </div>
        {nameOk && <p className="muted">{nameOk}</p>}
      </form>

      <form className="card stack" onSubmit={passwortAendern}>
        <h2>Passwort ändern</h2>
        <p className="muted">Angemeldet als {session?.user.email}</p>
        <input type="email" autoComplete="username" value={session?.user.email ?? ''} readOnly hidden />
        <input className="input" type="password" autoComplete="new-password" placeholder="Neues Passwort (mind. 8 Zeichen)"
          value={pw} onChange={(e) => { setPw(e.target.value); setPwMeldung(null) }} aria-label="Neues Passwort" />
        {pwMeldung && <div className={pwMeldung.ok ? 'ok' : 'error'}>{pwMeldung.text}</div>}
        <button className="btn ghost" disabled={!pw}>Passwort speichern</button>
      </form>

      <button className="btn ghost block" onClick={() => supabase.auth.signOut()}>Abmelden</button>
    </main>
  )
}
