import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Landstrasse } from '../components/EinkaufsAuto'
import { useAuth } from '../lib/auth'
import { fehlertext } from '../lib/supabase'
import { farbeVon, leseVehikel, speichereVehikel, type Farben } from '../lib/vehikel'
import { LACKE, VEHIKEL, vehikelSymbol, type VehikelId } from '../lib/vehikelSvg'

type Stand = { id: VehikelId; farben: Farben }

/** Womit fährst du einkaufen? Vehikel und Lackfarbe, pro Person. */
export default function Vehikel() {
  const { session } = useAuth()
  const [stand, setStand] = useState<Stand>(() => leseVehikel(session?.user.user_metadata))
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null)
  const wartet = useRef<{ uhr: number; stand: Stand } | null>(null)

  async function speichern() {
    const w = wartet.current
    if (!w) return
    clearTimeout(w.uhr)
    wartet.current = null
    try {
      await speichereVehikel(w.stand.id, w.stand.farben)
      if (!wartet.current) setMeldung({ ok: true, text: 'Gespeichert ✓' })
    } catch (e) { setMeldung({ ok: false, text: fehlertext(e) }) }
  }

  // Sofort anzeigen, kurz gesammelt speichern (der Farbwähler meldet jede Bewegung)
  function setze(neu: Stand) {
    setStand(neu)
    setMeldung(null)
    if (wartet.current) clearTimeout(wartet.current.uhr)
    wartet.current = { stand: neu, uhr: window.setTimeout(() => void speichern(), 500) }
  }
  useEffect(() => () => { void speichern() }, []) // beim Verlassen nichts verlieren

  const { id, farben } = stand
  const farbe = farbeVon(farben, id)
  const lackiere = (f: string) => setze({ id, farben: { ...farben, [id]: f } })
  const eigene = !LACKE.some(([, f]) => f === farbe)

  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">Einstellungen</p>
          <h1>Dein Einkaufs-Vehikel</h1>
        </div>
        <Link to="/mehr" className="rundknopf flach" aria-label="Zurück">←</Link>
      </div>

      <p className="muted">Gilt nur für dich, auf allen deinen Geräten.</p>

      <Landstrasse erledigt={5} gesamt={12} wahl={{ id, farbe }} />

      <section className="card stack">
        <h2>Vehikel</h2>
        <div className="vehikelwahl" role="group" aria-label="Vehikel">
          {VEHIKEL.map((v) => (
            <button key={v.id} type="button" aria-pressed={v.id === id} onClick={() => setze({ id: v.id, farben })}>
              <span className="autosymbol" aria-hidden dangerouslySetInnerHTML={{ __html: vehikelSymbol(v.id, farbeVon(farben, v.id)) }} />
              {v.name}
            </button>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h2>Farbe</h2>
        <div className="lackwahl" role="group" aria-label="Farbe">
          {LACKE.map(([name, f]) => (
            <button key={f} type="button" className={f === farbe ? 'an' : ''} aria-pressed={f === farbe} aria-label={name} title={name} onClick={() => lackiere(f)}>
              <i style={{ background: f }} />
            </button>
          ))}
          <label className={eigene ? 'an' : ''} title="Eigene Farbe">
            <i /><input type="color" value={farbe} aria-label="Eigene Farbe" onChange={(e) => lackiere(e.target.value)} />
          </label>
        </div>
        <p className="muted">Der bunte Kreis öffnet die freie Farbwahl. Jedes Vehikel merkt sich seine Farbe.</p>
      </section>

      {meldung && <div className={meldung.ok ? 'ok' : 'error'} role="status">{meldung.text}</div>}
    </main>
  )
}
