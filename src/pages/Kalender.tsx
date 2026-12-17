import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { gerichtEmoji } from '../components/RezeptBild'
import { useFrisch } from '../lib/frisch'
import { useAuth } from '../lib/auth'
import { SCHICHTEN, alsDatum, heuteIso, isoDatum, ladePlan, plusTage, setzeTag, type PlanEintrag, type Schicht } from '../lib/plan'
import { ladeRezepte, type RezeptKurz } from '../lib/rezepte'
import { fehlertext } from '../lib/supabase'

type Pinsel = Schicht | 'leeren'
const KLASSE: Record<Schicht, string> = { frei: 'fe', frueh: 'fr', spaet: 'sp' }
const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Alle Tage, die im Monatsraster zu sehen sind (Montag bis Sonntag) */
function raster(jahr: number, monat: number): string[] {
  const erster = new Date(jahr, monat, 1, 12)
  const start = plusTage(isoDatum(erster), -((erster.getDay() + 6) % 7))
  const letzter = new Date(jahr, monat + 1, 0, 12)
  const ende = plusTage(isoDatum(letzter), 6 - ((letzter.getDay() + 6) % 7))
  const tage: string[] = []
  for (let d = start; d <= ende; d = plusTage(d, 1)) tage.push(d)
  return tage
}

export default function Kalender() {
  const { haushalt } = useAuth()
  const jetzt = new Date()
  const [monat, setMonat] = useState({ j: jetzt.getFullYear(), m: jetzt.getMonth() })
  const [pinsel, setPinsel] = useState<Pinsel>('frueh')
  const [plan, setPlan] = useState<Map<string, PlanEintrag>>(new Map())
  const [rezepte, setRezepte] = useState<Map<string, RezeptKurz>>(new Map())
  const [laedt, setLaedt] = useState(true)
  const [fehler, setFehler] = useState('')

  const tage = useMemo(() => raster(monat.j, monat.m), [monat])
  const heute = heuteIso()
  const frisch = useFrisch()

  useEffect(() => {
    ladeRezepte().then((r) => setRezepte(new Map(r.map((x) => [x.id, x])))).catch(() => {})
  }, [frisch])

  useEffect(() => {
    let aktiv = true
    setLaedt(true)
    ladePlan(tage[0], tage[tage.length - 1])
      .then((p) => { if (aktiv) setPlan((alt) => { const m = new Map(alt); p.forEach((e) => m.set(e.datum, e)); return m }) })
      .catch((e) => setFehler(fehlertext(e)))
      .finally(() => aktiv && setLaedt(false))
    return () => { aktiv = false }
  }, [tage, frisch])

  async function tippe(d: string) {
    if (!haushalt) return
    const alt = plan.get(d)
    const neu: Schicht | null = pinsel === 'leeren' || alt?.schicht === pinsel ? null : pinsel
    if ((alt?.schicht ?? null) === neu) return
    // Neue Schicht = Vorauswahl gilt wieder (Aufwand/Umfang zurück auf automatisch)
    const felder = { schicht: neu, aufwand: null, umfang: null }
    setPlan((p) => new Map(p).set(d, { ...(alt ?? { id: '', haushalt_id: haushalt.id, datum: d, rezept_id: null, personen: 2,
      beilagensalat: false, cheat_day: false, doppelt: false, reste_von: null }), ...felder } as PlanEintrag))
    try {
      const e = await setzeTag(haushalt.id, d, felder)
      setPlan((p) => new Map(p).set(d, e))
      setFehler('')
    } catch (e) {
      setFehler(fehlertext(e))
      setPlan((p) => { const m = new Map(p); if (alt) m.set(d, alt); else m.delete(d); return m })
    }
  }

  function blaettern(n: number) {
    const d = new Date(monat.j, monat.m + n, 1)
    setMonat({ j: d.getFullYear(), m: d.getMonth() })
  }

  const imMonat = (d: string) => alsDatum(d).getMonth() === monat.m
  const zaehler = SCHICHTEN.map((s) => ({ ...s, n: tage.filter((d) => imMonat(d) && plan.get(d)?.schicht === s.id).length }))
  const titel = new Date(monat.j, monat.m, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })

  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">Dienstplan</p>
          <h1>Schichten eintragen</h1>
        </div>
        <Link to="/plan" className="rundknopf flach" aria-label="Zurück zum Wochenplan">←</Link>
      </div>

      <p className="muted klein">Schicht wählen, dann die Tage antippen. Nochmal tippen entfernt sie wieder. Der Wochenplan stellt Aufwand und Umfang danach automatisch ein.</p>

      <div className="pinsel" role="radiogroup" aria-label="Was eintragen?">
        {SCHICHTEN.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={pinsel === s.id}
            className={`pchip ${KLASSE[s.id]}${pinsel === s.id ? ' an' : ''}`} onClick={() => setPinsel(s.id)}>{s.text}</button>
        ))}
        <button type="button" role="radio" aria-checked={pinsel === 'leeren'} className={`pchip${pinsel === 'leeren' ? ' an' : ''}`}
          onClick={() => setPinsel('leeren')}>Leeren</button>
      </div>

      <section className="card kalender">
        <div className="tk-kopf">
          <button type="button" className="pfeil" onClick={() => blaettern(-1)} aria-label="Vorheriger Monat">‹</button>
          <div><h2>{titel}</h2>{laedt && <p className="muted klein">lädt …</p>}</div>
          <button type="button" className="pfeil" onClick={() => blaettern(1)} aria-label="Nächster Monat">›</button>
        </div>
        <div className="kgitter" role="grid" aria-label={titel}>
          {WT.map((w) => <span key={w} className="kwt" role="columnheader">{w}</span>)}
          {tage.map((d) => {
            const e = plan.get(d), r = e?.rezept_id ? rezepte.get(e.rezept_id) : undefined
            const s = e?.schicht
            return (
              <button key={d} type="button" role="gridcell" onClick={() => tippe(d)}
                className={`ktag${imMonat(d) ? '' : ' fremd'}${d < heute ? ' vorbei' : ''}${d === heute ? ' heute' : ''}${s ? ` ${KLASSE[s]}` : ''}`}
                aria-label={`${alsDatum(d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}: ${s ? SCHICHTEN.find((x) => x.id === s)!.text : 'keine Schicht'}${r ? `, ${r.name}` : ''}`}>
                <span className="kt-nr">{alsDatum(d).getDate()}</span>
                <span className="kt-s">{s ? SCHICHTEN.find((x) => x.id === s)!.kurz : ''}</span>
                {r && <span className="kt-essen" title={r.name}>{e?.reste_von ? '♨️' : gerichtEmoji(r.name)}</span>}
              </button>
            )
          })}
        </div>
      </section>

      {fehler && <div className="error">{fehler}</div>}

      <div className="kzaehler">
        {zaehler.map((z) => <span key={z.id} className={`pille ${KLASSE[z.id]}`}>{z.n}× {z.text}</span>)}
      </div>

      <Link to="/plan" className="btn block">Zum Wochenplan</Link>
    </main>
  )
}
