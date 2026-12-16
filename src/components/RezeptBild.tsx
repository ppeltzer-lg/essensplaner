import { useEffect, useState } from 'react'
import { fotoAdressen } from '../lib/rezepte'

/** Ein Emoji, das grob zum Gericht passt – für den gezeichneten Teller */
export function gerichtEmoji(name: string, kategorieNamen: string[] = [], mahlzeit?: string): string {
  const regeln: [RegExp, string][] = [
    [/saft|drink|smoothie|shake/, '🥤'], [/granola|müsli|porridge/, '🥣'], [/chiapudding|pudding/, '🍮'],
    [/schnitten|riegel|kugeln|keks/, '🍫'], [/pfannkuchen|pancake/, '🥞'],
    [/suppe|eintopf/, '🍲'], [/curry/, '🍛'], [/salat/, '🥗'], [/pizza|flammkuchen/, '🍕'],
    [/burger|sandwich/, '🍔'], [/wrap|tortilla|taco|burrito/, '🌯'], [/naan|brot|gebäck/, '🫓'],
    [/nudel|pasta|spaghetti|penne|lasagne|gnocchi|spätzle/, '🍝'], [/reis|risotto|bowl/, '🍚'],
    [/fisch|lachs|thunfisch/, '🐟'], [/garnele|meeresfrüchte/, '🦐'], [/hähnchen|huhn|geflügel|pute/, '🍗'],
    [/kartoffel|pommes/, '🥔'], [/ei\b|omelett|rührei/, '🍳'], [/auflauf|gratin/, '🥘'], [/steak|rind|schwein/, '🥩'],
  ]
  // Erst nur der Name, dann mit Kategorien – „Nudelsalat“ soll ein Salat bleiben, auch wenn er im Topf entsteht
  for (const t of [name.toLowerCase(), kategorieNamen.join(' ').toLowerCase()]) {
    for (const [re, e] of regeln) if (re.test(t)) return e
  }
  if (mahlzeit === 'getraenk') return '🥤'
  if (mahlzeit === 'fruehstueck') return '🥣'
  if (mahlzeit === 'snack') return '🍪'
  return '🍽️'
}

function farbton(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

/** Gezeichneter Teller als Platzhalter, wenn es kein Foto gibt */
export function Teller({ name, emoji, gross = false }: { name: string; emoji: string; gross?: boolean }) {
  const h = farbton(name)
  return (
    <div className={`teller ${gross ? 'gross' : ''}`} style={{ ['--h' as string]: h }} aria-hidden>
      <svg viewBox="0 0 100 100" className="teller-svg">
        <circle cx="50" cy="52" r="40" className="t-schatten" />
        <circle cx="50" cy="50" r="40" className="t-rand" />
        <circle cx="50" cy="50" r="29" className="t-mitte" />
        <circle cx="50" cy="50" r="34.5" className="t-linie" />
      </svg>
      <span className="teller-emoji">{emoji}</span>
    </div>
  )
}

/** Foto (aus der privaten Ablage) oder Teller */
export default function RezeptBild({ pfad, name, emoji, gross = false, vorschau }: {
  pfad: string | null; name: string; emoji: string; gross?: boolean; vorschau?: string | null
}) {
  const [url, setUrl] = useState<string | null>(null)
  const [fehler, setFehler] = useState(false)

  useEffect(() => {
    let aktiv = true
    setFehler(false)
    if (!pfad || vorschau) { setUrl(null); return }
    fotoAdressen([pfad]).then((a) => { if (aktiv) setUrl(a[pfad] ?? null) })
    return () => { aktiv = false }
  }, [pfad, vorschau])

  const src = vorschau ?? url
  if (src && !fehler) {
    return <img className={`rezeptfoto ${gross ? 'gross' : ''}`} src={src} alt="" loading="lazy" onError={() => setFehler(true)} />
  }
  return <Teller name={name} emoji={emoji} gross={gross} />
}
