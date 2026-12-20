import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { wichtelSvg } from '../lib/wichtelSvg'
import { jahreszeit, tageszeit, type Jahreszeit, type Tageszeit } from '../lib/stimmung'

/** Tages- und Jahreszeit, alle paar Minuten neu bestimmt */
export function useStimmung() {
  const [jetzt, setJetzt] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setJetzt(new Date()), 5 * 60_000)
    const wieder = () => { if (document.visibilityState === 'visible') setJetzt(new Date()) }
    document.addEventListener('visibilitychange', wieder)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wieder) }
  }, [])
  // Zum Ausprobieren: ?zeit=nacht&saison=sommer
  const p = new URLSearchParams(location.search)
  return {
    jetzt,
    zeit: (p.get('zeit') as Tageszeit) || tageszeit(jetzt),
    saison: (p.get('saison') as Jahreszeit) || jahreszeit(jetzt),
  }
}

// Kleiner fester Zufall, damit Flocken & Sterne nicht bei jedem Neuzeichnen springen
function zufall(saat: number) {
  let x = saat
  return () => (x = (x * 9301 + 49297) % 233280) / 233280
}

const HIMMEL: Record<Tageszeit, string> = {
  morgen: 'linear-gradient(180deg,#7fa6d6 0%,#f3b3a0 58%,#ffd59a 100%)',
  tag: 'linear-gradient(180deg,#4a8fd0 0%,#86bde8 65%,#cfe6f5 100%)',
  abend: 'linear-gradient(180deg,#463c7a 0%,#c4566b 50%,#f59a5b 100%)',
  nacht: 'linear-gradient(180deg,#0f1838 0%,#1d2b57 60%,#2e3c6b 100%)',
}
const HUEGEL: Record<Jahreszeit, [string, string]> = {
  winter: ['#f3f6fb', '#dfe7f2'], fruehling: ['#8cc97b', '#5fa65a'], sommer: ['#b9c95a', '#7da34a'], herbst: ['#d9893a', '#b0602a'],
}

function Ausblick({ zeit, saison }: { zeit: Tageszeit; saison: Jahreszeit }) {
  const [vorne, hinten] = HUEGEL[saison]
  const licht = zeit === 'nacht' || zeit === 'abend'
  const r = useMemo(() => zufall(7), [])
  const sterne = useMemo(() => Array.from({ length: 12 }, () => ({ l: r() * 92, t: r() * 55, d: r() * 3.4, k: r() > .7 })), [r])
  const teilchen = useMemo(() => {
    const z = zufall(saison.length * 7 + 3)
    if (saison === 'sommer') {
      if (!licht) return []
      return Array.from({ length: 6 }, () => ({ cls: 'funke', style: { left: `${10 + z() * 75}%`, top: `${35 + z() * 50}%`, animationDuration: `${3 + z() * 3}s`, animationDelay: `-${z() * 4}s` } as CSSProperties }))
    }
    const cls = saison === 'winter' ? 'flocke' : saison === 'herbst' ? 'blatt' : 'bluete'
    return Array.from({ length: 8 }, (_, i) => {
      const gr = 3 + z() * 4
      return {
        cls,
        style: {
          left: `${z() * 90}%`,
          ...(saison === 'winter' ? { width: gr, height: gr, opacity: .5 + z() * .45 } : {}),
          ...(saison === 'herbst' ? { background: ['#e07a1f', '#c9541a', '#e9a23b', '#a8461b'][i % 4] } : {}),
          animationDuration: `${(saison === 'winter' ? 9 : 11) + z() * 6}s`,
          animationDelay: `-${z() * 14}s`,
        } as CSSProperties,
      }
    })
  }, [saison, licht])
  const dunkler = zeit === 'nacht' ? 'brightness(.45) saturate(.7)' : zeit === 'abend' ? 'brightness(.8) saturate(.9)' : 'none'

  return (
    <div className="ausblick" style={{ background: HIMMEL[zeit] }}>
      {zeit === 'nacht' && sterne.map((s, i) => (
        <i key={i} className="ab-stern" style={{ left: `${s.l}%`, top: `${s.t}%`, animationDelay: `-${s.d}s`, ...(s.k ? { width: 2, height: 2 } : {}) }} />
      ))}
      {zeit === 'nacht'
        ? <i className="gestirn mond" />
        : <i className={`gestirn sonne-${zeit}`} />}
      {(zeit === 'tag' || zeit === 'morgen') && <><i className="wolke" /><i className="wolke w2" /></>}
      <svg viewBox="0 0 160 80" preserveAspectRatio="none" className="landschaft" style={{ filter: dunkler }} aria-hidden>
        <path d="M0 50 C30 38 60 42 90 48 C120 54 140 42 160 46 V80 H0Z" fill={hinten} />
        <g fill="#6b4a3a"><rect x="96" y="44" width="12" height="9" /><path d="M94 45l8-6 8 6z" /><rect x="112" y="46" width="9" height="7" /><path d="M110 47l6-5 6 5z" /></g>
        {licht && <g fill={zeit === 'nacht' ? '#ffd77a' : '#fff2c4'}><rect x="99" y="47" width="3" height="3" /><rect x="115" y="48" width="2.5" height="2.5" /></g>}
        <path d="M0 62 C35 54 75 62 110 58 C135 55 150 60 160 58 V80 H0Z" fill={vorne} />
      </svg>
      <div className="teilchen">{teilchen.map((t, i) => <i key={i} className={`p ${t.cls}`} style={t.style} />)}</div>
    </div>
  )
}

function Fensterbank({ saison }: { saison: Jahreszeit }) {
  if (saison === 'winter') return <div className="deko kerze"><i className="flamme" /></div>
  if (saison === 'fruehling') return <div className="deko kraeuter"><i className="busch" /><i className="toepfchen" /></div>
  if (saison === 'sommer') return <div className="deko tomaten"><i /><i /><i /></div>
  return <div className="deko kuerbis"><i className="stiel" /></div>
}

/**
 * Kopfbereich der Startseite: tomatenroter Hintergrund, rechts ein
 * Küchenfenster mit Ausblick und davor der Wichtel im Topf. Tageszeit
 * ändert Himmel und Wichtel (nachts schläft er), die Jahreszeit Hügel,
 * Flocken/Blätter, Fensterbank und das Extra an der Mütze.
 */
export default function KopfBereich({ kicker, titel, children }: { kicker: string; titel: string; children?: ReactNode }) {
  const { zeit, saison } = useStimmung()
  const wichtel = useMemo(() => wichtelSvg({ saison, muede: zeit === 'nacht' }), [saison, zeit])

  return (
    <section className={`hero kuechenkopf zeit-${zeit}`}>
      <div className="fenster" aria-hidden>
        <div className="scheibe"><Ausblick zeit={zeit} saison={saison} /></div>
        <div className="rahmen" />
      </div>
      <div className="sims" aria-hidden />
      <Fensterbank saison={saison} />
      <div className="kopf-text">
        <p className="kicker">{kicker}</p>
        <h1>{titel}</h1>
        {children}
      </div>
      <div className="kopf-wichtel" aria-hidden dangerouslySetInnerHTML={{ __html: wichtel }} />
    </section>
  )
}
