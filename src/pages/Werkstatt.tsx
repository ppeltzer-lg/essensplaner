import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import RezeptFormular from './RezeptFormular'
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild'
import { ladeRezepte, normal, rezeptlisteAlsText, type RezeptKurz } from '../lib/rezepte'
import { fehlertext } from '../lib/supabase'

type Ansicht = 'alle' | 'entwurf' | 'ohnefoto'

/** Rezept-Werkstatt: am PC die ganze Sammlung zügig durcharbeiten (Liste links, Editor rechts) */
export default function Werkstatt() {
  const [param, setParam] = useSearchParams()
  const auswahl = param.get('r') // Rezept-ID oder 'neu'
  const [rezepte, setRezepte] = useState<RezeptKurz[] | null>(null)
  const [fehler, setFehler] = useState('')
  const [suche, setSuche] = useState('')
  const [ansicht, setAnsicht] = useState<Ansicht>('alle')
  const [geaendert, setGeaendert] = useState(false)
  const [version, setVersion] = useState(0)
  const [gespeichert, setGespeichert] = useState('')
  const [kopie, setKopie] = useState<{ status: 'laeuft' | 'ok' | 'manuell'; text?: string; anzahl?: number } | null>(null)

  const laden = useCallback(() => ladeRezepte().then(setRezepte).catch((e) => setFehler(fehlertext(e))), [])
  useEffect(() => { void laden() }, [laden])

  // Beim Schließen des Tabs vor ungespeicherten Änderungen warnen
  useEffect(() => {
    if (!geaendert) return
    const warnen = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warnen)
    return () => window.removeEventListener('beforeunload', warnen)
  }, [geaendert])

  const liste = useMemo(() => {
    if (!rezepte) return []
    const q = normal(suche.trim())
    return rezepte.filter((r) => {
      if (ansicht === 'entwurf' && !r.entwurf) return false
      if (ansicht === 'ohnefoto' && r.foto_url) return false
      if (!q) return true
      const text = normal([r.name, ...r.schlagworte, ...r.zutaten_namen].join(' '))
      return q.split(/\s+/).every((w) => text.includes(w))
    })
  }, [rezepte, suche, ansicht])

  function waehle(id: string | null) {
    if (id === auswahl) return
    if (geaendert && !window.confirm('Ungespeicherte Änderungen verwerfen?')) return
    setGeaendert(false); setGespeichert('')
    setParam(id ? { r: id } : {}, { replace: true })
  }

  const onGeaendert = useCallback((g: boolean) => setGeaendert(g), [])

  function onGespeichert(id: string, weiter: boolean) {
    const name = rezepte?.find((r) => r.id === id)?.name
    setGeaendert(false)
    if (weiter) {
      const i = liste.findIndex((r) => r.id === id)
      const naechstes = i >= 0 ? liste[i + 1] : undefined
      setParam(naechstes ? { r: naechstes.id } : { r: id }, { replace: true })
      if (!naechstes) setVersion((v) => v + 1)
      setGespeichert(naechstes ? `„${name ?? 'Rezept'}“ gespeichert – weiter mit „${naechstes.name}“.` : 'Gespeichert – das war das letzte Rezept in der Liste. 🎉')
    } else {
      setParam({ r: id }, { replace: true })
      setVersion((v) => v + 1)
      setGespeichert('Gespeichert ✓')
    }
    void laden()
  }

  /** Ganze Sammlung als Text in die Zwischenablage – zum Einfügen in einen Chat mit Claude */
  async function listeKopieren() {
    setKopie({ status: 'laeuft' })
    try {
      const { text, anzahl } = await rezeptlisteAlsText()
      try {
        await navigator.clipboard.writeText(text)
        setKopie({ status: 'ok', anzahl })
        window.setTimeout(() => setKopie((k) => (k?.status === 'ok' ? null : k)), 6000)
      } catch {
        setKopie({ status: 'manuell', text, anzahl }) // Zwischenablage gesperrt → Text zum Selbst-Kopieren zeigen
      }
    } catch (e) {
      setKopie(null); setFehler(fehlertext(e))
    }
  }

  const anzahl = (a: Ansicht) => rezepte?.filter((r) => a === 'alle' || (a === 'entwurf' ? r.entwurf : !r.foto_url)).length ?? 0

  return (
    <div className="werkstatt">
      <aside className="ws-liste">
        <div className="ws-kopf">
          <Link to="/rezepte" className="quelle">← Zur App</Link>
          <h1>Rezept-Werkstatt</h1>
        </div>
        <div className="suche">
          <span aria-hidden>🔎</span>
          <input type="search" placeholder="Gericht oder Zutat …" value={suche} onChange={(e) => setSuche(e.target.value)}
            aria-label="Rezepte durchsuchen" />
        </div>
        <div className="chips" role="group" aria-label="Auswahl">
          {([['alle', 'Alle'], ['entwurf', '📝 Entwürfe'], ['ohnefoto', '📷 Ohne Foto']] as [Ansicht, string][]).map(([a, t]) => (
            <button key={a} type="button" className="chip" aria-pressed={ansicht === a} onClick={() => setAnsicht(a)}>
              {t} <small>{anzahl(a)}</small>
            </button>
          ))}
        </div>
        <div className="ws-knoepfe">
          <button type="button" className="btn ghost klein" onClick={() => waehle('neu')}>＋ Neues Rezept</button>
          <button type="button" className="btn ghost klein" onClick={() => void listeKopieren()} disabled={kopie?.status === 'laeuft'}
            title="Alle Rezepte als kurzen Text kopieren, z. B. für eine Rezeptsuche mit Claude">
            {kopie?.status === 'laeuft' ? 'Kopiere …' : '📋 Rezeptliste kopieren'}
          </button>
        </div>
        {kopie?.status === 'ok' && <div className="ws-meldung klein" role="status">✓ {kopie.anzahl} Rezepte kopiert – einfach im Chat mit Claude einfügen.</div>}
        {kopie?.status === 'manuell' && (
          <div className="ws-kopie stack">
            <p className="klein">Kopieren ging nicht automatisch. Bitte den Text markieren (Strg+A) und mit Strg+C kopieren:</p>
            <textarea readOnly value={kopie.text} rows={8} onFocus={(e) => e.currentTarget.select()} autoFocus />
            <button type="button" className="btn ghost klein" onClick={() => setKopie(null)}>Schließen</button>
          </div>
        )}
        {fehler && <div className="error">{fehler}</div>}
        {!rezepte && !fehler && <div className="spinner klein" aria-label="Lädt" />}
        <ul className="ws-rezepte">
          {liste.map((r) => (
            <li key={r.id}>
              <button type="button" aria-current={r.id === auswahl} onClick={() => waehle(r.id)}>
                <span className="ws-bild"><RezeptBild pfad={r.foto_url} name={r.name} emoji={gerichtEmoji(r.name, [], r.mahlzeit)} /></span>
                <span className="ws-text">
                  <b>{r.name}</b>
                  <small>{r.zutaten_namen.length} Zutaten{r.entwurf && ' · 📝 Entwurf'}{!r.foto_url && ' · ohne Foto'}</small>
                </span>
              </button>
            </li>
          ))}
          {rezepte && liste.length === 0 && <li className="muted klein center">Nichts gefunden.</li>}
        </ul>
      </aside>

      <section className="ws-editor">
        {gespeichert && <div className="ws-meldung" role="status">{gespeichert}</div>}
        {auswahl ? (
          <RezeptFormular key={`${auswahl}-${version}`}
            werkstatt={{ id: auswahl === 'neu' ? null : auswahl, onGespeichert, onGeaendert }} />
        ) : (
          <div className="card center stack ws-leer">
            <span style={{ fontSize: 54 }} aria-hidden>🧑‍🍳</span>
            <h2>Welches Rezept nehmen wir uns vor?</h2>
            <p className="muted">Links ein Rezept auswählen. Mit <b>„Speichern & nächstes“</b> geht es zügig durch die Liste,
              <b> Strg+S</b> speichert zwischendurch.</p>
            {liste[0] && <button type="button" className="btn" onClick={() => waehle(liste[0].id)}>Mit „{liste[0].name}“ anfangen</button>}
          </div>
        )}
      </section>
      <p className="ws-schmal muted klein center">Die Werkstatt ist für den PC gedacht. Am Handy geht es bequemer über die Rezeptansicht.</p>
    </div>
  )
}
