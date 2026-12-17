import { useEffect, useMemo, useState } from 'react'
import { SterneAnzeige, SterneWahl } from './Sterne'
import { useAuth } from '../lib/auth'
import { berechneWertungen, bewerteRezept, ladeBewertungen, loescheBewertung, wertungVon, type Bewertung } from '../lib/bewertungen'
import { alsDatum } from '../lib/plan'
import { fehlertext } from '../lib/supabase'

/** Sterne im Rezept: Schnitt, selbst bewerten und die bisherigen Wertungen */
export default function RezeptBewertung({ rezeptId }: { rezeptId: string }) {
  const { haushalt } = useAuth()
  const [liste, setListe] = useState<Bewertung[] | null>(null)
  const [offen, setOffen] = useState(false)
  const [verlauf, setVerlauf] = useState(false)
  const [fehler, setFehler] = useState('')

  useEffect(() => { ladeBewertungen(rezeptId).then(setListe).catch(() => setListe([])) }, [rezeptId])

  const echte = useMemo(() => liste?.filter((b) => b.sterne !== null) ?? [], [liste])
  const w = useMemo(() => wertungVon(berechneWertungen(echte), rezeptId), [echte, rezeptId])

  if (!liste || !haushalt) return null

  async function neu(sterne: number) {
    try {
      const b = await bewerteRezept(haushalt!.id, rezeptId, sterne)
      setListe([b, ...liste!]); setOffen(false); setFehler('')
    } catch (e) { setFehler(fehlertext(e)) }
  }

  async function weg(id: string) {
    try { await loescheBewertung(id); setListe(liste!.filter((b) => b.id !== id)) }
    catch (e) { setFehler(fehlertext(e)) }
  }

  return (
    <section className="rezeptsterne card">
      <div className="kopf">
        <SterneAnzeige w={w} groesse={20} />
        {!offen && <button type="button" className="btn ghost klein" onClick={() => setOffen(true)}>★ Bewerten</button>}
      </div>
      {offen && (
        <div className="stack-s">
          <p className="muted klein">Wie hat es euch geschmeckt?</p>
          <SterneWahl wert={null} onWahl={neu} />
          <button type="button" className="bw-nicht" onClick={() => setOffen(false)}>Abbrechen</button>
        </div>
      )}
      {fehler && <div className="error">{fehler}</div>}
      {echte.length > 0 && (
        <>
          <button type="button" className="bw-nicht" aria-expanded={verlauf} onClick={() => setVerlauf(!verlauf)}>
            {verlauf ? 'Verlauf ausblenden' : `Alle ${echte.length} ${echte.length === 1 ? 'Bewertung' : 'Bewertungen'} ansehen`}
          </button>
          {verlauf && (
            <ul className="bw-verlauf">
              {echte.map((b) => (
                <li key={b.id}>
                  <span>{alsDatum(b.datum).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' })}</span>
                  <span className="bw-st" aria-label={`${b.sterne} Sterne`}>{'★'.repeat(b.sterne!)}<i>{'★'.repeat(5 - b.sterne!)}</i></span>
                  <button type="button" onClick={() => weg(b.id)} aria-label="Bewertung löschen">✕</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
