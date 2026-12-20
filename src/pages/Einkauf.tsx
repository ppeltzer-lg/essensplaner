import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import {
  ABTEILUNG_ICO, berechneListe, hakenFuer, type EigeneZeile, type Posten, type Status, type Zeile,
} from '../lib/einkauf'
import { alsDatum, wochentag } from '../lib/plan'
import { normal } from '../lib/rezepte'
import { useEinkauf, type Verbindung } from '../lib/useEinkauf'
import Wichtel from '../components/Wichtel'
import { AutoSymbol, AutoZuhause, Landstrasse } from '../components/EinkaufsAuto'

type Z = Zeile | EigeneZeile

// Wer aus der Liste ins Rezept springt, soll beim Zurückkommen an derselben Stelle landen.
const MERKER = 'essensplaner-einkauf-stelle'
type Stelle = { y: number; wagen: boolean; da: boolean }
function liesStelle(): Stelle | null {
  try { const t = sessionStorage.getItem(MERKER); return t ? (JSON.parse(t) as Stelle) : null } catch { return null }
}

function Haken() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7" /></svg>
  )
}

// Haus als Linienzeichnung, damit es grün werden kann (ein Emoji lässt sich nicht einfärben)
function Haus({ voll = false, groesse = 20 }: { voll?: boolean; groesse?: number }) {
  return (
    <svg className="haus" width={groesse} height={groesse} viewBox="0 0 24 24" fill={voll ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 11 12 4l8.5 7" fill="none" />
      <path d="M5.5 9.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5L12 4.3z" />
      <path d="M10 20v-5h4v5" fill="none" stroke={voll ? 'var(--hbg)' : 'currentColor'} />
    </svg>
  )
}

const VERBINDUNG: Record<Verbindung, { text: string; klasse: string }> = {
  live: { text: 'Live', klasse: 'live' },
  online: { text: 'Online', klasse: 'online' },
  offline: { text: 'Offline', klasse: 'offline' },
}

export default function Einkauf() {
  const { haushalt } = useAuth()
  const { daten, wartend, verbindung, fehler, aendern } = useEinkauf(haushalt!.id)
  const [neu, setNeu] = useState('')
  const [stelle] = useState(liesStelle)
  const [zeigeWagen, setZeigeWagen] = useState(stelle?.wagen ?? false)
  const [zeigeDa, setZeigeDa] = useState(stelle?.da ?? false)

  const liste = useMemo(() => (daten ? berechneListe(daten) : null), [daten])

  // Zurück aus dem Rezept: wieder dorthin scrollen, wo ihr wart
  const bereit = !!liste
  useEffect(() => {
    if (!bereit || !stelle) return
    sessionStorage.removeItem(MERKER)
    requestAnimationFrame(() => window.scrollTo(0, stelle.y))
  }, [bereit, stelle])

  function merkeStelle() {
    try { sessionStorage.setItem(MERKER, JSON.stringify({ y: window.scrollY, wagen: zeigeWagen, da: zeigeDa })) } catch { /* egal */ }
  }

  if (!liste || !daten) {
    return (
      <main className="page">
        {fehler ? <div className="error">{fehler}</div> : verbindung === 'offline'
          ? <div className="card center stack"><span style={{ fontSize: 48 }}>📡</span><p className="muted">Gerade kein Netz und noch keine Liste auf diesem Gerät. Sobald ihr wieder online seid, ist sie da.</p></div>
          : <div className="spinner" aria-label="Lädt" />}
      </main>
    )
  }

  const offen = liste.zeilen.filter((z) => z.status === 'offen')
  const wagen = liste.zeilen.filter((z) => z.status === 'gekauft')
  const da = liste.zeilen.filter((z) => z.status === 'vorhanden')
  const gesamt = liste.zeilen.length
  const fertig = gesamt - offen.length

  // Nach Abteilung gruppieren, eigene Zusätze ohne Abteilung ganz unten.
  // Abgehakte Einträge bleiben durchgestrichen an ihrem Platz, damit nachvollziehbar bleibt, was schon erledigt ist.
  const abteilungen = [...daten.abteilungen.map((a) => ({ id: a.id as string | null, name: a.name, ico: ABTEILUNG_ICO[a.name] ?? '🛍️' })),
    { id: null, name: 'Eigene Zusätze', ico: '✍️' }]
  const bekannt = new Set(daten.abteilungen.map((a) => a.id))
  const gruppen = abteilungen.map((a) => ({
    ...a,
    zeilen: liste.zeilen.filter((z) => (a.id === null ? !z.abteilung_id || !bekannt.has(z.abteilung_id) : z.abteilung_id === a.id))
      .sort((x, y) => name(x).localeCompare(name(y), 'de')),
  })).filter((g) => g.zeilen.length)

  const salatTage = daten.plan.filter((e) => e.beilagensalat && liste.tage.includes(e.datum))
  const eigeneVorrat = new Map(daten.posten.filter((p) => !p.plan_eintrag_id && p.zutat_id).map((p) => [p.zutat_id!, p]))

  // ---------- Aktionen ----------

  function setze(z: Z, status: Status | null) {
    if (navigator.vibrate) navigator.vibrate(12)
    if (z.art === 'plan') aendern({ typ: 'markieren', eintraege: hakenFuer(z, status) })
    else aendern({ typ: 'eigen', posten: { ...z.posten, abgehakt: status !== null, vorhanden: status === 'vorhanden' } })
  }

  function entfernen(p: Posten) { aendern({ typ: 'eigen_loeschen', ids: [p.id] }) }

  function hinzufuegen(ev: FormEvent) {
    ev.preventDefault()
    const text = neu.trim()
    if (!text) return
    const zutat = daten!.zutaten.find((z) => normal(z.name) === normal(text))
    const doppelt = daten!.posten.some((p) => !p.plan_eintrag_id && !p.abgehakt &&
      (zutat ? p.zutat_id === zutat.id : normal(p.freitext ?? '') === normal(text)))
    if (!doppelt) {
      aendern({ typ: 'eigen', posten: {
        id: crypto.randomUUID(), haushalt_id: haushalt!.id, zutat_id: zutat?.id ?? null, freitext: zutat ? null : text,
        plan_eintrag_id: null, quelle: null, rezept_id: null, mengen: {}, abgehakt: false, vorhanden: false,
      } })
    }
    setNeu('')
  }

  function vorratLeer(zutatId: string) {
    const p = eigeneVorrat.get(zutatId)
    if (p) entfernen(p)
    else aendern({ typ: 'eigen', posten: {
      id: crypto.randomUUID(), haushalt_id: haushalt!.id, zutat_id: zutatId, freitext: null,
      plan_eintrag_id: null, quelle: null, rezept_id: null, mengen: {}, abgehakt: false, vorhanden: false,
    } })
  }

  function aufraeumen() {
    const ids = [...wagen, ...da].filter((z): z is EigeneZeile => z.art === 'eigen').map((z) => z.posten.id)
    if (ids.length) aendern({ typ: 'eigen_loeschen', ids })
  }

  const v = VERBINDUNG[verbindung]
  const von = liste.tage[0], bis = liste.tage[liste.tage.length - 1]
  const eigeneErledigt = [...wagen, ...da].some((z) => z.art === 'eigen')

  return (
    <main className="page einkaufseite">
      <header className="kopf" style={{ alignItems: 'flex-start' }}>
        <div>
          <p className="kicker">Einkaufsliste</p>
          <h1>Was brauchen wir?</h1>
          <p className="muted klein" style={{ marginTop: 4 }}>
            Für {wochentag(von)} {alsDatum(von).getDate()}. bis {wochentag(bis)} {alsDatum(bis).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}
            {' · '}{liste.gerichte === 1 ? '1 Gericht' : `${liste.gerichte} Gerichte`}
          </p>
        </div>
        <span className={`netz ${v.klasse}`} title={verbindung === 'live' ? 'Haken erscheinen sofort auf dem anderen Handy' : undefined}>
          <i />{v.text}
        </span>
      </header>

      {(verbindung === 'offline' || wartend > 0) && (
        <div className="offlineband">
          <span aria-hidden>📡</span>
          <p>{verbindung === 'offline' ? 'Kein Netz – ihr könnt trotzdem weiter abhaken.' : 'Wird übertragen …'}
            {wartend > 0 && ` ${wartend === 1 ? '1 Änderung wartet' : `${wartend} Änderungen warten`} und wird automatisch nachgetragen.`}</p>
        </div>
      )}
      {fehler && <div className="error">{fehler}</div>}

      {gesamt > 0 && (
        <div className="strassenfortschritt">
          <Landstrasse erledigt={fertig} gesamt={gesamt} />
          <span className="fortschritt">{offen.length === 0 ? 'Alles erledigt 🎉' : `${fertig} von ${gesamt} erledigt`}</span>
        </div>
      )}

      <form className="hinzu" onSubmit={hinzufuegen}>
        <input className="input" value={neu} onChange={(e) => setNeu(e.target.value)} maxLength={80}
          placeholder="Noch etwas? z. B. Klopapier" aria-label="Eigenen Eintrag hinzufügen" list="einkauf-zutaten" />
        <datalist id="einkauf-zutaten">{daten.zutaten.map((z) => <option key={z.id} value={z.name} />)}</datalist>
        <button className="btn" disabled={!neu.trim()} aria-label="Hinzufügen">＋</button>
      </form>

      {gesamt === 0 && (
        <div className="card center stack leer">
          <Wichtel groesse={130} />
          <h2>Noch nichts zu kaufen</h2>
          <p className="muted">Sobald ihr im Wochenplan Gerichte auswählt, landen die Zutaten hier, passend zur Personenzahl und nach Abteilung sortiert.</p>
          <Link to="/plan" className="btn">📅 Zum Wochenplan</Link>
        </div>
      )}

      {gruppen.map((g) => (
        <section key={g.id ?? 'eigen'} className="card abteilung">
          <h2><span aria-hidden>{g.ico}</span>{g.name}<small>{offenIn(g.zeilen) === 0 ? '✓' : offenIn(g.zeilen)}</small></h2>
          <ul>
            {g.zeilen.map((z) => <ListenZeile key={z.key} z={z} setze={setze} entfernen={entfernen} merke={merkeStelle} mitRezept />)}
          </ul>
        </section>
      ))}

      {offen.length === 0 && gesamt > 0 && (
        <div className="card center stack fertigkarte">
          <AutoZuhause />
          <h2>Alles im Wagen! 🎉</h2>
          <p className="muted">Gut gemacht. Neue Gerichte im Plan erscheinen hier automatisch.</p>
        </div>
      )}

      {liste.vorrat.length > 0 && (
        <details className="card vorratcheck">
          <summary>
            <span className="vc-ico" aria-hidden>🧂</span>
            <span><b>Vorrat prüfen</b><small>Für den Plan braucht ihr auch {liste.vorrat.length} Dinge aus dem Vorrat</small></span>
            <span className="vc-pfeil" aria-hidden>›</span>
          </summary>
          <p className="muted klein">Ist etwas leer? Antippen, dann kommt es auf die Liste.</p>
          <div className="chips">
            {liste.vorrat.map((v) => {
              const an = eigeneVorrat.has(v.zutat.id)
              return (
                <button key={v.zutat.id} type="button" className={`chip vorratchip${an ? ' an' : ''}`} aria-pressed={an}
                  title={`für ${v.wofuer.join(', ')}`} onClick={() => vorratLeer(v.zutat.id)}>
                  {an ? '✓ ' : ''}{v.zutat.name}
                </button>
              )
            })}
          </div>
        </details>
      )}

      {salatTage.length > 0 && (
        <Link to="/mehr/salat" className="salatband">
          <span aria-hidden>🥬</span>
          <span>Beilagensalat an {salatTage.length === 1 ? '1 Tag' : `${salatTage.length} Tagen`} ist mit drauf.<b> Mischung anpassen ›</b></span>
        </Link>
      )}

      {wagen.length > 0 && (
        <section className="erledigt">
          <button type="button" className="erl-kopf" aria-expanded={zeigeWagen} onClick={() => setZeigeWagen(!zeigeWagen)}>
            <AutoSymbol className="klein" /> Im Wagen <small>{wagen.length}</small><span className={`vc-pfeil${zeigeWagen ? ' auf' : ''}`} aria-hidden>›</span>
          </button>
          {zeigeWagen && <ul className="card">{wagen.map((z) => <ListenZeile key={z.key} z={z} setze={setze} entfernen={entfernen} merke={merkeStelle} />)}</ul>}
        </section>
      )}

      {da.length > 0 && (
        <section className="erledigt">
          <button type="button" className="erl-kopf" aria-expanded={zeigeDa} onClick={() => setZeigeDa(!zeigeDa)}>
            <span className="erl-haus" aria-hidden><Haus voll groesse={18} /></span> Haben wir schon <small>{da.length}</small><span className={`vc-pfeil${zeigeDa ? ' auf' : ''}`} aria-hidden>›</span>
          </button>
          {zeigeDa && <ul className="card">{da.map((z) => <ListenZeile key={z.key} z={z} setze={setze} entfernen={entfernen} merke={merkeStelle} />)}</ul>}
        </section>
      )}

      {eigeneErledigt && (
        <button type="button" className="btn ghost block" onClick={aufraeumen}>🧹 Erledigte eigene Einträge entfernen</button>
      )}

      {gesamt > 0 && <p className="muted klein center tipp">Tippen = im Wagen · nochmal tippen = zurück · nach links wischen oder Haus = haben wir schon</p>}
    </main>
  )
}

const name = (z: Z) => (z.art === 'plan' ? z.zutat.name : z.name)
const offenIn = (zeilen: Z[]) => zeilen.filter((z) => z.status === 'offen').length

function ListenZeile({ z, setze, entfernen, merke, mitRezept = false }: {
  z: Z; setze: (z: Z, s: Status | null) => void; entfernen: (p: Posten) => void; merke: () => void
  /** Nur in der offenen Liste führen die Gerichtnamen zum Rezept, in „Im Wagen“ stört das eher. */
  mitRezept?: boolean
}) {
  const [dx, setDx] = useState(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const erledigt = z.status !== 'offen'
  const kannDa = z.art === 'plan' || !!z.zutat

  const touchStart = (e: TouchEvent) => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }
  const touchMove = (e: TouchEvent) => {
    if (!start.current || erledigt || !kannDa) return
    const x = e.touches[0].clientX - start.current.x, y = e.touches[0].clientY - start.current.y
    if (Math.abs(y) > Math.abs(x)) return
    setDx(Math.max(-110, Math.min(0, x)))
  }
  const touchEnd = () => {
    if (dx < -70) setze(z, 'vorhanden')
    setDx(0); start.current = null
  }

  return (
    <li className={`ezeile ${z.status}`}>
      <div className="ez-hinten" aria-hidden><span>🏠 Haben wir</span></div>
      <div className="ez-vorne" style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? 'none' : undefined }}
        onTouchStart={touchStart} onTouchMove={touchMove} onTouchEnd={touchEnd}>
        {/* Die ganze Zeile ist zum Abhaken da, nur die Gerichtnamen führen zum Rezept */}
        <div className="ez-haupt">
          <button type="button" className="ez-tipp" aria-pressed={erledigt} aria-label={name(z)}
            onClick={() => setze(z, erledigt ? null : 'gekauft')} />
          <span className="ez-kreis">{z.status === 'gekauft' ? <Haken /> : z.status === 'vorhanden' ? <Haus voll groesse={15} /> : null}</span>
          <span className="ez-text">
            <b>{name(z)}</b>
            {z.art === 'plan'
              ? <small className={mitRezept && z.herkunft.some((h) => h.rezept_id) ? 'mit-rezept' : undefined}>{z.herkunft.map((h, i) => (
                <Fragment key={h.text}>
                  {i > 0 && ' · '}
                  <span>{mitRezept && h.rezept_id
                    ? <Link className="ez-rezept" onClick={merke}
                      to={`/rezepte/${h.rezept_id}?personen=${h.personen}&zutat=${z.zutat.id}&von=einkauf`}
                      aria-label={`Rezept ${h.text} öffnen`}>{h.text}</Link>
                    : h.text}</span>
                </Fragment>
              ))}{z.teilweise ? ' · Rest' : ''}</small>
              : <small>{z.zutat?.grundvorrat ? 'Vorrat auffüllen' : 'Eigener Eintrag'}</small>}
          </span>
          {z.art === 'plan' && z.anzeige && <span className="ez-menge">{z.teilweise ? 'noch ' : ''}{z.anzeige}</span>}
        </div>
        {z.art === 'plan' && z.status !== 'gekauft' && (
          <button type="button" className={`ez-da${z.status === 'vorhanden' ? ' an' : ''}`} aria-pressed={z.status === 'vorhanden'}
            onClick={() => setze(z, z.status === 'vorhanden' ? null : 'vorhanden')}
            aria-label={`${name(z)}: haben wir schon`}><Haus voll={z.status === 'vorhanden'} /></button>
        )}
        {z.art === 'eigen' && !erledigt && (
          <button type="button" className="ez-da" onClick={() => entfernen(z.posten)} aria-label={`${name(z)} entfernen`}>✕</button>
        )}
      </div>
    </li>
  )
}
