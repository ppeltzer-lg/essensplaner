import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import RezeptBild, { gerichtEmoji } from './RezeptBild'
import { alsDatum } from '../lib/plan'
import { festtag } from '../lib/stimmung'
import { wocheAlsText, type WochenTag } from '../lib/woche'
import { wochenbild } from '../lib/wochenbild'

const SCHICHT: Record<string, { text: string; kl: string }> = {
  frueh: { text: 'Früh', kl: 'fr' }, spaet: { text: 'Spät', kl: 'sp' }, frei: { text: 'Frei', kl: 'fe' },
}

function TeilenSymbol() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  )
}

/** Vorschau des Bildes mit „Teilen“, „Speichern“ und Text-Fassung */
function TeilenDialog({ tage, zu }: { tage: WochenTag[]; zu: () => void }) {
  const [datei, setDatei] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [fehler, setFehler] = useState('')
  const [hinweis, setHinweis] = useState('')

  useEffect(() => {
    let weg = false, adresse: string | null = null
    wochenbild(tage).then((b) => {
      if (weg) return
      adresse = URL.createObjectURL(b)
      setDatei(new File([b], 'unsere-woche.jpg', { type: 'image/jpeg' }))
      setUrl(adresse)
    }).catch(() => setFehler('Das Bild ließ sich nicht erstellen.'))
    return () => { weg = true; if (adresse) URL.revokeObjectURL(adresse) }
  }, [tage])

  const kannBild = !!datei && !!navigator.canShare?.({ files: [datei] })

  async function bildTeilen() {
    if (!datei) return
    try { await navigator.share({ files: [datei], title: 'Unsere Woche' }) } catch { /* abgebrochen */ }
  }
  async function textTeilen() {
    const text = wocheAlsText(tage)
    try {
      if (typeof navigator.share === 'function') await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); setHinweis('Text kopiert. Du kannst ihn jetzt einfügen.') }
    } catch { /* abgebrochen */ }
  }

  return createPortal(
    <>
      <div className="scrim" onClick={zu} />
      <section className="sheet teilen-sheet" role="dialog" aria-label="Woche teilen">
        <div className="griff" />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Woche teilen</h2>
          <button type="button" className="btn ghost klein" onClick={zu}>Schließen</button>
        </div>
        <div className="teilen-vorschau">
          {url ? <img src={url} alt="Vorschau: eure nächsten 5 Tage als Bild" /> : fehler ? <p className="error">{fehler}</p> : <div className="spinner" aria-label="Bild entsteht" />}
        </div>
        {kannBild
          ? <button type="button" className="btn block" onClick={bildTeilen}><TeilenSymbol /> Bild teilen</button>
          : url && <a className="btn block" href={url} download="unsere-woche.jpg">Bild speichern</a>}
        <button type="button" className="textlink" onClick={textTeilen}>Lieber als Text {typeof navigator.share === 'function' ? 'teilen' : 'kopieren'}</button>
        {hinweis && <p className="ok">{hinweis}</p>}
      </section>
    </>,
    document.body,
  )
}

/** Kompakter Blick auf die nächsten 5 Tage, direkt auf der Startseite */
export default function Wochenleiste({ tage, offline = false }: { tage: WochenTag[] | null; offline?: boolean }) {
  const [teilen, setTeilen] = useState(false)

  return (
    <section className="woche card" aria-label="Die nächsten 5 Tage">
      <div className="woche-kopf">
        <h2>Die nächsten 5 Tage</h2>
        <button type="button" className="teilen-knopf" onClick={() => setTeilen(true)} disabled={!tage}><TeilenSymbol /> Teilen</button>
      </div>
      {!tage && offline
        ? <p className="muted">Gerade keine Verbindung. Der Plan erscheint, sobald ihr wieder online seid.</p>
        : !tage
        ? <div className="woche-laedt" aria-label="Lädt">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</div>
        : tage.map((t, i) => {
          const d = alsDatum(t.datum)
          const kurz = i === 0 ? 'Heute' : d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')
          const s = t.eintrag?.schicht ? SCHICHT[t.eintrag.schicht] : null
          const fest = festtag(t.datum)
          const unter = t.eintrag?.reste_von ? '↺ Reste, nur aufwärmen' : fest
          const inhalt = (
            <>
              <span className="wt">{kurz}<small>{d.getDate()}.{d.getMonth() + 1}.</small></span>
              {t.rezept
                ? <span className="wfoto"><RezeptBild pfad={t.rezept.foto_url} name={t.rezept.name} emoji={gerichtEmoji(t.rezept.name, [], t.rezept.mahlzeit ?? undefined)} /></span>
                : <span className="wfoto leer" aria-hidden>{t.eintrag?.cheat_day ? '🍕' : '＋'}</span>}
              <span className="wname">
                {t.rezept ? <b>{t.rezept.name}</b> : <b className="offen">{t.eintrag?.cheat_day ? 'Cheat-Day' : 'Noch offen'}</b>}
                {t.rezept ? (unter && <small>{unter}</small>) : <small>{fest ? `${fest} · ` : ''}Jetzt aussuchen ›</small>}
              </span>
              {s ? <span className={`pille ${s.kl}`}>{s.text}</span> : <span />}
            </>
          )
          return t.rezept
            ? <Link key={t.datum} to={`/rezepte/${t.rezept.id}`} className={`wtag ${i === 0 ? 'heute' : ''}`}>{inhalt}</Link>
            : <Link key={t.datum} to={`/plan?tag=${i}`} className={`wtag ${i === 0 ? 'heute' : ''}`}>{inhalt}</Link>
        })}
      {teilen && tage && <TeilenDialog tage={tage} zu={() => setTeilen(false)} />}
    </section>
  )
}
