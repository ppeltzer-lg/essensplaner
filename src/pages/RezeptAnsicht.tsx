import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild'
import RezeptBewertung from '../components/RezeptBewertung'
import { useFrisch } from '../lib/frisch'
import { AUFWAND, GRUPPEN, MAHLZEITEN, UMFANG, ladeRezept, loescheRezept, mengeText, zeitText, type Rezept, type RezeptZutat } from '../lib/rezepte'
import { useStammdaten } from '../lib/stammdaten'
import { fehlertext } from '../lib/supabase'

function quelleText(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

function ZutatZeile({ z, faktor, markiert }: { z: RezeptZutat; faktor: number; markiert?: boolean }) {
  const menge = z.menge === null ? '' : mengeText(z.menge * faktor)
  return (
    <li className={markiert ? 'markiert' : undefined} data-zutat={z.zutat_id}>
      <span className="menge">{menge ? `${menge}${z.einheit ? ` ${z.einheit}` : ''}` : <small className="muted">n. B.</small>}</span>
      <span>{z.name}{z.notiz && <small className="muted"> · {z.notiz}</small>}</span>
    </li>
  )
}

export default function RezeptAnsicht() {
  const { id } = useParams()
  const nav = useNavigate()
  // Aus der Einkaufsliste: ?personen=4&zutat=<id>&von=einkauf
  const [suche] = useSearchParams()
  const ausEinkauf = suche.get('von') === 'einkauf'
  const planPersonen = Number(suche.get('personen')) || 0
  const markZutat = suche.get('zutat')
  const { daten } = useStammdaten()
  const [r, setR] = useState<Rezept | null | undefined>(undefined)
  const [fehler, setFehler] = useState('')
  const [portionen, setPortionen] = useState(2)
  const [loeschen, setLoeschen] = useState(false)
  const [erledigt, setErledigt] = useState<Set<number>>(new Set())
  const frisch = useFrisch()

  useEffect(() => {
    if (!id) return
    ladeRezept(id).then((x) => {
      setR(x)
      if (x) setPortionen(planPersonen >= 1 && planPersonen <= 20 ? planPersonen : x.grundportionen)
    }).catch((e) => setFehler(fehlertext(e)))
  }, [id, planPersonen, frisch])

  // Hervorgehobene Zutat in den Blick holen
  useEffect(() => {
    if (!r || !markZutat) return
    const el = document.querySelector(`[data-zutat="${CSS.escape(markZutat)}"]`)
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150)
  }, [r, markZutat])

  const kats = useMemo(() => {
    const m = new Map(daten?.kategorien.map((k) => [k.id, k]) ?? [])
    return r?.kategorien.map((k) => m.get(k)).filter((k) => !!k) ?? []
  }, [r, daten])

  if (fehler) return <main className="page"><div className="error">{fehler}</div></main>
  if (r === undefined) return <div className="spinner" aria-label="Lädt" />
  if (r === null) return (
    <main className="page">
      <div className="card center stack"><p>Dieses Rezept gibt es nicht (mehr).</p>
        <Link to="/rezepte" className="btn ghost">Zur Sammlung</Link></div>
    </main>
  )

  const faktor = portionen / r.grundportionen
  const einkauf = r.zutaten.filter((z) => !z.grundvorrat)
  const vorrat = r.zutaten.filter((z) => z.grundvorrat)

  async function wegDamit() {
    try { await loescheRezept(r!.id, r!.foto_url); nav('/rezepte', { replace: true }) }
    catch (e) { setFehler(fehlertext(e)) }
  }

  return (
    <main className="page rezeptseite">
      <div className="titelbild">
        <RezeptBild pfad={r.foto_url} name={r.name} emoji={gerichtEmoji(r.name, kats.map((k) => k.name), r.mahlzeit)} gross />
        {ausEinkauf
          ? <button type="button" className="rundknopf zurueck" aria-label="Zurück zur Einkaufsliste"
            onClick={() => (window.history.length > 1 ? nav(-1) : nav('/einkauf'))}>←</button>
          : <Link to="/rezepte" className="rundknopf zurueck" aria-label="Zurück zur Sammlung">←</Link>}
        <Link to={`/rezepte/${r.id}/bearbeiten`} className="rundknopf bearbeiten" aria-label="Bearbeiten">✎</Link>
      </div>

      <div className="stack-s">
        {(() => { const m = MAHLZEITEN.find((x) => x.id === r.mahlzeit)!; return <p className="kicker">{m.ico} {m.text}</p> })()}
        <h1>{r.name}</h1>
        {r.beschreibung && <p className="muted">{r.beschreibung}</p>}
      </div>

      <div className="fakten">
        <div><span>{AUFWAND[r.aufwand].ico}</span><b>{AUFWAND[r.aufwand].text}</b><small>Aufwand</small></div>
        <div><span>⏱️</span><b>{zeitText(r.zeit_minuten) || '–'}</b><small>{r.ruhezeit_minuten ? `+ ${zeitText(r.ruhezeit_minuten)} Ruhe` : 'Zeit'}</small></div>
        <div><span>{r.umfang === 'leicht' ? '🥗' : '🍛'}</span><b>{UMFANG[r.umfang]}</b><small>Umfang</small></div>
        <div><span>{r.aufwaermbar ? '♨️' : '🍽️'}</span><b>{r.aufwaermbar ? 'Ja' : 'Frisch'}</b><small>Aufwärmbar</small></div>
      </div>

      <RezeptBewertung rezeptId={r.id} />

      {(kats.length > 0 || r.schlagworte.length > 0) && (
        <div className="chips">
          {GRUPPEN.flatMap((g) => kats.filter((k) => k.gruppe === g.id).map((k) => (
            <span key={k.id} className="chip fest">{g.ico} {k.name}</span>
          )))}
          {r.schlagworte.map((s) => <span key={s} className="chip frei">#{s}</span>)}
        </div>
      )}

      <section className="card stack">
        <div className="kopf">
          <h2>Zutaten</h2>
          <div className="stepper" role="group" aria-label="Portionen">
            <button type="button" onClick={() => setPortionen(Math.max(1, portionen - 1))} aria-label="Weniger Portionen">−</button>
            <span><b>{portionen}</b> {portionen === 1 ? 'Portion' : 'Portionen'}</span>
            <button type="button" onClick={() => setPortionen(Math.min(20, portionen + 1))} aria-label="Mehr Portionen">＋</button>
          </div>
        </div>
        {ausEinkauf && planPersonen > 0 && (
          <p className="ausliste">
            🛒 {portionen === planPersonen
              ? <>Umgerechnet auf <b>{planPersonen} {planPersonen === 1 ? 'Portion' : 'Portionen'}</b> wie im Plan.</>
              : <>Im Plan sind <b>{planPersonen} {planPersonen === 1 ? 'Portion' : 'Portionen'}</b> eingetragen.</>}
          </p>
        )}
        <ul className="zutatenliste">{einkauf.map((z, i) => <ZutatZeile key={i} z={z} faktor={faktor} markiert={z.zutat_id === markZutat} />)}</ul>
        {vorrat.length > 0 && (
          <>
            <h3 className="vorrat-titel">Aus dem Vorrat</h3>
            <ul className="zutatenliste vorrat">{vorrat.map((z, i) => <ZutatZeile key={i} z={z} faktor={faktor} />)}</ul>
          </>
        )}
      </section>

      {r.schritte.length > 0 && (
        <section className="card stack">
          <h2>Zubereitung</h2>
          <ol className="schritte">
            {r.schritte.map((s, i) => (
              <li key={i} className={erledigt.has(i) ? 'erledigt' : ''} onClick={() => {
                const n = new Set(erledigt); if (n.has(i)) n.delete(i); else n.add(i); setErledigt(n)
              }}>
                <span className="nr">{erledigt.has(i) ? '✓' : i + 1}</span><p>{s}</p>
              </li>
            ))}
          </ol>
          <p className="muted klein">Tipp: Schritt antippen, um ihn abzuhaken.</p>
        </section>
      )}

      {r.quelle && (
        /^https?:\/\//.test(r.quelle)
          ? <a className="quelle" href={r.quelle} target="_blank" rel="noreferrer">🔗 Original auf {quelleText(r.quelle)}</a>
          : <p className="quelle">📚 {r.quelle}</p>
      )}

      {!loeschen ? (
        <button className="btn ghost block" onClick={() => setLoeschen(true)}>🗑️ Rezept löschen</button>
      ) : (
        <div className="card stack warnung">
          <p><b>„{r.name}“ wirklich löschen?</b> Das lässt sich nicht rückgängig machen.</p>
          <div className="row">
            <button className="btn ghost" style={{ flex: 1 }} onClick={() => setLoeschen(false)}>Behalten</button>
            <button className="btn" style={{ flex: 1 }} onClick={wegDamit}>Löschen</button>
          </div>
        </div>
      )}
    </main>
  )
}
