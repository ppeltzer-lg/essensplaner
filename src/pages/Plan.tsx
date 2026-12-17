import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import BewertenKarte from '../components/BewertenKarte'
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild'
import { SterneAnzeige } from '../components/Sterne'
import { useFrisch } from '../lib/frisch'
import { ladeWertungen, wertungVon, type Wertung } from '../lib/bewertungen'
import { useAuth } from '../lib/auth'
import {
  SCHICHTEN, STANDARD_PERSONEN, VORAUSWAHL, alsDatum, ladePlan, ladeZuletzt, naechsteTage, plusTage, setzeTag,
  tagName, vorschlaege, wirksam, wochentag, zuletztText, type PlanEintrag, type Schicht, type TagFelder, type Vorschlag,
} from '../lib/plan'
import { AUFWAND, UMFANG, ladeRezepte, normal, zeitText, type Aufwand, type RezeptKurz, type Umfang } from '../lib/rezepte'
import { useStammdaten } from '../lib/stammdaten'
import { fehlertext } from '../lib/supabase'

const PERSONEN = [2, 3, 4]
const SCHICHT_KLASSE: Record<Schicht, string> = { frei: 'fe', frueh: 'fr', spaet: 'sp' }

function Haken({ groesse = 12 }: { groesse?: number }) {
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7" /></svg>
  )
}

export default function Plan() {
  const { haushalt } = useAuth()
  const { daten } = useStammdaten()
  const tage = useMemo(() => naechsteTage(5), [])
  const [params, setParams] = useSearchParams()
  const aktiv = Math.min(4, Math.max(0, Number(params.get('tag') ?? 0) || 0))
  const datum = tage[aktiv]

  const [plan, setPlan] = useState<Map<string, PlanEintrag> | null>(null)
  const [rezepte, setRezepte] = useState<RezeptKurz[] | null>(null)
  const [zuletzt, setZuletzt] = useState<Map<string, string>>(new Map())
  const [wertungen, setWertungen] = useState<Map<string, Wertung>>(new Map())
  const [fehler, setFehler] = useState('')
  const [seeds, setSeeds] = useState<Record<string, number>>({})
  const [richtung, setRichtung] = useState(1)
  const [auswahl, setAuswahl] = useState(false)
  const [frage, setFrage] = useState<{ text: string; ja: () => void } | null>(null)
  const version = useRef<Record<string, number>>({})
  const wisch = useRef<number | null>(null)
  const frisch = useFrisch()

  useEffect(() => {
    Promise.all([ladePlan(plusTage(tage[0], -14), plusTage(tage[4], 15)), ladeRezepte(), ladeZuletzt(), ladeWertungen().catch(() => new Map())])
      .then(([p, r, z, w]) => { setPlan(new Map(p.map((e) => [e.datum, e]))); setRezepte(r); setZuletzt(z); setWertungen(w) })
      .catch((e) => setFehler(fehlertext(e)))
  }, [tage, frisch])

  const katMap = useMemo(() => new Map(daten?.kategorien.map((k) => [k.id, k]) ?? []), [daten])
  const rezeptVon = useMemo(() => new Map(rezepte?.map((r) => [r.id, r]) ?? []), [rezepte])

  /** Ändert einen Tag sofort sichtbar und speichert im Hintergrund */
  const aendern = useCallback(async (d: string, felder: TagFelder): Promise<PlanEintrag | null> => {
    if (!haushalt) return null
    const v = (version.current[d] = (version.current[d] ?? 0) + 1)
    setPlan((p) => {
      const m = new Map(p)
      const alt = m.get(d) ?? {
        id: '', haushalt_id: haushalt.id, datum: d, rezept_id: null, personen: STANDARD_PERSONEN, schicht: null,
        aufwand: null, umfang: null, beilagensalat: false, cheat_day: false, doppelt: false, reste_von: null,
      }
      m.set(d, { ...alt, ...felder })
      return m
    })
    try {
      const neu = await setzeTag(haushalt.id, d, felder)
      if (version.current[d] === v) setPlan((p) => new Map(p).set(d, neu))
      setFehler('')
      return neu
    } catch (e) { setFehler(fehlertext(e)); return null }
  }, [haushalt])

  function geheZu(i: number) {
    if (i < 0 || i > 4 || i === aktiv) return
    setRichtung(i > aktiv ? 1 : -1)
    setParams(i ? { tag: String(i) } : {}, { replace: true })
  }

  const e = plan?.get(datum)
  const w = wirksam(e)
  const vor = VORAUSWAHL[e?.schicht ?? 'keine']

  const liste: Vorschlag[] = useMemo(() => {
    if (!plan || !rezepte || !daten) return []
    return vorschlaege({ datum, eintrag: e, rezepte, plan, fenster: tage, zuletzt, kategorien: katMap, wertungen, seed: seeds[datum] ?? 0 })
    // Nur bei geänderten Tageseinstellungen neu berechnen, nicht bei jeder Auswahl
  }, [datum, e?.schicht, e?.aufwand, e?.umfang, e?.cheat_day, rezepte, daten, seeds[datum], zuletzt, katMap, wertungen, plan === null])

  const gewaehlt = e?.rezept_id ? rezeptVon.get(e.rezept_id) : undefined
  const resteQuelle = e?.reste_von ? [...(plan?.values() ?? [])].find((x) => x.id === e.reste_von) : undefined
  const geplant = tage.filter((d) => plan?.get(d)?.rezept_id).length

  // ---------- Aktionen ----------

  async function waehle(rezeptId: string | null) {
    if (!e && !rezeptId) return
    const neu = e?.rezept_id === rezeptId ? null : rezeptId
    const felder: TagFelder = { rezept_id: neu }
    if (!neu && e?.doppelt) felder.doppelt = false
    const eintrag = await aendern(datum, felder)
    // Doppelportion: der Folgetag bekommt das neue Gericht mit
    const morgen = plusTage(datum, 1), n = plan?.get(morgen)
    if (eintrag && n?.reste_von === eintrag.id) {
      await aendern(morgen, neu && eintrag.doppelt ? { rezept_id: neu } : { rezept_id: null, reste_von: null })
    }
  }

  async function doppeltKochen(an: boolean) {
    if (!e?.rezept_id) return
    const morgen = plusTage(datum, 1), n = plan?.get(morgen)
    if (!an) {
      await aendern(datum, { doppelt: false })
      if (n?.reste_von && n.reste_von === e.id) await aendern(morgen, { rezept_id: null, reste_von: null })
      return
    }
    const los = async () => {
      setFrage(null)
      const quelle = await aendern(datum, { doppelt: true })
      if (quelle) await aendern(morgen, { rezept_id: quelle.rezept_id, reste_von: quelle.id, cheat_day: false })
    }
    const belegt = n?.rezept_id && n.reste_von !== e.id ? rezeptVon.get(n.rezept_id) : undefined
    if (belegt) setFrage({ text: `${tagName(morgen)} ist schon „${belegt.name}“ geplant. Durch die Reste ersetzen?`, ja: los })
    else await los()
  }

  async function resteAufloesen() {
    if (!e) return
    await aendern(datum, { rezept_id: null, reste_von: null })
    if (resteQuelle) await aendern(resteQuelle.datum, { doppelt: false })
  }

  // ---------- Darstellung ----------

  if (fehler && !plan) return <main className="page"><div className="error">{fehler}</div></main>
  if (!plan || !rezepte || !daten) return <div className="spinner" aria-label="Lädt" />

  const hinweis = e?.cheat_day
    ? 'Cheat-Day: Heute zählt nur, worauf ihr Lust habt. Aufwand und Umfang ruhen.'
    : w.angepasst
      ? `Von euch angepasst. Die Vorauswahl${e?.schicht ? ` für ${SCHICHTEN.find((s) => s.id === e.schicht)!.text}` : ''} wäre ${AUFWAND[vor.aufwand].text.toLowerCase()} und ${UMFANG[vor.umfang].toLowerCase()}.`
      : vor.text

  const chip = (an: boolean, extra = '') => `pchip${an ? ' an' : ''}${extra ? ` ${extra}` : ''}`
  const angezeigt = gewaehlt && !liste.some((v) => v.rezept.id === gewaehlt.id)
    ? [{ rezept: gewaehlt, art: 'eigen' as const, gruende: [], hinweise: [], zuletzt: zuletztText(zuletzt.get(gewaehlt.id), datum), sammlung: true }, ...liste]
    : liste

  return (
    <main className="page planseite">
      <header className="kopf" style={{ alignItems: 'flex-start' }}>
        <div>
          <p className="kicker">Wochenplan</p>
          <h1>Was essen wir?</h1>
          <p className="muted klein" style={{ marginTop: 4 }}>
            Die nächsten 5 Tage · {wochentag(tage[0])} {alsDatum(tage[0]).getDate()}. bis {wochentag(tage[4])} {alsDatum(tage[4]).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}
          </p>
        </div>
        <Link to="/plan/kalender" className="kalenderknopf" aria-label="Dienstplan-Kalender öffnen">
          <span aria-hidden>🗓️</span>Dienstplan
        </Link>
      </header>

      <BewertenKarte onBewertet={() => ladeWertungen().then(setWertungen).catch(() => {})} />

      <nav className="tagesleiste" aria-label="Tage">
        {tage.map((d, i) => {
          const x = plan.get(d)
          const pille = x?.cheat_day ? 'Cheat' : x?.schicht ? SCHICHTEN.find((s) => s.id === x.schicht)!.kurz : '–'
          return (
            <button key={d} type="button" className={`tag${i === aktiv ? ' an' : ''}`} onClick={() => geheZu(i)}
              aria-current={i === aktiv ? 'date' : undefined}
              aria-label={`${tagName(d)}, ${pille}${x?.rezept_id ? `, geplant: ${rezeptVon.get(x.rezept_id)?.name ?? ''}` : ', noch offen'}`}>
              <span className="tg-wt">{i === 0 ? 'Heute' : wochentag(d)}</span>
              <span className="tg-nr">{alsDatum(d).getDate()}</span>
              <span className={`pille ${x?.cheat_day ? 'ch' : x?.schicht ? SCHICHT_KLASSE[x.schicht] : 'leer'}`}>{pille}</span>
              {x?.rezept_id && <span className={`tg-haken${x.reste_von ? ' reste' : ''}`}>{x.reste_von ? '♨' : <Haken />}</span>}
            </button>
          )
        })}
      </nav>

      <div className="fortschritt" aria-label={`${geplant} von 5 Tagen geplant`}>
        <span>{geplant === 5 ? 'Alle 5 Tage geplant 🎉' : `${geplant} von 5 Tagen geplant`}</span>
        <div>{tage.map((d) => <i key={d} className={plan.get(d)?.rezept_id ? 'voll' : ''} />)}</div>
      </div>

      {fehler && <div className="error">{fehler}</div>}

      <section key={datum} className={`tageskarte card rein-${richtung > 0 ? 'r' : 'l'}`}
        onTouchStart={(ev) => { wisch.current = ev.touches[0].clientX }}
        onTouchEnd={(ev) => {
          if (wisch.current === null) return
          const dx = ev.changedTouches[0].clientX - wisch.current
          wisch.current = null
          if (Math.abs(dx) > 60) geheZu(aktiv + (dx < 0 ? 1 : -1))
        }}>
        <div className="tk-kopf">
          <button type="button" className="pfeil" onClick={() => geheZu(aktiv - 1)} disabled={aktiv === 0} aria-label="Vorheriger Tag">‹</button>
          <div>
            <h2>{tagName(datum)}{aktiv > 1 ? '' : `, ${wochentag(datum, true)}`}</h2>
            <p className="muted klein">{alsDatum(datum).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} · wischen zum Blättern</p>
          </div>
          <button type="button" className="pfeil" onClick={() => geheZu(aktiv + 1)} disabled={aktiv === 4} aria-label="Nächster Tag">›</button>
        </div>

        <div className="pgruppen">
          <div className="pgruppe breit">
            <span className="plabel">Schicht</span>
            <div role="group" aria-label="Schicht" className="pchips">
              {SCHICHTEN.map((s) => (
                <button key={s.id} type="button" className={chip(e?.schicht === s.id, SCHICHT_KLASSE[s.id])} aria-pressed={e?.schicht === s.id}
                  onClick={() => aendern(datum, e?.schicht === s.id ? { schicht: null, aufwand: null, umfang: null } : { schicht: s.id, aufwand: null, umfang: null })}>
                  {s.text}
                </button>
              ))}
            </div>
          </div>
          <div className="pgruppe breit">
            <span className="plabel">Aufwand</span>
            <div role="group" aria-label="Aufwand" className="pchips">
              {(Object.keys(AUFWAND) as Aufwand[]).map((a) => (
                <button key={a} type="button" className={chip(!e?.cheat_day && w.aufwand === a)} aria-pressed={w.aufwand === a}
                  disabled={e?.cheat_day} onClick={() => aendern(datum, { aufwand: a === vor.aufwand ? null : a })}>
                  {AUFWAND[a].text}
                </button>
              ))}
            </div>
          </div>
          <div className="pgruppe" style={{ flex: '1.6 1 0' }}>
            <span className="plabel">Umfang</span>
            <div role="group" aria-label="Umfang" className="pchips">
              {(Object.keys(UMFANG) as Umfang[]).map((u) => (
                <button key={u} type="button" className={chip(!e?.cheat_day && w.umfang === u)} aria-pressed={w.umfang === u}
                  disabled={e?.cheat_day} onClick={() => aendern(datum, { umfang: u === vor.umfang ? null : u })}>
                  {UMFANG[u]}
                </button>
              ))}
            </div>
          </div>
          <div className="pgruppe" style={{ flex: '1.4 1 0' }}>
            <span className="plabel">Personen</span>
            <div role="group" aria-label="Personen" className="pchips">
              {PERSONEN.map((p) => (
                <button key={p} type="button" className={chip((e?.personen ?? STANDARD_PERSONEN) === p)}
                  aria-pressed={(e?.personen ?? STANDARD_PERSONEN) === p} onClick={() => aendern(datum, { personen: p })}>{p}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="phinweis">
          <span aria-hidden>ⓘ</span>
          <p>{hinweis}</p>
          {w.angepasst && !e?.cheat_day && (
            <button type="button" onClick={() => aendern(datum, { aufwand: null, umfang: null })}>Zurücksetzen</button>
          )}
        </div>

        <div className="pchips">
          <button type="button" className={`ptog${e?.beilagensalat ? ' an' : ''}`} aria-pressed={!!e?.beilagensalat}
            onClick={() => aendern(datum, { beilagensalat: !e?.beilagensalat })}>🥬 Beilagensalat</button>
          <button type="button" className={`ptog${e?.cheat_day ? ' an' : ''}`} aria-pressed={!!e?.cheat_day}
            onClick={() => aendern(datum, { cheat_day: !e?.cheat_day })}>⭐ Cheat-Day</button>
        </div>
      </section>

      {resteQuelle && gewaehlt ? (
        <section className="restekarte card">
          <div className="rk-bild"><RezeptBild pfad={gewaehlt.foto_url} name={gewaehlt.name} emoji={gerichtEmoji(gewaehlt.name)} /></div>
          <div className="stack-s" style={{ flex: 1, minWidth: 0 }}>
            <span className="resteband">♨︎ Reste vom {wochentag(resteQuelle.datum, true)}</span>
            <h3 className="vname">{gewaehlt.name}</h3>
            <p className="muted klein">Heute nur aufwärmen. Die Zutaten werden am Kochtag gleich doppelt eingekauft.</p>
            <div className="row" style={{ flexWrap: 'wrap', marginTop: 4 }}>
              <Link to={`/rezepte/${gewaehlt.id}`} className="btn ghost klein">Rezept</Link>
              <button type="button" className="btn ghost klein" onClick={resteAufloesen}>Doch frisch kochen</button>
            </div>
          </div>
        </section>
      ) : (
        <section className="stack-s" aria-label="Vorschläge">
          <div className="kopf">
            <h2>{e?.rezept_id ? `${tagName(datum)} steht` : `Drei Ideen für ${aktiv < 2 ? tagName(datum).toLowerCase() : tagName(datum)}`}</h2>
            <button type="button" className="mischen" onClick={() => setSeeds({ ...seeds, [datum]: (seeds[datum] ?? 0) + 1 })}>⟳ Neu mischen</button>
          </div>

          {gewaehlt && e && (
            <div className="fertigband">
              <div className="fb-oben">
                <span className="fb-ico"><Haken groesse={16} /></span>
                <p><b>{gewaehlt.name}</b> für {e.personen} {e.personen === 1 ? 'Person' : 'Personen'}{e.beilagensalat ? ' + Beilagensalat' : ''}</p>
                {aktiv < 4 && <button type="button" className="fb-weiter" onClick={() => geheZu(aktiv + 1)}>{wochentag(tage[aktiv + 1])} ›</button>}
              </div>
              <label className="schalter">
                <input type="checkbox" checked={e.doppelt} onChange={(ev) => doppeltKochen(ev.target.checked)} />
                <span className="spur" />
                <span>
                  <b>Doppelt kochen</b>
                  <small className="muted">{e.doppelt ? `${tagName(plusTage(datum, 1))} gibt es die Reste.` : gewaehlt.aufwaermbar ? 'Lässt sich gut aufwärmen. Morgen dann Reste essen.' : 'Morgen die Reste essen.'}</small>
                </span>
              </label>
              <Link to={`/rezepte/${gewaehlt.id}`} className="fb-link">Rezept ansehen →</Link>
            </div>
          )}

          {angezeigt.length === 0 && (
            <div className="card center stack">
              <p className="muted">Noch keine Hauptgerichte in der Sammlung.</p>
              <Link to="/rezepte/neu" className="btn">＋ Rezept anlegen</Link>
            </div>
          )}

          {angezeigt.map((v, i) => {
            const r = v.rezept, an = e?.rezept_id === r.id
            const katNamen = r.kategorien.map((k) => katMap.get(k)?.name ?? '')
            return (
              <button key={r.id} type="button" className={`vorschlag${an ? ' an' : ''}`} aria-pressed={an}
                style={{ animationDelay: `${i * 60}ms` }} onClick={() => waehle(r.id)}>
                <div className="v-bild">
                  <RezeptBild pfad={r.foto_url} name={r.name} emoji={gerichtEmoji(r.name, katNamen, r.mahlzeit)} />
                  {an && <span className="v-haken"><Haken groesse={14} /></span>}
                </div>
                <div className="v-text">
                  {'sammlung' in v ? <span className="v-eigen">📌 Eure Wahl</span>
                    : v.art === 'neu'
                      ? <span className="v-lange">✨ {v.zuletzt === 'noch nie geplant' ? 'Mal was Neues probieren' : 'Braucht noch Sterne'}</span>
                      : v.art === 'lange'
                        ? <span className="v-lange">✨ Lange nicht gegessen</span>
                        : <span className="v-eigen">★ Aus eurer Sammlung</span>}
                  <h3 className="vname">{r.name}</h3>
                  <SterneAnzeige w={wertungVon(wertungen, r.id)} groesse={13} leerText="" />
                  <p className="v-warum">
                    {v.gruende.length ? `Passt: ${v.gruende.join(' · ')}` : e?.cheat_day ? 'Genuss ohne schlechtes Gewissen' : 'Von euch ausgesucht'}
                    {` · ${v.zuletzt}`}
                  </p>
                  {v.hinweise.length > 0 && <p className="v-hinweis">⚠︎ {v.hinweise.join(' · ')}</p>}
                  <div className="v-tags">
                    {r.zeit_minuten && <span>{zeitText(r.zeit_minuten)}</span>}
                    <span>{AUFWAND[r.aufwand].text}</span>
                    <span>{UMFANG[r.umfang]}</span>
                    {r.aufwaermbar && <span>♨︎ aufwärmbar</span>}
                  </div>
                </div>
              </button>
            )
          })}

          <button type="button" className="sammlungknopf" onClick={() => setAuswahl(true)}>📖 Anderes Gericht aus der Sammlung …</button>

        </section>
      )}

      {frage && createPortal(
        <div className="frage card" role="alertdialog" aria-label="Rückfrage">
          <p>{frage.text}</p>
          <div className="row">
            <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setFrage(null)}>Abbrechen</button>
            <button type="button" className="btn" style={{ flex: 1 }} onClick={frage.ja}>Ersetzen</button>
          </div>
        </div>, document.body,
      )}

      {auswahl && (
        <SammlungAuswahl rezepte={rezepte} zuletzt={zuletzt} wertungen={wertungen} datum={datum} gewaehlt={e?.rezept_id ?? null}
          onWahl={(id) => { setAuswahl(false); if (id !== e?.rezept_id) waehle(id) }} onZu={() => setAuswahl(false)} />
      )}
    </main>
  )
}

function SammlungAuswahl({ rezepte, zuletzt, wertungen, datum, gewaehlt, onWahl, onZu }: {
  rezepte: RezeptKurz[]; zuletzt: Map<string, string>; wertungen: Map<string, Wertung>; datum: string; gewaehlt: string | null
  onWahl: (id: string) => void; onZu: () => void
}) {
  const [q, setQ] = useState('')
  const treffer = useMemo(() => {
    const w = normal(q.trim()).split(/\s+/).filter(Boolean)
    return rezepte.filter((r) => r.mahlzeit === 'hauptgericht')
      .filter((r) => { const t = normal([r.name, ...r.schlagworte, ...r.zutaten_namen].join(' ')); return w.every((x) => t.includes(x)) })
  }, [q, rezepte])

  useEffect(() => {
    const esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onZu() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onZu])

  return createPortal(
    <>
      <div className="scrim" onClick={onZu} />
      <section className="sheet" role="dialog" aria-label="Gericht aus der Sammlung wählen">
        <div className="griff" />
        <div className="kopf">
          <h2>Aus der Sammlung</h2>
          <button type="button" className="rundknopf flach" onClick={onZu} aria-label="Schließen">✕</button>
        </div>
        <div className="suche">
          <span aria-hidden>🔎</span>
          <input autoFocus type="search" placeholder="Gericht oder Zutat …" value={q} onChange={(ev) => setQ(ev.target.value)} aria-label="Suchen" />
        </div>
        <ul className="auswahlliste">
          {treffer.map((r) => (
            <li key={r.id}>
              <button type="button" className={r.id === gewaehlt ? 'an' : ''} onClick={() => onWahl(r.id)}>
                <span className="al-bild"><RezeptBild pfad={r.foto_url} name={r.name} emoji={gerichtEmoji(r.name)} /></span>
                <span className="al-text"><b>{r.name}</b><small>{AUFWAND[r.aufwand].text} · {UMFANG[r.umfang]}{r.aufwaermbar ? ' · ♨︎' : ''} · {zuletztText(zuletzt.get(r.id), datum)}</small>
                  <SterneAnzeige w={wertungVon(wertungen, r.id)} groesse={12} leerText="" /></span>
                {r.id === gewaehlt && <span className="al-haken"><Haken /></span>}
              </button>
            </li>
          ))}
          {treffer.length === 0 && <li className="muted center" style={{ padding: 20 }}>Nichts gefunden.</li>}
        </ul>
      </section>
    </>, document.body,
  )
}
