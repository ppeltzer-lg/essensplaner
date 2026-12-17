import { useState } from 'react'
import { halbeSterne, sterneText, type Wertung } from '../lib/bewertungen'

const PFAD = 'M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.2l-5.8 3.2 1.2-6.5L2.6 9.4l6.5-.8z'

function Stern({ fuellung, groesse }: { fuellung: 0 | 0.5 | 1; groesse: number }) {
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 24 24" aria-hidden className="stern">
      <path d={PFAD} className="stern-leer" />
      {fuellung > 0 && (
        <path d={PFAD} className="stern-voll" style={fuellung === 0.5 ? { clipPath: 'inset(0 50% 0 0)' } : undefined} />
      )}
    </svg>
  )
}

/** Nur anzeigen: zeitgewichteter Schnitt, auf halbe Sterne gerundet */
export function SterneAnzeige({ w, groesse = 14, mitZahl = true, leerText = 'noch nicht bewertet' }: {
  w: Wertung; groesse?: number; mitZahl?: boolean; leerText?: string
}) {
  if (w.anzahl === 0) return leerText ? <span className="sterne leer">☆ {leerText}</span> : null
  const h = halbeSterne(w.sterne)
  return (
    <span className="sterne" aria-label={`${sterneText(w.sterne)} von 5 Sternen, ${w.anzahl} ${w.anzahl === 1 ? 'Bewertung' : 'Bewertungen'}`}>
      <span className="sterne-reihe">
        {[1, 2, 3, 4, 5].map((i) => <Stern key={i} groesse={groesse} fuellung={h >= i ? 1 : h >= i - 0.5 ? 0.5 : 0} />)}
      </span>
      {mitZahl && <small>{sterneText(w.sterne)} · {w.anzahl}×</small>}
    </span>
  )
}

const WORTE = ['', 'Nicht nochmal', 'Na ja', 'Okay', 'Lecker', 'Großartig!']

/** Antippen zum Bewerten */
export function SterneWahl({ wert, onWahl, groesse = 36, deaktiviert }: {
  wert: number | null; onWahl: (s: number) => void; groesse?: number; deaktiviert?: boolean
}) {
  const [zeige, setZeige] = useState<number | null>(null)
  const aktiv = zeige ?? wert ?? 0
  return (
    <div className="sternwahl">
      <div role="radiogroup" aria-label="Sterne vergeben" className="sterne-reihe" onMouseLeave={() => setZeige(null)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={wert === i} aria-label={`${i} ${i === 1 ? 'Stern' : 'Sterne'}: ${WORTE[i]}`}
            disabled={deaktiviert} onMouseEnter={() => setZeige(i)} onFocus={() => setZeige(i)} onBlur={() => setZeige(null)}
            onClick={() => onWahl(i)} className={aktiv >= i ? 'an' : ''}>
            <Stern groesse={groesse} fuellung={aktiv >= i ? 1 : 0} />
          </button>
        ))}
      </div>
      <span className="sternwort" aria-live="polite">{aktiv ? WORTE[aktiv] : 'Antippen zum Bewerten'}</span>
    </div>
  )
}
