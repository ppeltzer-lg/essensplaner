import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { haus, landstrasse, markt } from '../lib/landstrasse'
import { useVehikel, type Wahl } from '../lib/vehikel'
import { vehikelBild, vehikelSymbol } from '../lib/vehikelSvg'

/** Kleines Einkaufssymbol: das eigene Vehikel (Vorgabe: unser blauer 206+) auf einem Stück Straße */
export function AutoSymbol({ className = '' }: { className?: string }) {
  const { id, farbe } = useVehikel()
  const bild = useMemo(() => ({ __html: vehikelSymbol(id, farbe) }), [id, farbe])
  return <span className={`autosymbol ${className}`.trim()} aria-hidden dangerouslySetInnerHTML={bild} />
}

const SZENE = { hell: landstrasse(false), dunkel: landstrasse(true), marktH: markt(false), marktD: markt(true), hausH: haus(false), hausD: haus(true) }

/**
 * Kopf der Einkaufsliste: Das eigene Vehikel fährt mit jedem Haken vom Markt nach Hause,
 * füllt sich mit Einkäufen und trägt die Zahl der offenen Posten auf einem Schild. `wahl` überstimmt das gespeicherte Vehikel (Vorschau).
 */
export function Landstrasse({ erledigt, gesamt, wahl }: { erledigt: number; gesamt: number; wahl?: Wahl }) {
  const eigenes = useVehikel()
  const { id, farbe } = wahl ?? eigenes
  const offen = gesamt - erledigt
  const p = gesamt ? erledigt / gesamt : 0
  const menge = p === 0 ? 0 : p < 0.4 ? 1 : p < 0.8 ? 2 : 3
  const bilder = useMemo(() => ({
    hell: vehikelBild(id, farbe, { tueten: menge, schild: offen || null }),
    dunkel: vehikelBild(id, farbe, { tueten: menge, schild: offen || null, licht: true }),
  }), [id, farbe, menge, offen])

  // Beim Abhaken rollt es los (Räder drehen, leichtes Wippen), am Ziel hüpft es kurz
  const [faehrt, setFaehrt] = useState(false)
  const vorher = useRef(p)
  useEffect(() => {
    if (vorher.current === p) return
    vorher.current = p
    setFaehrt(true)
    const t = setTimeout(() => setFaehrt(false), 1300)
    return () => clearTimeout(t)
  }, [p])

  return (
    <div className={`landstrasse${faehrt ? ' faehrt' : ''}${offen === 0 && !faehrt ? ' angekommen' : ''}`}
      style={{ '--p': p } as CSSProperties} role="img"
      aria-label={offen === 0 ? 'Alles im Wagen und zu Hause angekommen' : `${erledigt} von ${gesamt} erledigt, noch ${offen} offen`}>
      <div className="ls-bg nur-hell" dangerouslySetInnerHTML={{ __html: SZENE.hell }} />
      <div className="ls-bg nur-dunkel" dangerouslySetInnerHTML={{ __html: SZENE.dunkel }} />
      <div className="ls-markt nur-hell" dangerouslySetInnerHTML={{ __html: SZENE.marktH }} />
      <div className="ls-markt nur-dunkel" dangerouslySetInnerHTML={{ __html: SZENE.marktD }} />
      <div className="ls-haus nur-hell" dangerouslySetInnerHTML={{ __html: SZENE.hausH }} />
      <div className="ls-haus nur-dunkel" dangerouslySetInnerHTML={{ __html: SZENE.hausD }} />
      <div className="ls-auto">
        <div className="nur-hell" dangerouslySetInnerHTML={{ __html: bilder.hell }} />
        <div className="nur-dunkel" dangerouslySetInnerHTML={{ __html: bilder.dunkel }} />
      </div>
    </div>
  )
}

const ZUHAUSE = {
  hell: haus(false, true), dunkel: haus(true, true),
}

/** Für „Alles im Wagen!": das volle Vehikel steht vor dem Haus */
export function AutoZuhause() {
  const { id, farbe } = useVehikel()
  const bild = useMemo(() => ({ __html: vehikelBild(id, farbe, { tueten: 3 }) }), [id, farbe])
  return (
    <div className="autozuhause" aria-hidden>
      <div className="az-auto" dangerouslySetInnerHTML={bild} />
      <div className="nur-hell" dangerouslySetInnerHTML={{ __html: ZUHAUSE.hell }} />
      <div className="nur-dunkel" dangerouslySetInnerHTML={{ __html: ZUHAUSE.dunkel }} />
    </div>
  )
}
