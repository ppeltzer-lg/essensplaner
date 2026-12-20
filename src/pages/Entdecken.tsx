import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Wichtel from '../components/Wichtel'
import { useAuth } from '../lib/auth'
import {
  RICHTUNGEN, SuchFehler, bildAdresse, ladeBestand, ladeEntdeckenKategorien, letztesErgebnis, merkeErgebnis, pruefeFunde, suche,
  type Anzahl, type Auftrag, type EntdeckenKategorie, type Ergebnis, type Richtung,
} from '../lib/entdecken'
import { importiereLink, schonVorhanden, speichereEntwurf } from '../lib/import'
import { dollar, merkeKosten } from '../lib/kosten'
import { ladeRezept, type Rezept } from '../lib/rezepte'
import { stammdatenNeuLaden, useStammdaten } from '../lib/stammdaten'
import { fehlertext } from '../lib/supabase'

const ANZAHL_KEY = 'kuechenwichtel-entdecken-anzahl'

type Holen = { status: 'wartet' | 'laeuft' | 'ok' | 'fehler' | 'doppelt'; text?: string; id?: string }

function seite(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

/** Foto eines Fundes: kommt über unseren Server, solange lädt ein Platzhalter */
function FundBild({ url, name }: { url: string | null; name: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [fertig, setFertig] = useState(!url)
  useEffect(() => {
    if (!url) return
    let weg = false
    let adresse: string | null = null
    bildAdresse(url).then((a) => { adresse = a; if (!weg) { setSrc(a); setFertig(true) } })
    return () => { weg = true; if (adresse) URL.revokeObjectURL(adresse) }
  }, [url])
  if (src) return <img src={src} alt={name} loading="lazy" />
  return <div className={`fundplatzhalter ${fertig ? '' : 'laedt'}`} aria-hidden>{fertig ? '🍽️' : ''}</div>
}

export default function Entdecken() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { haushalt } = useAuth()
  const { daten } = useStammdaten()

  const aehnlichId = params.get('aehnlich')
  const startRichtung = (params.get('richtung') as Richtung | null) ?? 'art'

  const [kategorien, setKategorien] = useState<EntdeckenKategorie[] | null>(null)
  const [vorlage, setVorlage] = useState<Rezept | null>(null)
  const [wahl, setWahl] = useState<string | null>(null) // Kategorie-ID oder 'frei'
  const [wunsch, setWunsch] = useState('')
  const [richtung, setRichtung] = useState<Richtung>(startRichtung)
  const [anzahl, setAnzahl] = useState<Anzahl>(() => (Number(localStorage.getItem(ANZAHL_KEY)) || 5) as Anzahl)

  const [phase, setPhase] = useState<'wahl' | 'sucht' | 'ergebnis' | 'holt' | 'fertig'>('wahl')
  const [status, setStatus] = useState<string[]>([])
  const [fehler, setFehler] = useState('')
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null)
  const [gewaehlt, setGewaehlt] = useState<Set<string>>(new Set())
  const [holen, setHolen] = useState<Map<string, Holen>>(new Map())
  const abbruch = useRef<AbortController | null>(null)

  useEffect(() => { ladeEntdeckenKategorien().then(setKategorien).catch((e) => { setKategorien([]); setFehler(fehlertext(e)) }) }, [])
  useEffect(() => {
    if (!aehnlichId) { setVorlage(null); return }
    ladeRezept(aehnlichId).then(setVorlage).catch((e) => setFehler(fehlertext(e)))
    setPhase('wahl'); setErgebnis(null)
  }, [aehnlichId])
  useEffect(() => { localStorage.setItem(ANZAHL_KEY, String(anzahl)) }, [anzahl])
  useEffect(() => () => abbruch.current?.abort(), [])
  // Beim Suchen nicht einschlafen lassen (sonst reißt die Verbindung ab)
  useEffect(() => {
    if (phase !== 'sucht' && phase !== 'holt') return
    let sperre: { release: () => Promise<void> } | null = null
    const nw = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    nw.wakeLock?.request('screen').then((s) => { sperre = s }).catch(() => {})
    return () => { void sperre?.release().catch(() => {}) }
  }, [phase])

  const katName = useMemo(() => new Map(daten?.kategorien.map((k) => [k.id, k.name]) ?? []), [daten])

  function auftrag(): { auftrag: Auftrag; titel: string } | null {
    if (vorlage) {
      const r = RICHTUNGEN.find((x) => x.id === richtung)!
      return {
        titel: `Mehr wie „${vorlage.name}“ · ${r.titel}`,
        auftrag: {
          art: 'aehnlich', richtung,
          rezept: {
            name: vorlage.name, beschreibung: vorlage.beschreibung ?? '',
            kategorien: vorlage.kategorien.map((k) => katName.get(k) ?? '').filter(Boolean),
            zutaten: vorlage.zutaten.filter((z) => !z.grundvorrat).map((z) => z.name),
          },
        },
      }
    }
    if (wahl === 'frei') return wunsch.trim() ? { titel: `„${wunsch.trim()}“`, auftrag: { art: 'frei', text: wunsch.trim() } } : null
    const k = kategorien?.find((x) => x.id === wahl)
    return k ? { titel: `${k.emoji} ${k.name}`, auftrag: { art: 'kategorie', name: k.name, beschreibung: k.beschreibung } } : null
  }

  async function los() {
    const a = auftrag()
    if (!a || !haushalt) return
    setFehler(''); setStatus([]); setPhase('sucht'); setGewaehlt(new Set()); setHolen(new Map())
    abbruch.current?.abort()
    const ctrl = new AbortController(); abbruch.current = ctrl
    try {
      const bestand = await ladeBestand()
      const { funde, kosten } = await suche({ anzahl, auftrag: a.auftrag, ...bestand },
        (t) => setStatus((s) => (s[s.length - 1] === t ? s : [...s, t])), ctrl.signal)
      merkeKosten(haushalt.id, 'entdecken', kosten, { titel: a.titel, anzahl }).catch(() => {})
      setStatus((s) => [...s, '🔗 Prüft die Links und holt die Fotos …'])
      const { gut, verworfen } = await pruefeFunde(funde, anzahl, bestand)
      const e: Ergebnis = { titel: a.titel, funde: gut, kosten, verworfen, zeit: Date.now() }
      setErgebnis(e); merkeErgebnis(e); setPhase('ergebnis')
      window.scrollTo({ top: 0 })
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
      if (e instanceof SuchFehler && e.kosten && e.kosten.usd > 0) merkeKosten(haushalt.id, 'entdecken', e.kosten, { titel: a.titel, fehler: true }).catch(() => {})
      setFehler(e instanceof SuchFehler ? e.message : fehlertext(e))
      setPhase('wahl')
    }
  }

  function abbrechen() {
    abbruch.current?.abort()
    setPhase(ergebnis ? 'ergebnis' : 'wahl')
  }

  async function holeGewaehlte() {
    if (!ergebnis || !haushalt || !daten) return
    const liste = ergebnis.funde.filter((f) => gewaehlt.has(f.url))
    const stand = new Map<string, Holen>(liste.map((f) => [f.url, { status: 'wartet' }]))
    setHolen(new Map(stand)); setPhase('holt')
    let d = daten
    for (const f of liste) {
      stand.set(f.url, { status: 'laeuft' }); setHolen(new Map(stand))
      try {
        const da = await schonVorhanden(f.url).catch(() => null)
        if (da) { stand.set(f.url, { status: 'doppelt', id: da.id, text: `schon da als „${da.name}“` }); setHolen(new Map(stand)); continue }
        // Englische Seiten (und Seiten ohne lesbares Rezept) liest Claude: übersetzt, rechnet um, ordnet ein
        const e = await importiereLink(f.url, d, f.sprache !== 'de' || !f.geprueft)
        e.schlagworte = [...new Set([...e.schlagworte, 'Entdeckt'])]
        if (!e.bild_url && f.bild_url) e.bild_url = f.bild_url
        const id = await speichereEntwurf(e, haushalt.id, d)
        d = await stammdatenNeuLaden().catch(() => d) // neue Zutaten fürs nächste Rezept kennen
        stand.set(f.url, { status: 'ok', id, text: e.kosten ? `Übersetzt für ${dollar(e.kosten.usd)}` : undefined })
      } catch (e) {
        stand.set(f.url, { status: 'fehler', text: fehlertext(e) })
      }
      setHolen(new Map(stand))
    }
    setPhase('fertig')
  }

  function zuDenEntwuerfen() {
    try {
      const alt = JSON.parse(sessionStorage.getItem('essensplaner-rezeptfilter') ?? '{}')
      sessionStorage.setItem('essensplaner-rezeptfilter', JSON.stringify({ ...alt, entwuerfe: true }))
    } catch { /* egal */ }
    nav('/rezepte')
  }

  function neueSuche() {
    merkeErgebnis(null); setErgebnis(null); setGewaehlt(new Set()); setHolen(new Map()); setPhase('wahl')
    if (aehnlichId) setParams({}, { replace: true })
    window.scrollTo({ top: 0 })
  }

  const kopf = (
    <div className="kopf">
      <div>
        <p className="kicker">✨ Entdecken</p>
        <h1>{phase === 'wahl' ? 'Was darf es sein?' : phase === 'sucht' ? 'Der Wichtel sucht …' : 'Gefunden'}</h1>
      </div>
      <Link to="/rezepte" className="rundknopf flach" aria-label="Zur Sammlung">✕</Link>
    </div>
  )

  // ---------- Suche läuft ----------
  if (phase === 'sucht') {
    return (
      <main className="page">
        {kopf}
        <section className="card center stack suchlauf">
          <Wichtel groesse={120} className="wichtel-sucht" />
          <p className="muted">Claude sucht im Netz nach echten Rezepten, die zu euch passen. Das dauert meist ein bis zwei Minuten.</p>
          <ul className="suchschritte" aria-live="polite">
            {status.slice(-6).map((s, i, l) => <li key={`${i}-${s}`} className={i === l.length - 1 ? 'aktuell' : ''}>{s}</li>)}
          </ul>
          <p className="klein muted">📱 Bitte die App so lange offen lassen.</p>
          <button type="button" className="btn ghost" onClick={abbrechen}>Abbrechen</button>
        </section>
      </main>
    )
  }

  // ---------- Ergebnis, Holen, Fertig ----------
  if (ergebnis && phase !== 'wahl') {
    const holtGerade = phase === 'holt'
    const zahl = gewaehlt.size
    const fertigOk = [...holen.values()].filter((h) => h.status === 'ok').length
    return (
      <main className="page breit">
        {kopf}
        <div className="stack-s">
          <p className="ergebnis-titel"><b>{ergebnis.titel}</b></p>
          <p className="klein muted kostenzeile">
            {ergebnis.funde.length} {ergebnis.funde.length === 1 ? 'Rezept' : 'Rezepte'} · Diese Suche hat <b>{dollar(ergebnis.kosten.usd)}</b> gekostet
            {ergebnis.kosten.suchen > 0 && <> ({ergebnis.kosten.suchen} Websuchen)</>}
          </p>
        </div>

        {ergebnis.funde.length === 0 && (
          <div className="card center stack">
            <span style={{ fontSize: 44 }} aria-hidden>🤷</span>
            <p className="muted">Diesmal war nichts Passendes dabei, das wirklich erreichbar war. Vielleicht mit einem anderen Wunsch?</p>
          </div>
        )}

        {phase === 'fertig' && (
          <section className="card stack fertigkarte">
            <b>{fertigOk > 0 ? `🎉 ${fertigOk === 1 ? '1 Entwurf' : `${fertigOk} Entwürfe`} angelegt` : 'Nichts angelegt'}</b>
            <p className="klein muted">Sie stehen mit dem Schlagwort #Entdeckt in der Sammlung und warten auf eure Prüfung.</p>
            <div className="row">
              {fertigOk > 0 && <button type="button" className="btn" style={{ flex: 1 }} onClick={zuDenEntwuerfen}>📝 Entwürfe ansehen</button>}
              <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={neueSuche}>✨ Neue Suche</button>
            </div>
          </section>
        )}

        <div className="fundgitter">
          {ergebnis.funde.map((f, i) => {
            const an = gewaehlt.has(f.url)
            const h = holen.get(f.url)
            const umschalten = () => {
              if (phase !== 'ergebnis') return
              const n = new Set(gewaehlt); if (an) n.delete(f.url); else n.add(f.url); setGewaehlt(n)
            }
            return (
              <article key={f.url} className={`fundkarte ${an ? 'an' : ''} ${h ? `h-${h.status}` : ''}`} style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
                <button type="button" className="fundwahl" onClick={umschalten} aria-pressed={an} disabled={phase !== 'ergebnis'}
                  aria-label={`${f.name} ${an ? 'abwählen' : 'auswählen'}`}>
                  <div className="bildrahmen">
                    <FundBild url={f.bild_url} name={f.name} />
                    <span className="fundhaken" aria-hidden>{h?.status === 'laeuft' ? '⏳' : h?.status === 'ok' ? '✓' : h?.status === 'fehler' ? '!' : an ? '✓' : ''}</span>
                    {f.sprache !== 'de' && <span className="sprachmarke">🇬🇧 wird übersetzt</span>}
                  </div>
                  <div className="fundinhalt">
                    <b>{f.name}</b>
                    <small className="muted">{[seite(f.url), f.zeit_minuten ? `${f.zeit_minuten} Min.` : ''].filter(Boolean).join(' · ')}</small>
                    {f.beschreibung && <p className="klein">{f.beschreibung}</p>}
                    {f.hauptzutaten.length > 0 && (
                      <div className="chips">{f.hauptzutaten.slice(0, 5).map((z) => <span key={z} className="chip fest klein">{z}</span>)}</div>
                    )}
                    {f.warum && <p className="klein warum">💡 {f.warum}</p>}
                  </div>
                </button>
                <div className="fundfuss">
                  {h?.text && <small className={h.status === 'fehler' ? 'fehlertext' : 'muted'}>{h.text}</small>}
                  {h?.id
                    ? <Link to={`/rezepte/${h.id}`} className="klein">{h.status === 'doppelt' ? 'Ansehen' : 'Entwurf öffnen'} ›</Link>
                    : <a href={f.url} target="_blank" rel="noreferrer" className="klein">Original ansehen ↗</a>}
                </div>
              </article>
            )
          })}
        </div>

        {phase === 'ergebnis' && ergebnis.funde.length > 0 && (
          <div className="auswahlleiste">
            <button type="button" className="btn ghost" onClick={neueSuche} aria-label="Neue Suche">↺ Neu</button>
            <button type="button" className="btn" disabled={!zahl} onClick={holeGewaehlte}>
              {zahl ? `📥 ${zahl} ${zahl === 1 ? 'Entwurf' : 'Entwürfe'} holen` : 'Antippen zum Wählen'}
            </button>
          </div>
        )}
        {holtGerade && <p className="klein muted center">⏳ Die Rezepte werden nacheinander geholt{ergebnis.funde.some((f) => gewaehlt.has(f.url) && f.sprache !== 'de') ? ' und englische übersetzt' : ''}. Bitte die App offen lassen.</p>}
        {phase === 'ergebnis' && ergebnis.funde.length === 0 && <button type="button" className="btn" onClick={neueSuche}>✨ Neue Suche</button>}
      </main>
    )
  }

  // ---------- Auswahl ----------
  const bereit = Boolean(vorlage || (wahl === 'frei' ? wunsch.trim() : wahl && kategorien?.some((k) => k.id === wahl)))
  return (
    <main className="page">
      {kopf}
      {fehler && <div className="error">{fehler}</div>}

      {aehnlichId ? (
        <section className="card stack">
          <h2>🔍 Mehr wie „{vorlage?.name ?? '…'}“</h2>
          <p className="muted klein">Wonach soll der Wichtel suchen?</p>
          <div className="stack-s" role="radiogroup" aria-label="Richtung">
            {RICHTUNGEN.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={richtung === r.id}
                className={`wahlzeile ${richtung === r.id ? 'an' : ''}`} onClick={() => setRichtung(r.id)}>
                <span className="ico" aria-hidden>{r.ico}</span>
                <span><b>{r.titel}</b><small>{r.text}</small></span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="stack-s">
            <h3>Eine Richtung wählen</h3>
            {kategorien === null && <div className="spinner klein" aria-label="Lädt" />}
            {kategorien?.length === 0 && !fehler && (
              <p className="muted klein">Noch keine Kategorien. <Link to="/mehr/entdecken">In den Einstellungen anlegen</Link> oder unten einen Wunsch schreiben.</p>
            )}
            <div className="entdeckkacheln">
              {kategorien?.map((k) => (
                <button key={k.id} type="button" className={`entdeckkachel ${wahl === k.id ? 'an' : ''}`} aria-pressed={wahl === k.id}
                  onClick={() => setWahl(k.id)}>
                  <span className="ico" aria-hidden>{k.emoji || '✨'}</span>
                  <b>{k.name}</b>
                  {k.beschreibung && <small>{k.beschreibung}</small>}
                </button>
              ))}
            </div>
          </section>

          <section className={`card stack-s wunschkarte ${wahl === 'frei' ? 'an' : ''}`}>
            <label htmlFor="wunsch"><b>💭 Oder ein eigener Wunsch</b></label>
            <textarea id="wunsch" className="input" rows={2} maxLength={300} value={wunsch}
              placeholder="z. B. „etwas mit Kürbis“ oder „schnell nach dem Spätdienst“"
              onFocus={() => setWahl('frei')} onChange={(e) => { setWunsch(e.target.value); setWahl('frei') }} />
          </section>
        </>
      )}

      <section className="stack-s">
        <h3>Wie viele Vorschläge?</h3>
        <div className="segmented" role="group" aria-label="Anzahl">
          {([3, 5, 10] as Anzahl[]).map((n) => (
            <button key={n} type="button" aria-pressed={anzahl === n} onClick={() => setAnzahl(n)}>{n}</button>
          ))}
        </div>
        <p className="klein muted">Mehr Vorschläge brauchen mehr Suchen und kosten etwas mehr. Die Kosten seht ihr nach jeder Suche.</p>
      </section>

      <button type="button" className="btn block grossknopf" disabled={!bereit || !haushalt} onClick={los}>✨ Los geht's</button>

      {letztesErgebnis() && (
        <button type="button" className="btn ghost block" onClick={() => { setErgebnis(letztesErgebnis()); setPhase('ergebnis') }}>
          ↩︎ Letztes Ergebnis wieder ansehen
        </button>
      )}
    </main>
  )
}
