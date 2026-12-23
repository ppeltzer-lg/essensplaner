import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild'
import RezeptBewertung from '../components/RezeptBewertung'
import { AutoSymbol } from '../components/EinkaufsAuto'
import { useFrisch } from '../lib/frisch'
import {
  AUFWAND, GRUPPEN, MAHLZEITEN, UMFANG, ladeRezept, loescheRezept, markerArt, mengeText, neueZutatIds, setzeEntwurf, zeitText, zutatMarker,
  type Rezept, type RezeptZutat, type Teil,
} from '../lib/rezepte'
import { RICHTUNGEN } from '../lib/entdecken'
import { useStammdaten } from '../lib/stammdaten'
import { fehlertext } from '../lib/supabase'

function quelleText(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

function ZutatZeile({ z, faktor, markiert, pruefen, neu }: {
  z: RezeptZutat; faktor: number; markiert?: boolean
  pruefen?: string // Originalzeile aus der Vorlage, wenn die Zutat geprüft werden sollte
  neu?: string // Abteilung, wenn die Zutat beim Import neu in den Katalog kam
}) {
  const menge = z.menge === null ? '' : mengeText(z.menge * faktor)
  const klasse = [markiert && 'markiert', pruefen !== undefined && 'pruefen'].filter(Boolean).join(' ')
  return (
    <li className={klasse || undefined} data-zutat={z.zutat_id}>
      <span className="menge">{menge ? `${menge}${z.einheit ? ` ${z.einheit}` : ''}` : <small className="muted">{pruefen !== undefined ? 'Menge?' : 'n. B.'}</small>}</span>
      <span>
        {z.name}{z.notiz && <small className="muted"> · {z.notiz}</small>}
        {neu && <small className="neuinfo"><span className="badge neu">neu</span> {neu}{z.grundvorrat ? ' · Vorrat' : ''}</small>}
        {pruefen && <small className="original">Vorlage: „{pruefen}“</small>}
      </span>
    </li>
  )
}

/** ✏ neben einem Abschnitt: öffnet nur diesen Teil zum Bearbeiten */
function Stift({ id, teil, text }: { id: string; teil: Teil; text: string }) {
  return <Link to={`/rezepte/${id}/bearbeiten?teil=${teil}`} className="stift" aria-label={`${text} bearbeiten`}>✏️</Link>
}

export default function RezeptAnsicht() {
  const { id } = useParams()
  const nav = useNavigate()
  // Aus der Einkaufsliste: ?personen=4&zutat=<id>&von=einkauf
  const [suche] = useSearchParams()
  const ausEinkauf = suche.get('von') === 'einkauf'
  // Aus der Rezeptliste geöffnet: „←“ geht wie die Zurück-Taste zurück an dieselbe Stelle
  const ausListe = Boolean((useLocation().state as { ausListe?: boolean } | null)?.ausListe)
  const planPersonen = Number(suche.get('personen')) || 0
  const markZutat = suche.get('zutat')
  const { daten } = useStammdaten()
  const [r, setR] = useState<Rezept | null | undefined>(undefined)
  const [fehler, setFehler] = useState('')
  const [portionen, setPortionen] = useState(2)
  const [loeschen, setLoeschen] = useState(false)
  const [erledigt, setErledigt] = useState<Set<number>>(new Set())
  const [pruefArbeit, setPruefArbeit] = useState(false)
  const [mehrWie, setMehrWie] = useState(false)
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

  useEffect(() => {
    if (loeschen) document.getElementById('loeschfrage')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [loeschen])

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
  // Position merken: die Gelb-Marker der Zutaten zählen in der gespeicherten Reihenfolge
  const mitPos = r.zutaten.map((z, i) => ({ z, i }))
  const einkauf = mitPos.filter(({ z }) => !z.grundvorrat)
  const vorrat = mitPos.filter(({ z }) => z.grundvorrat)
  const unsicher = new Set(r.unsicher.map(markerArt))
  const gelb = (k: string) => unsicher.has(k) ? 'pruefen' : undefined
  const neuIds = new Set(neueZutatIds(r.unsicher))
  const neuInfo = (z: RezeptZutat) => {
    if (!neuIds.has(z.zutat_id)) return undefined
    const k = daten?.zutaten.find((x) => x.id === z.zutat_id)
    return daten?.abteilungen.find((a) => a.id === k?.abteilung_id)?.name ?? 'ohne Abteilung'
  }
  const hinweis = r.unsicher.find((m) => markerArt(m) === 'hinweis')?.slice(8)
  const offen = r.unsicher.filter((m) => !['hinweis', 'neu'].includes(markerArt(m))).length
  const zeile = ({ z, i }: { z: RezeptZutat; i: number }) => (
    <ZutatZeile key={i} z={z} faktor={faktor} markiert={z.zutat_id === markZutat}
      pruefen={zutatMarker(r.unsicher, i)} neu={neuInfo(z)} />
  )

  async function wegDamit() {
    try { await loescheRezept(r!.id, r!.foto_url, r!.entwurf ? neueZutatIds(r!.unsicher) : []); nav('/rezepte', { replace: true }) }
    catch (e) { setFehler(fehlertext(e)) }
  }

  async function geprueft() {
    setPruefArbeit(true)
    try { await setzeEntwurf(r!.id, { entwurf: false, unsicher: [] }); setR({ ...r!, entwurf: false, unsicher: [] }) }
    catch (e) { setFehler(fehlertext(e)) }
    finally { setPruefArbeit(false) }
  }

  return (
    <main className="page rezeptseite">
      <div className="titelbild">
        <RezeptBild pfad={r.foto_url} name={r.name} emoji={gerichtEmoji(r.name, kats.map((k) => k.name), r.mahlzeit)} gross />
        {ausEinkauf
          ? <button type="button" className="rundknopf zurueck" aria-label="Zurück zur Einkaufsliste"
            onClick={() => (window.history.length > 1 ? nav(-1) : nav('/einkauf'))}>←</button>
          : ausListe
            ? <button type="button" className="rundknopf zurueck" aria-label="Zurück zur Sammlung" onClick={() => nav(-1)}>←</button>
            : <Link to="/rezepte" className="rundknopf zurueck" aria-label="Zurück zur Sammlung">←</Link>}
        <Link to={`/rezepte/${r.id}/bearbeiten`} className="rundknopf bearbeiten" aria-label="Alles bearbeiten">✎</Link>
        <Link to={`/rezepte/${r.id}/bearbeiten?teil=foto`} className="rundknopf fotostift" aria-label="Foto ändern">📷</Link>
      </div>

      {r.entwurf && (
        <section className="card stack-s entwurfband">
          <b>📝 Entwurf – bitte kurz prüfen</b>
          <p className="klein">Passt etwas nicht, tippt auf ✏️ neben dem Abschnitt.
            {offen > 0 && <> <span className="gelbprobe">Gelb</span> = geraten oder unvollständig ({offen} {offen === 1 ? 'Stelle' : 'Stellen'}).</>}
            {neuIds.size > 0 && <> {neuIds.size === 1 ? '1 Zutat ist' : `${neuIds.size} Zutaten sind`} <span className="badge neu">neu</span> im Katalog.</>}</p>
          {hinweis && <p className="klein importhinweis">⚠️ {hinweis}</p>}
          <div className="row">
            <button type="button" className="btn" style={{ flex: 2 }} onClick={geprueft} disabled={pruefArbeit}>✓ Fertig geprüft</button>
            <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setLoeschen(true)}>Verwerfen</button>
          </div>
        </section>
      )}

      <div className="abschnitt">
        <div className="stack-s">
          {(() => { const m = MAHLZEITEN.find((x) => x.id === r.mahlzeit)!; return <p className="kicker">{m.ico} {m.text}{r.entwurf && <span className="badge entwurf">Entwurf</span>}</p> })()}
          <h1>{r.name}</h1>
          {r.beschreibung && <p className="muted">{r.beschreibung}</p>}
        </div>
        <Stift id={r.id} teil="eckdaten" text="Name und Eckdaten" />
      </div>

      <div className="fakten">
        <div className={gelb('aufwand')}><span>{AUFWAND[r.aufwand].ico}</span><b>{AUFWAND[r.aufwand].text}</b><small>Aufwand</small></div>
        <div className={gelb('zeit')}><span>⏱️</span><b>{zeitText(r.zeit_minuten) || '–'}</b><small>{r.ruhezeit_minuten ? `+ ${zeitText(r.ruhezeit_minuten)} Ruhe` : 'Zeit'}</small></div>
        <div className={gelb('umfang')}><span>{r.umfang === 'leicht' ? '🥗' : '🍛'}</span><b>{UMFANG[r.umfang]}</b><small>Umfang</small></div>
        <div className={gelb('aufwaermbar')}><span>{r.aufwaermbar ? '♨️' : '🍽️'}</span><b>{r.aufwaermbar ? 'Ja' : 'Frisch'}</b><small>Aufwärmbar</small></div>
      </div>

      {!r.entwurf && <RezeptBewertung rezeptId={r.id} />}

      <div className={`abschnitt ${gelb('kategorien') ?? ''}`}>
        {kats.length > 0 || r.schlagworte.length > 0 ? (
          <div className="chips">
            {GRUPPEN.flatMap((g) => kats.filter((k) => k.gruppe === g.id).map((k) => (
              <span key={k.id} className="chip fest">{g.ico} {k.name}</span>
            )))}
            {r.schlagworte.map((s) => <span key={s} className="chip frei">#{s}</span>)}
          </div>
        ) : <p className="muted klein">Noch keine Kategorien</p>}
        <Stift id={r.id} teil="kategorien" text="Kategorien und Schlagworte" />
      </div>

      <section className="card stack">
        <div className="kopf">
          <h2>Zutaten <Stift id={r.id} teil="zutaten" text="Zutaten" /></h2>
          <div className="stepper" role="group" aria-label="Portionen">
            <button type="button" onClick={() => setPortionen(Math.max(1, portionen - 1))} aria-label="Weniger Portionen">−</button>
            <span><b>{portionen}</b> {portionen === 1 ? 'Portion' : 'Portionen'}</span>
            <button type="button" onClick={() => setPortionen(Math.min(20, portionen + 1))} aria-label="Mehr Portionen">＋</button>
          </div>
        </div>
        {unsicher.has('portionen') && (
          <p className="ausliste pruefen">Die Vorlage nennt keine Portionen, {r.grundportionen} sind geschätzt.</p>
        )}
        {ausEinkauf && planPersonen > 0 && (
          <p className="ausliste">
            <AutoSymbol className="inline" /> {portionen === planPersonen
              ? <>Umgerechnet auf <b>{planPersonen} {planPersonen === 1 ? 'Portion' : 'Portionen'}</b> wie im Plan.</>
              : <>Im Plan sind <b>{planPersonen} {planPersonen === 1 ? 'Portion' : 'Portionen'}</b> eingetragen.</>}
          </p>
        )}
        <ul className="zutatenliste">{einkauf.map(zeile)}</ul>
        {vorrat.length > 0 && (
          <>
            <h3 className="vorrat-titel">Aus dem Vorrat</h3>
            <ul className="zutatenliste vorrat">{vorrat.map(zeile)}</ul>
          </>
        )}
      </section>

      {r.schritte.length === 0 && (
        <section className={`card stack ${gelb('schritte') ?? ''}`}>
          <h2>Zubereitung <Stift id={r.id} teil="schritte" text="Zubereitung" /></h2>
          <p className="muted">Noch keine Schritte.</p>
        </section>
      )}

      {r.schritte.length > 0 && (
        <section className="card stack">
          <h2>Zubereitung <Stift id={r.id} teil="schritte" text="Zubereitung" /></h2>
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

      {!r.entwurf && r.mahlzeit === 'hauptgericht' && (
        <section className={`card stack-s mehrwie ${mehrWie ? 'offen' : ''}`}>
          <button type="button" className="mehrwie-knopf" aria-expanded={mehrWie} onClick={() => setMehrWie(!mehrWie)}>
            <span aria-hidden>🔍</span><b>Mehr wie das hier</b><span className="pfeil" aria-hidden>{mehrWie ? '▴' : '▾'}</span>
          </button>
          {mehrWie && (
            <>
              <p className="klein muted">Was soll gleich bleiben?</p>
              {RICHTUNGEN.map((x) => (
                <Link key={x.id} to={`/rezepte/entdecken?aehnlich=${r.id}&richtung=${x.id}`} className="wahlzeile">
                  <span className="ico" aria-hidden>{x.ico}</span>
                  <span><b>{x.titel}</b><small>{x.text}</small></span>
                </Link>
              ))}
            </>
          )}
        </section>
      )}

      <div className="abschnitt quellzeile">
        {r.quelle
          ? /^https?:\/\//.test(r.quelle)
            ? <a className="quelle" href={r.quelle} target="_blank" rel="noreferrer">🔗 Original auf {quelleText(r.quelle)}</a>
            : <p className="quelle">📚 {r.quelle}</p>
          : <p className="quelle muted">Keine Quelle</p>}
        <Stift id={r.id} teil="quelle" text="Quelle" />
      </div>

      {!loeschen ? (
        <button className="btn ghost block" onClick={() => setLoeschen(true)}>🗑️ {r.entwurf ? 'Entwurf verwerfen' : 'Rezept löschen'}</button>
      ) : (
        <div className="card stack warnung" id="loeschfrage">
          <p><b>„{r.name}“ wirklich {r.entwurf ? 'verwerfen' : 'löschen'}?</b> Das lässt sich nicht rückgängig machen.</p>
          <div className="row">
            <button className="btn ghost" style={{ flex: 1 }} onClick={() => setLoeschen(false)}>Behalten</button>
            <button className="btn" style={{ flex: 1 }} onClick={wegDamit}>Löschen</button>
          </div>
        </div>
      )}
    </main>
  )
}
