import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { autoInhalt, symbolSvg } from '../lib/autoSvg'
import { haus, landstrasse, markt } from '../lib/landstrasse'

const SYMBOL = symbolSvg()

/** Kleines Einkaufssymbol: unser blauer 206+ auf einem Stück Straße */
export function AutoSymbol({ className = '' }: { className?: string }) {
  return <span className={`autosymbol ${className}`.trim()} aria-hidden dangerouslySetInnerHTML={{ __html: SYMBOL }} />
}

function autoBild(opt: Parameters<typeof autoInhalt>[0]) {
  return `<svg viewBox="30 -30 220 135" xmlns="http://www.w3.org/2000/svg">${autoInhalt(opt)}</svg>`
}

const SZENE = { hell: landstrasse(false), dunkel: landstrasse(true), marktH: markt(false), marktD: markt(true), hausH: haus(false), hausD: haus(true) }

/**
 * Kopf der Einkaufsliste: Das Auto fährt mit jedem Haken vom Markt nach Hause,
 * füllt sich mit Einkäufen und trägt die Zahl der offenen Posten auf dem Dach.
 */
export function Landstrasse({ erledigt, gesamt }: { erledigt: number; gesamt: number }) {
  const offen = gesamt - erledigt
  const p = gesamt ? erledigt / gesamt : 0
  const menge = p === 0 ? 0 : p < 0.4 ? 1 : p < 0.8 ? 2 : 3
  const bilder = useMemo(() => ({
    hell: autoBild({ tueten: menge, schild: offen || null }),
    dunkel: autoBild({ tueten: menge, schild: offen || null, licht: true }),
  }), [menge, offen])

  // Beim Abhaken rollt das Auto los (Räder drehen, leichtes Wippen), am Ziel hüpft es kurz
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
      aria-label={offen === 0 ? 'Alles im Wagen, das Auto ist zu Hause' : `${erledigt} von ${gesamt} erledigt, noch ${offen} offen`}>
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
  auto: autoBild({ tueten: 3 }),
}

/** Für „Alles im Wagen!": das volle Auto steht vor dem Haus */
export function AutoZuhause() {
  return (
    <div className="autozuhause" aria-hidden>
      <div className="az-auto" dangerouslySetInnerHTML={{ __html: ZUHAUSE.auto }} />
      <div className="nur-hell" dangerouslySetInnerHTML={{ __html: ZUHAUSE.hell }} />
      <div className="nur-dunkel" dangerouslySetInnerHTML={{ __html: ZUHAUSE.dunkel }} />
    </div>
  )
}
