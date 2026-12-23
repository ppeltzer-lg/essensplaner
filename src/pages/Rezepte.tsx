import { useEffect, useLayoutEffect, useMemo, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild'
import { SterneAnzeige } from '../components/Sterne'
import { useAuth } from '../lib/auth'
import { useFrisch } from '../lib/frisch'
import { abstandOben, liesStelle, merkeStelle, vergissStelle } from '../lib/listenstelle'
import { ladeWertungen, wertungVon, type Wertung } from '../lib/bewertungen'
import { AUFWAND, GRUPPEN, MAHLZEITEN, ladeRezepte, normal, zeitText, type Aufwand, type Mahlzeit, type RezeptKurz } from '../lib/rezepte'
import { useStammdaten } from '../lib/stammdaten'
import { fehlertext } from '../lib/supabase'
import Wichtel from '../components/Wichtel'

const FILTER_KEY = 'essensplaner-rezeptfilter'

type Sortierung = 'name' | 'neu'
type Filter = { suche: string; mahlzeit: Mahlzeit | null; aufwand: Aufwand[]; kategorien: string[]; entwuerfe: boolean; sortierung: Sortierung }
const LEER: Filter = { suche: '', mahlzeit: null, aufwand: [], kategorien: [], entwuerfe: false, sortierung: 'name' }

function ladeFilter(): Filter {
  try { return { ...LEER, ...JSON.parse(sessionStorage.getItem(FILTER_KEY) ?? '{}') } }
  catch { return LEER }
}

// Zuletzt gezeigte Liste: beim Zurückkommen sofort da, frisch geladen wird trotzdem
let zuletzt: { haushalt: string; rezepte: RezeptKurz[]; wertungen: Map<string, Wertung> } | null = null

export default function Rezepte() {
  const haushaltId = useAuth().haushalt!.id
  const [gemerkt] = useState(() => (zuletzt?.haushalt === haushaltId ? zuletzt : null))
  const [stelle] = useState(liesStelle)
  const { daten } = useStammdaten()
  const [rezepte, setRezepte] = useState<RezeptKurz[] | null>(gemerkt?.rezepte ?? null)
  const [fehler, setFehler] = useState('')
  const [filter, setFilter] = useState<Filter>(ladeFilter)
  const [panel, setPanel] = useState(false)

  const [wertungen, setWertungen] = useState<Map<string, Wertung>>(gemerkt?.wertungen ?? new Map())

  // Sterne machen Karten höher: erst mit ihnen stimmt die Stelle in der Liste
  const [sterneDa, setSterneDa] = useState(!!gemerkt)

  const frisch = useFrisch()
  useEffect(() => { ladeRezepte().then(setRezepte).catch((e) => setFehler(fehlertext(e))) }, [frisch])
  useEffect(() => { ladeWertungen().then(setWertungen).catch(() => {}).finally(() => setSterneDa(true)) }, [frisch])
  useEffect(() => { sessionStorage.setItem(FILTER_KEY, JSON.stringify(filter)) }, [filter])

  useEffect(() => { if (rezepte) zuletzt = { haushalt: haushaltId, rezepte, wertungen } }, [haushaltId, rezepte, wertungen])

  // Zurück aus einem Rezept: wieder genau dort weitermachen, wo es angetippt wurde
  const bereit = !!rezepte && !!daten && sterneDa
  useLayoutEffect(() => {
    if (!bereit || !stelle) return
    const karte = document.querySelector<HTMLElement>(`[data-rezept="${CSS.escape(stelle.id)}"]`)
    window.scrollTo(0, karte ? abstandOben(karte) - stelle.oben : stelle.y)
    vergissStelle()
  }, [bereit, stelle])

  function oeffne(e: MouseEvent<HTMLElement>, id: string) {
    merkeStelle({ y: window.scrollY, id, oben: abstandOben(e.currentTarget) - window.scrollY })
  }

  const katName = useMemo(() => new Map(daten?.kategorien.map((k) => [k.id, k]) ?? []), [daten])

  const treffer = useMemo(() => {
    if (!rezepte) return []
    const q = normal(filter.suche.trim())
    // Innerhalb einer Gruppe: eine reicht (oder). Zwischen Gruppen: alle müssen passen (und).
    const jeGruppe = new Map<string, Set<string>>()
    for (const id of filter.kategorien) {
      const g = katName.get(id)?.gruppe
      if (g) jeGruppe.set(g, (jeGruppe.get(g) ?? new Set()).add(id))
    }
    const passend = rezepte.filter((r) => {
      if (filter.entwuerfe && !r.entwurf) return false
      if (filter.mahlzeit && r.mahlzeit !== filter.mahlzeit) return false
      if (filter.aufwand.length && !filter.aufwand.includes(r.aufwand)) return false
      for (const ids of jeGruppe.values()) if (!r.kategorien.some((k) => ids.has(k))) return false
      if (!q) return true
      const text = normal([r.name, ...r.schlagworte, ...r.zutaten_namen,
        ...r.kategorien.map((k) => katName.get(k)?.name ?? '')].join(' '))
      return q.split(/\s+/).every((w) => text.includes(w))
    })
    // Geladen wird nach Name; bei gleichem Anlagedatum bleibt es dabei
    return filter.sortierung === 'neu'
      ? passend.sort((a, b) => Date.parse(b.erstellt_am) - Date.parse(a.erstellt_am))
      : passend
  }, [rezepte, filter, katName])

  const anzahlFilter = filter.aufwand.length + filter.kategorien.length
  const entwuerfe = rezepte?.filter((r) => r.entwurf).length ?? 0
  const umschalten = <T,>(liste: T[], x: T) => liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x]

  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">Sammlung</p>
          <h1>Rezepte</h1>
        </div>
        {rezepte && <span className="zaehler">{rezepte.length}</span>}
      </div>

      {rezepte && rezepte.length > 0 && (
        <div className="listenknoepfe">
          <Link to="/rezepte/neu" className="btn">＋ Neues Rezept</Link>
          <Link to="/rezepte/import" className="btn ghost">📥 Aus Link oder Foto</Link>
          <Link to="/werkstatt" className="btn ghost nur-breit">🖥️ Werkstatt</Link>
        </div>
      )}

      {rezepte && (
        <Link to="/rezepte/entdecken" className="entdeckband">
          <span className="ico" aria-hidden>✨</span>
          <span><b>Neue Rezepte entdecken</b><small>Der Wichtel sucht im Netz, was zu euch passt</small></span>
          <span aria-hidden>›</span>
        </Link>
      )}

      <div className="suche">
        <span aria-hidden>🔎</span>
        <input type="search" placeholder="Gericht, Zutat oder Schlagwort …" value={filter.suche}
          onChange={(e) => setFilter({ ...filter, suche: e.target.value })} aria-label="Rezepte durchsuchen" />
        <button type="button" className={`filterknopf ${anzahlFilter ? 'aktiv' : ''}`} onClick={() => setPanel(!panel)}
          aria-expanded={panel} aria-label="Filter">
          ⚙︎{anzahlFilter > 0 && <b>{anzahlFilter}</b>}
        </button>
      </div>

      <div className="reiter" role="group" aria-label="Mahlzeit">
        <button type="button" aria-pressed={!filter.mahlzeit} onClick={() => setFilter({ ...filter, mahlzeit: null })}>Alle</button>
        {MAHLZEITEN.map((m) => (
          <button key={m.id} type="button" aria-pressed={filter.mahlzeit === m.id}
            onClick={() => setFilter({ ...filter, mahlzeit: filter.mahlzeit === m.id ? null : m.id })}>
            <span aria-hidden>{m.ico}</span>{m.mehrzahl}
            {rezepte && <small>{rezepte.filter((r) => r.mahlzeit === m.id).length}</small>}
          </button>
        ))}
      </div>

      <div className="chips scroll" role="group" aria-label="Aufwand">
        {(entwuerfe > 0 || filter.entwuerfe) && (
          <button type="button" className="chip entwurfchip" aria-pressed={filter.entwuerfe}
            onClick={() => setFilter({ ...filter, entwuerfe: !filter.entwuerfe })}>
            📝 {entwuerfe === 1 ? '1 Entwurf' : `${entwuerfe} Entwürfe`} prüfen
          </button>
        )}
        {(Object.keys(AUFWAND) as Aufwand[]).map((a) => (
          <button key={a} type="button" className="chip" aria-pressed={filter.aufwand.includes(a)}
            onClick={() => setFilter({ ...filter, aufwand: umschalten(filter.aufwand, a) })}>
            {AUFWAND[a].ico} {AUFWAND[a].text}
          </button>
        ))}
        {filter.kategorien.map((id) => katName.get(id) && (
          <button key={id} type="button" className="chip" aria-pressed onClick={() =>
            setFilter({ ...filter, kategorien: umschalten(filter.kategorien, id) })}>
            {katName.get(id)!.name} ✕
          </button>
        ))}
      </div>

      {panel && daten && (
        <section className="card stack filterpanel">
          {GRUPPEN.map((g) => (
            <div key={g.id} className="stack-s">
              <h3>{g.ico} {g.text}</h3>
              <div className="chips">
                {daten.kategorien.filter((k) => k.gruppe === g.id).map((k) => (
                  <button key={k.id} type="button" className="chip" aria-pressed={filter.kategorien.includes(k.id)}
                    onClick={() => setFilter({ ...filter, kategorien: umschalten(filter.kategorien, k.id) })}>
                    {k.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="row">
            <button type="button" className="btn ghost" style={{ flex: 1 }}
              onClick={() => setFilter({ ...LEER, sortierung: filter.sortierung })}>Zurücksetzen</button>
            <button type="button" className="btn" style={{ flex: 1 }} onClick={() => setPanel(false)}>
              {treffer.length} anzeigen
            </button>
          </div>
        </section>
      )}

      {fehler && <div className="error">{fehler}</div>}
      {!rezepte && !fehler && <div className="spinner klein" aria-label="Lädt" />}

      {rezepte && rezepte.length === 0 && (
        <div className="card center stack" style={{ padding: '36px 22px' }}>
          <Wichtel groesse={130} />
          <h2>Noch keine Rezepte</h2>
          <p className="muted">Legt euer erstes Lieblingsgericht an – mit Zutaten, Schritten und Foto.</p>
          <Link to="/rezepte/neu" className="btn">＋ Erstes Rezept anlegen</Link>
          <Link to="/rezepte/import" className="btn ghost">📥 Aus Link oder Foto holen</Link>
        </div>
      )}

      {rezepte && rezepte.length > 0 && treffer.length === 0 && (
        <div className="card center stack">
          <span style={{ fontSize: 44 }} aria-hidden>🤷</span>
          <p className="muted">Nichts gefunden. Vielleicht einen Filter weniger?</p>
        </div>
      )}

      {treffer.length > 1 && (
        <div className="sortierzeile">
          <span className="muted klein">{treffer.length} Rezepte</span>
          <div className="segmented klein" role="group" aria-label="Sortierung">
            <button type="button" aria-pressed={filter.sortierung === 'name'} onClick={() => setFilter({ ...filter, sortierung: 'name' })}>A–Z</button>
            <button type="button" aria-pressed={filter.sortierung === 'neu'} onClick={() => setFilter({ ...filter, sortierung: 'neu' })}>Neueste zuerst</button>
          </div>
        </div>
      )}

      <div className={`rezeptgitter ${stelle ? 'ruhig' : ''}`}>
        {treffer.map((r, i) => {
          const kats = r.kategorien.map((k) => katName.get(k)?.name ?? '')
          return (
            <Link key={r.id} to={`/rezepte/${r.id}`} state={{ ausListe: true }} data-rezept={r.id}
              onClick={(e) => oeffne(e, r.id)} className="rezeptkarte" style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
              <div className="bildrahmen">
                <RezeptBild pfad={r.foto_url} name={r.name} emoji={gerichtEmoji(r.name, kats, r.mahlzeit)} />
                <span className={`aufwandpunkt ${r.aufwand}`} title={AUFWAND[r.aufwand].text} />
                {r.entwurf && <span className="entwurfmarke">📝 Entwurf</span>}
              </div>
              <div className="karteninhalt">
                <b>{r.name}</b>
                <small>
                  {[AUFWAND[r.aufwand].text, zeitText(r.zeit_minuten), r.aufwaermbar ? '♨︎ aufwärmbar' : '']
                    .filter(Boolean).join(' · ')}
                </small>
                <SterneAnzeige w={wertungVon(wertungen, r.id)} groesse={12} leerText="" />
              </div>
            </Link>
          )
        })}
      </div>
    </main>
  )
}
