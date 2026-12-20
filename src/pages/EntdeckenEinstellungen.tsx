import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import {
  ladeEntdeckenKategorien, loescheEntdeckenKategorie, sortiereEntdeckenKategorien, speichereEntdeckenKategorie,
  type EntdeckenKategorie,
} from '../lib/entdecken'
import { dollar, ladeMonatskosten, type Monatskosten } from '../lib/kosten'
import { fehlertext } from '../lib/supabase'

type Bearbeitung = { id?: string; name: string; beschreibung: string; emoji: string }

const MONAT = new Date().toLocaleDateString('de-DE', { month: 'long' })

export default function EntdeckenEinstellungen() {
  const { haushalt } = useAuth()
  const [liste, setListe] = useState<EntdeckenKategorie[] | null>(null)
  const [kosten, setKosten] = useState<Monatskosten | null>(null)
  const [edit, setEdit] = useState<Bearbeitung | null>(null)
  const [loeschen, setLoeschen] = useState<string | null>(null)
  const [fehler, setFehler] = useState('')

  const laden = () => ladeEntdeckenKategorien().then(setListe).catch((e) => { setListe([]); setFehler(fehlertext(e)) })
  useEffect(() => { void laden(); ladeMonatskosten().then(setKosten).catch(() => {}) }, [])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    if (!edit || !haushalt || !edit.name.trim()) return
    try {
      const pos = edit.id ? liste?.find((k) => k.id === edit.id)?.position ?? 0 : (liste?.length ?? 0)
      await speichereEntdeckenKategorie(haushalt.id, { ...edit, position: pos })
      setEdit(null); setFehler(''); await laden()
    } catch (err) { setFehler(fehlertext(err)) }
  }

  async function weg(id: string) {
    try { await loescheEntdeckenKategorie(id); setLoeschen(null); await laden() } catch (e) { setFehler(fehlertext(e)) }
  }

  async function schiebe(i: number, um: number) {
    if (!liste) return
    const neu = [...liste]
    const [k] = neu.splice(i, 1)
    neu.splice(i + um, 0, k)
    setListe(neu.map((x, p) => ({ ...x, position: p })))
    try { await sortiereEntdeckenKategorien(neu.map((x) => x.id)) } catch (e) { setFehler(fehlertext(e)) }
  }

  const formular = edit && (
    <form className="card stack kategorieform" onSubmit={speichern}>
      <h2>{edit.id ? 'Kategorie ändern' : 'Neue Kategorie'}</h2>
      <div className="row">
        <input className="input emojifeld" value={edit.emoji} maxLength={4} aria-label="Symbol"
          onChange={(e) => setEdit({ ...edit, emoji: e.target.value })} />
        <input className="input" value={edit.name} maxLength={60} placeholder="Name, z. B. Ofengerichte" aria-label="Name" required autoFocus
          onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
      </div>
      <textarea className="input" rows={2} maxLength={300} value={edit.beschreibung} aria-label="Beschreibung"
        placeholder="Wonach genau soll gesucht werden? z. B. „Alles aus einem Blech, wenig Abwasch“"
        onChange={(e) => setEdit({ ...edit, beschreibung: e.target.value })} />
      <p className="klein muted">Die Beschreibung liest Claude bei der Suche mit. Je genauer, desto passender die Funde.</p>
      <div className="row">
        <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setEdit(null)}>Abbrechen</button>
        <button className="btn" style={{ flex: 1 }} disabled={!edit.name.trim()}>Speichern</button>
      </div>
    </form>
  )

  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">Einstellungen</p>
          <h1>Entdecken</h1>
        </div>
        <Link to="/mehr" className="rundknopf flach" aria-label="Zurück">←</Link>
      </div>

      {fehler && <div className="error">{fehler}</div>}

      <section className="card stack kostenkarte">
        <h2>💶 KI-Kosten im {MONAT}</h2>
        {kosten ? (
          <>
            <p className="kostensumme">{dollar(kosten.summe)}</p>
            <div className="kostenzeilen klein">
              <span>✨ Entdecken ({kosten.suchen} {kosten.suchen === 1 ? 'Suche' : 'Suchen'})</span><b>{dollar(kosten.entdecken)}</b>
              <span>📥 Rezepte auslesen und übersetzen</span><b>{dollar(kosten.import)}</b>
              <span className="muted">Vormonat</span><b className="muted">{dollar(kosten.vormonat)}</b>
            </div>
            <p className="klein muted">Ungefähre Listenpreise von Claude in US-Dollar. Abgerechnet wird über euer Claude-Konto.</p>
          </>
        ) : <p className="muted klein">Noch keine Kosten erfasst.</p>}
      </section>

      <section className="stack-s">
        <div className="kopf">
          <h2>Kategorien</h2>
          {!edit && <button type="button" className="btn klein" onClick={() => setEdit({ name: '', beschreibung: '', emoji: '✨' })}>＋ Neu</button>}
        </div>
        <p className="klein muted">Diese Kacheln seht ihr beim Entdecken. Reihenfolge mit den Pfeilen ändern.</p>
      </section>

      {edit && !edit.id && formular}
      {liste === null && <div className="spinner klein" aria-label="Lädt" />}

      <div className="stack-s">
        {liste?.map((k, i) => (edit?.id === k.id ? <div key={k.id}>{formular}</div> : (
          <div key={k.id} className="card kategoriezeile">
            <span className="ico" aria-hidden>{k.emoji || '✨'}</span>
            <span className="text"><b>{k.name}</b>{k.beschreibung && <small className="muted">{k.beschreibung}</small>}</span>
            <span className="knoepfe">
              <button type="button" className="mini" aria-label="Nach oben" disabled={i === 0} onClick={() => schiebe(i, -1)}>▲</button>
              <button type="button" className="mini" aria-label="Nach unten" disabled={i === liste.length - 1} onClick={() => schiebe(i, 1)}>▼</button>
              <button type="button" className="mini" aria-label="Bearbeiten" onClick={() => setEdit({ id: k.id, name: k.name, beschreibung: k.beschreibung, emoji: k.emoji })}>✏️</button>
              <button type="button" className="mini" aria-label="Löschen" onClick={() => setLoeschen(k.id)}>🗑️</button>
            </span>
            {loeschen === k.id && (
              <div className="row loeschzeile">
                <span className="klein">„{k.name}“ löschen?</span>
                <button type="button" className="btn ghost klein" onClick={() => setLoeschen(null)}>Nein</button>
                <button type="button" className="btn klein" onClick={() => weg(k.id)}>Löschen</button>
              </div>
            )}
          </div>
        )))}
      </div>
    </main>
  )
}
