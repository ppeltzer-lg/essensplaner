import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import RezeptBild, { gerichtEmoji } from './RezeptBild'
import { SterneWahl } from './Sterne'
import { useAuth } from '../lib/auth'
import { bewerteTag, ladeOffene, loescheBewertung, type Bewertung, type Offen } from '../lib/bewertungen'
import { heuteIso, tageZwischen, wochentag } from '../lib/plan'
import { fehlertext } from '../lib/supabase'

function wann(datum: string) {
  const t = tageZwischen(datum, heuteIso())
  if (t === 0) return 'heute'
  if (t === 1) return 'gestern'
  if (t === 2) return 'vorgestern'
  return `am ${wochentag(datum, true)}`
}

/**
 * Fragt nach dem Essen aktiv nach: „Wie war’s gestern?“
 * Zeigt immer nur ein Gericht, danach das nächste offene.
 */
export default function BewertenKarte({ onBewertet }: { onBewertet?: () => void }) {
  const { haushalt } = useAuth()
  const [offen, setOffen] = useState<Offen[] | null>(null)
  const [fertig, setFertig] = useState<{ o: Offen; b: Bewertung } | null>(null)
  const [fehler, setFehler] = useState('')
  const [laeuft, setLaeuft] = useState(false)

  useEffect(() => { ladeOffene().then(setOffen).catch(() => setOffen([])) }, [])

  if (!haushalt || !offen) return null
  const o = offen[0]

  async function speichern(sterne: number | null) {
    if (!o || laeuft) return
    setLaeuft(true)
    try {
      const b = await bewerteTag(haushalt!.id, o.eintrag, sterne)
      setOffen(offen!.slice(1))
      setFertig({ o, b })
      setFehler('')
      onBewertet?.()
    } catch (e) { setFehler(fehlertext(e)) } finally { setLaeuft(false) }
  }

  async function rueckgaengig() {
    if (!fertig) return
    try {
      await loescheBewertung(fertig.b.id)
      setOffen([fertig.o, ...offen!])
      setFertig(null)
      onBewertet?.()
    } catch (e) { setFehler(fehlertext(e)) }
  }

  if (fertig && (!o || fertig.b.sterne !== null)) {
    const s = fertig.b.sterne
    return (
      <section className="bewerten card danke" aria-live="polite">
        <p>
          {s === null ? <>Alles klar, „{fertig.o.rezept.name}“ zählt nicht.</>
            : <><b>Danke!</b> {'★'.repeat(s)}{'☆'.repeat(5 - s)} für „{fertig.o.rezept.name}“.</>}
          {o ? '' : s !== null && s <= 2 ? ' Das kommt seltener in die Vorschläge.' : s !== null && s >= 4 ? ' Das kommt öfter in die Vorschläge.' : ''}
        </p>
        <div className="row">
          <button type="button" className="btn ghost klein" onClick={rueckgaengig}>Rückgängig</button>
          {o && <button type="button" className="btn klein" onClick={() => setFertig(null)}>Weiter ({offen.length}) ›</button>}
        </div>
      </section>
    )
  }
  if (!o) return null

  return (
    <section className="bewerten card" aria-label="Essen bewerten">
      <div className="bw-kopf">
        <div className="bw-bild"><RezeptBild pfad={o.rezept.foto_url} name={o.rezept.name} emoji={gerichtEmoji(o.rezept.name)} /></div>
        <div style={{ minWidth: 0 }}>
          <p className="kicker">Wie war’s {wann(o.eintrag.datum)}?</p>
          <h3 className="vname"><Link to={`/rezepte/${o.rezept.id}`}>{o.rezept.name}</Link></h3>
          {offen.length > 1 && <p className="muted klein">noch {offen.length - 1} weitere{offen.length > 2 ? '' : 's'} offen</p>}
        </div>
      </div>
      <SterneWahl wert={null} onWahl={speichern} deaktiviert={laeuft} />
      {fehler && <div className="error">{fehler}</div>}
      <button type="button" className="bw-nicht" onClick={() => speichern(null)} disabled={laeuft}>Doch nicht gekocht</button>
    </section>
  )
}
