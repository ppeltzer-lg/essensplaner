import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild'
import { useAuth } from '../lib/auth'
import { holeBild, katalogSuche, leseZutatenzeile } from '../lib/import'
import {
  AUFWAND, EINHEITEN, GRUPPEN, MAHLZEITEN, UMFANG, ladeFotoHoch, ladeRezept, loescheFoto, markerArt, markerVon, neueZutatIds,
  normal, setzeEntwurf, speichereRezept, verkleinereFoto, zutatMarker,
  type Aufwand, type Mahlzeit, type RezeptEingabe, type Teil, type Umfang,
} from '../lib/rezepte'
import { stammdatenNeuLaden, useStammdaten } from '../lib/stammdaten'
import { supabase, fehlertext } from '../lib/supabase'

type Zeile = {
  key: string
  zutat_id: string | null
  name: string
  menge: string
  einheit: string
  notiz: string
  abteilung: string
  grundvorrat: boolean
  original: string
  pruefen: boolean
  /** Abteilung/Vorrat einer bekannten Zutat werden geändert (gilt im Katalog für alle Rezepte) */
  katalog: boolean
}

const neueZeile = (): Zeile => ({
  key: crypto.randomUUID(), zutat_id: null, name: '', menge: '', einheit: '', notiz: '', abteilung: '', grundvorrat: false,
  original: '', pruefen: false, katalog: false,
})

function zahl(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  if (/^\d+\/\d+$/.test(t)) { const [a, b] = t.split('/').map(Number); return b ? a / b : null }
  const n = Number(t)
  return Number.isFinite(n) && n > 0 ? n : null
}

const mengeEingabe = (m: number | null) => m === null ? '' : String(Math.round(m * 100) / 100).replace('.', ',')

/** Textblock → Schritte: ein Schritt pro Absatz (Leerzeile), Nummern wie „1.“ fallen weg */
const textZuSchritten = (t: string) =>
  t.split(/\n\s*\n|\n(?=\s*\d+[.)]\s)/).map((x) => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean)

const TEILE: Record<Teil, string> = {
  foto: 'Foto', eckdaten: 'Eckdaten', zutaten: 'Zutaten', schritte: 'Zubereitung', kategorien: 'Kategorien & Schlagworte', quelle: 'Quelle',
}

const SCHRITTE_KEY = 'werkstatt-schritte'

/** Einbettung in die Rezept-Werkstatt am PC */
export type WerkstattAnbindung = {
  id: string | null
  onGespeichert: (id: string, weiter: boolean) => void
  onGeaendert: (geaendert: boolean) => void
}

export default function RezeptFormular({ werkstatt }: { werkstatt?: WerkstattAnbindung }) {
  const params = useParams()
  const id = werkstatt ? werkstatt.id ?? undefined : params.id
  const breit = Boolean(werkstatt)
  const nav = useNavigate()
  const { haushalt } = useAuth()
  const { daten } = useStammdaten()
  // ?teil=zutaten → nur diesen Abschnitt bearbeiten (Stift in der Rezeptansicht)
  const [suche] = useSearchParams()
  const t0 = breit ? null : suche.get('teil')
  const teil: Teil | null = id && t0 && t0 in TEILE ? t0 as Teil : null
  const zeige = (t: Teil) => !teil || teil === t

  const [laedt, setLaedt] = useState(Boolean(id))
  const [name, setName] = useState('')
  const [beschreibung, setBeschreibung] = useState('')
  const [mahlzeit, setMahlzeit] = useState<Mahlzeit>('hauptgericht')
  const [aufwand, setAufwand] = useState<Aufwand>('mittel')
  const [umfang, setUmfang] = useState<Umfang>('vollwertig')
  const [aufwaermbar, setAufwaermbar] = useState(false)
  const [zeit, setZeit] = useState('')
  const [ruhe, setRuhe] = useState('')
  const [portionen, setPortionen] = useState(2)
  const [quelle, setQuelle] = useState('')
  const [zeilen, setZeilen] = useState<Zeile[]>(() => [neueZeile()])
  const [schritte, setSchritte] = useState<string[]>([''])
  const [kategorien, setKategorien] = useState<string[]>([])
  const [schlagworte, setSchlagworte] = useState<string[]>([])
  const [unsicher, setUnsicher] = useState<string[]>([])
  const [entwurf, setEntwurf] = useState(false)
  const [geprueft, setGeprueft] = useState(true)
  const [neuesWort, setNeuesWort] = useState('')
  const [alleWorte, setAlleWorte] = useState<string[]>([])

  // Werkstatt: Schritte als ein Textblock oder einzeln
  const [alsText, setAlsText] = useState(() => breit && localStorage.getItem(SCHRITTE_KEY) !== 'einzeln')
  const [schritteText, setSchritteText] = useState('')

  const [fotoPfad, setFotoPfad] = useState<string | null>(null) // gespeichertes Foto
  const [neuesFoto, setNeuesFoto] = useState<Blob | null>(null)
  const [vorschau, setVorschau] = useState<string | null>(null)
  const [fotoWeg, setFotoWeg] = useState(false)
  const [fotoArbeit, setFotoArbeit] = useState(false)
  const [ziehtBild, setZiehtBild] = useState(false)
  const kamera = useRef<HTMLInputElement>(null)
  const galerie = useRef<HTMLInputElement>(null)
  const formular = useRef<HTMLFormElement>(null)

  // Werkstatt-Tabelle: Fokus nach neuer Zeile, Ziehen zum Umsortieren
  const [fokus, setFokus] = useState<string | null>(null)
  const [ziehe, setZiehe] = useState<string | null>(null)
  const tabelle = useRef<HTMLDivElement>(null)

  const [speichert, setSpeichert] = useState(false)
  const [fehler, setFehler] = useState('')
  const [start, setStart] = useState<string | null>(null)

  // Vorhandenes Rezept laden
  useEffect(() => {
    if (!id) return
    ladeRezept(id).then((r) => {
      if (!r) { setFehler('Rezept nicht gefunden.'); return }
      setName(r.name); setBeschreibung(r.beschreibung ?? ''); setMahlzeit(r.mahlzeit); setAufwand(r.aufwand); setUmfang(r.umfang)
      setAufwaermbar(r.aufwaermbar); setZeit(r.zeit_minuten ? String(r.zeit_minuten) : '')
      setRuhe(r.ruhezeit_minuten ? String(r.ruhezeit_minuten) : ''); setPortionen(r.grundportionen)
      setQuelle(r.quelle ?? ''); setKategorien(r.kategorien); setSchlagworte(r.schlagworte); setFotoPfad(r.foto_url)
      setSchritte(r.schritte.length ? r.schritte : ['']); setSchritteText(r.schritte.join('\n\n'))
      setUnsicher(r.unsicher); setEntwurf(r.entwurf)
      setZeilen(r.zutaten.length ? r.zutaten.map((z, i) => {
        const original = zutatMarker(r.unsicher, i)
        return {
          key: crypto.randomUUID(), zutat_id: z.zutat_id, name: z.name, menge: mengeEingabe(z.menge),
          einheit: z.einheit ?? '', notiz: z.notiz ?? '', abteilung: '', grundvorrat: z.grundvorrat,
          original: original ?? '', pruefen: original !== undefined, katalog: false,
        }
      }) : [neueZeile()])
    }).catch((e) => setFehler(fehlertext(e))).finally(() => setLaedt(false))
  }, [id])

  // Bisher benutzte Schlagworte als Vorschläge
  useEffect(() => {
    supabase.from('rezepte').select('schlagworte').then(({ data }) => {
      const s = new Set<string>()
      data?.forEach((r) => (r.schlagworte as string[]).forEach((w) => s.add(w)))
      setAlleWorte([...s].sort((a, b) => a.localeCompare(b, 'de')))
    })
  }, [])

  useEffect(() => () => { if (vorschau) URL.revokeObjectURL(vorschau) }, [vorschau])

  const katalog = useMemo(() => new Map(daten?.zutaten.map((z) => [normal(z.name), z]) ?? []), [daten])
  const sucheImKatalog = useMemo(() => katalogSuche(daten?.zutaten ?? []), [daten])
  const standardAbteilung = daten?.abteilungen[0]?.name ?? ''
  // Zutaten, die der Import neu angelegt hat: Abteilung und Vorrat dürfen hier noch angepasst werden
  const frischImKatalog = useMemo(() => new Set(neueZutatIds(unsicher)), [unsicher])
  const katalogEintrag = useMemo(() => new Map(daten?.zutaten.map((z) => [z.id, z]) ?? []), [daten])
  const abteilungName = (abteilungId: string | null) => daten?.abteilungen.find((a) => a.id === abteilungId)?.name ?? standardAbteilung

  // ---------- Ungespeicherte Änderungen (Werkstatt) ----------
  const stand = JSON.stringify([
    name, beschreibung, mahlzeit, aufwand, umfang, aufwaermbar, zeit, ruhe, portionen, quelle, kategorien, schlagworte,
    zeilen.map(({ key: _k, pruefen: _p, original: _o, ...z }) => z), schritte.map((s) => s.trim()).filter(Boolean),
    Boolean(neuesFoto), fotoWeg,
  ])
  useEffect(() => { if (!laedt && daten && start === null) setStart(stand) }, [laedt, daten, start, stand])
  const geaendert = start !== null && start !== stand
  const melde = werkstatt?.onGeaendert
  useEffect(() => { melde?.(geaendert) }, [geaendert, melde])

  // Werkstatt: Strg+S speichert, Bild aus der Zwischenablage einfügen
  useEffect(() => {
    if (!breit) return
    const taste = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); formular.current?.requestSubmit() }
    }
    const einfuegen = (e: globalThis.ClipboardEvent) => {
      const bild = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
      if (bild) { e.preventDefault(); void fotoGewaehlt(bild) }
    }
    window.addEventListener('keydown', taste)
    window.addEventListener('paste', einfuegen)
    return () => { window.removeEventListener('keydown', taste); window.removeEventListener('paste', einfuegen) }
  }, [breit])

  useEffect(() => {
    if (!fokus) return
    const feld = document.querySelector<HTMLInputElement>(`[data-zeile="${fokus}"] input.zname`)
    feld?.focus()
    setFokus(null)
  }, [fokus, zeilen])

  function zeileAendern(key: string, teil: Partial<Zeile>) {
    setZeilen((zs) => zs.map((z) => {
      if (z.key !== key) return z
      const n = { ...z, ...teil }
      if ('name' in teil) {
        const treffer = katalog.get(normal(n.name.trim()))
        if ((treffer?.id ?? null) !== z.zutat_id) { n.katalog = false; n.abteilung = '' }
        n.zutat_id = treffer?.id ?? null
        if (treffer) { n.grundvorrat = treffer.grundvorrat; if (!n.einheit && !treffer.grundvorrat) n.einheit = treffer.einheit }
      }
      return n
    }))
  }

  function zeileEinfuegen(nach: string) {
    const neu = neueZeile()
    setZeilen((zs) => { const i = zs.findIndex((z) => z.key === nach); return [...zs.slice(0, i + 1), neu, ...zs.slice(i + 1)] })
    setFokus(neu.key)
  }

  function zeileEntfernen(key: string) {
    setZeilen((zs) => zs.length > 1 ? zs.filter((x) => x.key !== key) : [neueZeile()])
  }

  function verschiebe(key: string, ziel: number) {
    setZeilen((zs) => {
      const i = zs.findIndex((z) => z.key === key)
      if (i < 0 || ziel < 0 || ziel >= zs.length || ziel === i) return zs
      const kopie = [...zs]; const [z] = kopie.splice(i, 1); kopie.splice(ziel, 0, z)
      return kopie
    })
  }

  /** Mehrzeiligen Text (z. B. Zutatenliste von einer Webseite) in einzelne Zeilen aufteilen */
  function zutatenEinfuegen(e: ClipboardEvent<HTMLInputElement>, z: Zeile) {
    const zeilenText = e.clipboardData.getData('text').split(/\r?\n/).map((t) => t.trim()).filter(Boolean)
    if (zeilenText.length < 2) return
    e.preventDefault()
    const neu = zeilenText.map((t): Zeile => {
      const g = leseZutatenzeile(t.replace(/^[-•*]\s*/, ''))
      const k = sucheImKatalog(g.name, g.notiz)
      return {
        ...neueZeile(), name: k?.name ?? g.name, zutat_id: k?.id ?? null, menge: mengeEingabe(g.menge),
        einheit: g.einheit && (EINHEITEN as readonly string[]).includes(g.einheit) ? g.einheit : '',
        notiz: g.notiz, grundvorrat: k?.grundvorrat ?? false,
      }
    })
    setZeilen((zs) => {
      const i = zs.findIndex((x) => x.key === z.key)
      const leer = !z.name.trim() && !z.menge.trim()
      return [...zs.slice(0, leer ? i : i + 1), ...neu, ...zs.slice(i + 1)]
    })
  }

  function tabellenTaste(e: KeyboardEvent<HTMLElement>, z: Zeile, i: number) {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault()
      const feld = e.target as HTMLElement
      // Im Namensfeld weiter zur Menge (Enter wählt dort auch Vorschläge aus), sonst neue Zeile
      if (feld.classList.contains('zname')) {
        feld.closest('tr')?.querySelector<HTMLInputElement>('input.menge')?.focus()
      } else zeileEinfuegen(z.key)
    } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      verschiebe(z.key, i + (e.key === 'ArrowUp' ? -1 : 1))
      requestAnimationFrame(() => (e.target as HTMLElement).focus())
    }
  }

  async function fotoGewaehlt(datei: File | undefined) {
    if (!datei) return
    setFotoArbeit(true); setFehler('')
    try {
      const blob = await verkleinereFoto(datei)
      setNeuesFoto(blob); setFotoWeg(false)
      setVorschau(URL.createObjectURL(blob))
    } catch (e) { setFehler(fehlertext(e)) }
    finally { setFotoArbeit(false) }
  }

  async function bildFallenGelassen(e: DragEvent) {
    e.preventDefault(); setZiehtBild(false)
    const datei = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'))
    if (datei) { void fotoGewaehlt(datei); return }
    // Bild aus einem anderen Browserfenster gezogen: Adresse über unseren Server holen
    const url = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')).split('\n')[0]?.trim()
    if (url && /^https?:\/\//.test(url)) {
      setFotoArbeit(true)
      const f = await holeBild(url)
      setFotoArbeit(false)
      if (f) void fotoGewaehlt(f)
      else setFehler('Dieses Bild ließ sich nicht holen. Speichere es zuerst auf dem PC und zieh dann die Datei hierher.')
    }
  }

  function fotoEntfernen() {
    setNeuesFoto(null); setVorschau(null); setFotoWeg(true)
  }

  function wortHinzu(w: string) {
    const t = w.trim().replace(/^#/, '')
    if (t && !schlagworte.some((s) => normal(s) === normal(t))) setSchlagworte([...schlagworte, t])
    setNeuesWort('')
  }

  function schritteModus(text: boolean) {
    if (text) setSchritteText(schritte.map((s) => s.trim()).filter(Boolean).join('\n\n'))
    else if (!schritte.length) setSchritte([''])
    setAlsText(text)
    localStorage.setItem(SCHRITTE_KEY, text ? 'text' : 'einzeln')
  }

  async function speichern(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!haushalt || speichert) return
    const weiter = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('name') === 'weiter'
    if (!name.trim()) { setFehler('Bitte gib dem Rezept einen Namen.'); return }
    setSpeichert(true); setFehler('')
    let hochgeladen: string | null = null
    try {
      if (neuesFoto) hochgeladen = await ladeFotoHoch(haushalt.id, neuesFoto)
      const foto = hochgeladen ?? (fotoWeg ? null : fotoPfad)
      const eingabe: RezeptEingabe = {
        id: id ?? null, name: name.trim(), beschreibung, foto_url: foto, mahlzeit, aufwand, umfang, aufwaermbar,
        zeit_minuten: zahl(zeit) ? Math.round(zahl(zeit)!) : null,
        ruhezeit_minuten: zahl(ruhe) ? Math.round(zahl(ruhe)!) : null,
        grundportionen: portionen, quelle, kategorien,
        schritte: (alsText ? textZuSchritten(schritteText) : schritte).map((s) => s.trim()).filter(Boolean),
        schlagworte: neuesWort.trim() ? [...schlagworte, neuesWort.trim()] : schlagworte,
        zutaten: zeilen.filter((z) => z.name.trim()).map((z) => ({
          zutat_id: z.zutat_id, name: z.name.trim(), menge: zahl(z.menge), einheit: z.einheit || null, notiz: z.notiz,
          abteilung: z.abteilung || standardAbteilung, grundvorrat: z.grundvorrat,
        })),
      }
      const neueId = await speichereRezept(eingabe)
      if (fotoPfad && fotoPfad !== foto) await loescheFoto(fotoPfad)
      // Abteilung / Vorrat im Katalog nachziehen: bei frisch importierten Zutaten und wo bewusst geändert
      for (const z of zeilen) {
        const k = z.zutat_id ? katalogEintrag.get(z.zutat_id) : undefined
        if (!k || !(frischImKatalog.has(k.id) || z.katalog)) continue
        const abt = daten?.abteilungen.find((a) => a.name === (z.abteilung || abteilungName(k.abteilung_id)))
        if ((abt && abt.id !== k.abteilung_id) || z.grundvorrat !== k.grundvorrat) {
          const { error } = await supabase.from('zutaten').update({ abteilung_id: abt?.id ?? k.abteilung_id, grundvorrat: z.grundvorrat }).eq('id', k.id)
          if (error) throw error
        }
      }
      // Was hier bearbeitet wurde, gilt als geprüft: gelbe Marker dieses Abschnitts verschwinden
      if (id && (unsicher.length || (breit && entwurf && geprueft))) {
        const rest = unsicher.filter((m) => teil ? !markerVon(teil, m) : markerArt(m) === 'hinweis')
        if (breit && entwurf && geprueft) await setzeEntwurf(id, { entwurf: false, unsicher: [] })
        else if (rest.length !== unsicher.length) await setzeEntwurf(id, { unsicher: rest })
      }
      stammdatenNeuLaden().catch(() => {})
      if (werkstatt) { setStart(stand); werkstatt.onGespeichert(neueId, weiter); return }
      nav(`/rezepte/${neueId}`, { replace: true })
    } catch (err) {
      if (hochgeladen) loescheFoto(hochgeladen)
      setFehler(fehlertext(err))
      setSpeichert(false)
    }
  }

  if (laedt || !daten) return <div className="spinner" aria-label="Lädt" />

  const kategorieNamen = daten.kategorien.filter((k) => kategorien.includes(k.id)).map((k) => k.name)
  const zeigeFoto = vorschau || (fotoPfad && !fotoWeg)
  const wortVorschlaege = alleWorte.filter((w) => !schlagworte.includes(w) &&
    (!neuesWort || normal(w).includes(normal(neuesWort)))).slice(0, 8)

  /** Infos zur Zutat aus dem Katalog: bei neuen gleich zum Einstellen, bei bekannten klein und antippbar */
  const katalogZeile = (z: Zeile) => {
    if (!z.name.trim()) return null
    const k = z.zutat_id ? katalogEintrag.get(z.zutat_id) : undefined
    const ausImport = !!k && frischImKatalog.has(k.id)
    const neu = !z.zutat_id || ausImport
    const abteilung = z.abteilung || (k ? abteilungName(k.abteilung_id) : standardAbteilung)
    if (!neu && !z.katalog) {
      return (
        <button type="button" className="katinfo" onClick={() => zeileAendern(z.key, { katalog: true })}
          aria-label={`Abteilung und Vorrat von ${z.name} ändern`}>
          <span>{abteilung}{z.grundvorrat && ' · Vorrat'}</span><span aria-hidden>✏️</span>
        </button>
      )
    }
    return (
      <div className="stack-s">
        <div className="neuezutat">
          {neu && <span className="badge neu">neu</span>}
          <select className="input" value={abteilung} aria-label="Abteilung im Supermarkt"
            onChange={(e) => zeileAendern(z.key, { abteilung: e.target.value })}>
            {daten.abteilungen.map((a) => <option key={a.id}>{a.name}</option>)}
          </select>
          <label className="haken">
            <input type="checkbox" checked={z.grundvorrat} onChange={(e) => zeileAendern(z.key, { grundvorrat: e.target.checked })} />
            Vorrat
          </label>
        </div>
        {!neu && <small className="muted klein">Gilt für „{z.name}“ in allen Rezepten.</small>}
      </div>
    )
  }

  // ---------- Abschnitte ----------

  const fotoAbschnitt = zeige('foto') && (
    <section className={`card stack fotokarte${ziehtBild ? ' ziehtbild' : ''}`}
      onDragOver={breit ? (e) => { e.preventDefault(); setZiehtBild(true) } : undefined}
      onDragLeave={breit ? () => setZiehtBild(false) : undefined}
      onDrop={breit ? bildFallenGelassen : undefined}>
      <div className="fotobuehne">
        <RezeptBild pfad={fotoWeg ? null : fotoPfad} vorschau={vorschau} name={name || 'Rezept'}
          emoji={gerichtEmoji(name, kategorieNamen, mahlzeit)} gross />
        {fotoArbeit && <div className="fotolaedt"><div className="spinner klein" /></div>}
        {ziehtBild && <div className="fotoziel">Bild hier loslassen</div>}
      </div>
      <div className="row">
        {!breit && <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => kamera.current?.click()}>📷 Kamera</button>}
        <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => galerie.current?.click()}>{breit ? '🖼️ Bild wählen' : '🖼️ Galerie'}</button>
        {zeigeFoto && <button type="button" className="btn ghost" onClick={fotoEntfernen} aria-label="Foto entfernen">🗑️</button>}
      </div>
      <input ref={kamera} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => { fotoGewaehlt(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={galerie} type="file" accept="image/*" hidden
        onChange={(e) => { fotoGewaehlt(e.target.files?.[0]); e.target.value = '' }} />
      <p className="muted klein center">{breit
        ? 'Bild hierher ziehen (auch aus dem Browser) oder mit Strg+V einfügen.'
        : 'Foto ist freiwillig – ohne Foto zeigen wir einen gezeichneten Teller.'}</p>
    </section>
  )

  const eckdatenAbschnitt = zeige('eckdaten') && (
    <section className="card stack">
      <div className="field">
        <label htmlFor="name">Name des Gerichts</label>
        <input id="name" className="input" maxLength={120} value={name} onChange={(e) => setName(e.target.value)}
          placeholder="z. B. Hähnchen-Ananas-Curry" required />
      </div>
      <div className="field">
        <label htmlFor="beschr">Kurzbeschreibung <span className="muted">(optional)</span></label>
        <input id="beschr" className="input" value={beschreibung} onChange={(e) => setBeschreibung(e.target.value)}
          placeholder="z. B. fruchtig, mild, Kinder lieben es" />
      </div>

      <div className="field">
        <label>Mahlzeit</label>
        <div className="segmented vier" role="group" aria-label="Mahlzeit">
          {MAHLZEITEN.map((m) => (
            <button key={m.id} type="button" aria-pressed={mahlzeit === m.id} onClick={() => setMahlzeit(m.id)}>
              <span aria-hidden>{m.ico}</span> {m.text}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Aufwand</label>
        <div className="segmented" role="group" aria-label="Aufwand">
          {(Object.keys(AUFWAND) as Aufwand[]).map((a) => (
            <button key={a} type="button" aria-pressed={aufwand === a} onClick={() => setAufwand(a)}>
              {AUFWAND[a].ico} {AUFWAND[a].text}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Umfang</label>
        <div className="segmented" role="group" aria-label="Umfang">
          {(Object.keys(UMFANG) as Umfang[]).map((u) => (
            <button key={u} type="button" aria-pressed={umfang === u} onClick={() => setUmfang(u)}>
              {u === 'leicht' ? '🥗' : '🍛'} {UMFANG[u]}
            </button>
          ))}
        </div>
      </div>

      <label className="schalter">
        <input type="checkbox" checked={aufwaermbar} onChange={(e) => setAufwaermbar(e.target.checked)} />
        <span className="spur" aria-hidden />
        <span><b>Gut aufwärmbar</b><small className="muted">Schmeckt auch am nächsten Tag (Schichtdienst!)</small></span>
      </label>

      <div className="zweispaltig">
        <div className="field">
          <label htmlFor="zeit">Zeit gesamt</label>
          <div className="einheitfeld"><input id="zeit" className="input" inputMode="numeric" value={zeit}
            onChange={(e) => setZeit(e.target.value.replace(/\D/g, ''))} placeholder="30" /><span>Min.</span></div>
        </div>
        <div className="field">
          <label htmlFor="ruhe">Ruhezeit <span className="muted">(opt.)</span></label>
          <div className="einheitfeld"><input id="ruhe" className="input" inputMode="numeric" value={ruhe}
            onChange={(e) => setRuhe(e.target.value.replace(/\D/g, ''))} placeholder="–" /><span>Min.</span></div>
        </div>
      </div>
    </section>
  )

  const portionenStepper = (
    <div className="stepper" role="group" aria-label="Grundportionen">
      <button type="button" onClick={() => setPortionen(Math.max(1, portionen - 1))} aria-label="Weniger">−</button>
      <span>für <b>{portionen}</b></span>
      <button type="button" onClick={() => setPortionen(Math.min(20, portionen + 1))} aria-label="Mehr">＋</button>
    </div>
  )

  const zutatenHandy = (
    <div className="zutateneingabe">
      {zeilen.map((z) => (
        <div key={z.key} data-zeile={z.key} className={`zutatzeile${z.pruefen && !zahl(z.menge) ? ' pruefen' : ''}`}>
          <div className="zz-name">
            <input className="input zname" list="zutatenkatalog" placeholder="Zutat" value={z.name}
              onChange={(e) => zeileAendern(z.key, { name: e.target.value })} onPaste={(e) => zutatenEinfuegen(e, z)} aria-label="Zutat" />
            <button type="button" className="mini" aria-label="Zutat entfernen" onClick={() => zeileEntfernen(z.key)}>✕</button>
          </div>
          <div className="zz-menge">
            <input className="input menge" inputMode="decimal" placeholder="Menge" value={z.menge}
              onChange={(e) => zeileAendern(z.key, { menge: e.target.value })} aria-label="Menge" />
            <select className="input einheit" value={z.einheit} onChange={(e) => zeileAendern(z.key, { einheit: e.target.value })} aria-label="Einheit">
              <option value="">–</option>
              {EINHEITEN.map((e) => <option key={e}>{e}</option>)}
            </select>
            <input className="input notiz" placeholder="Notiz (optional)" value={z.notiz}
              onChange={(e) => zeileAendern(z.key, { notiz: e.target.value })} aria-label="Notiz" />
          </div>
          {z.original && <small className="original" title="So stand es in der Vorlage">„{z.original}“</small>}
          {katalogZeile(z)}
        </div>
      ))}
    </div>
  )

  const zutatenTabelle = (
    <div className="zutattabelle-rahmen" ref={tabelle}>
      <table className="zutattabelle">
        <thead>
          <tr>
            <th aria-label="Reihenfolge" /><th>Zutat</th><th>Menge</th><th>Einheit</th><th>Notiz</th><th>Abteilung</th><th>Vorrat</th><th aria-label="Entfernen" />
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z, i) => {
            const k = z.zutat_id ? katalogEintrag.get(z.zutat_id) : undefined
            const neu = z.name.trim() !== '' && (!z.zutat_id || (!!k && frischImKatalog.has(k.id)))
            const abteilung = z.abteilung || (k ? abteilungName(k.abteilung_id) : standardAbteilung)
            return (
              <tr key={z.key} data-zeile={z.key}
                className={[z.pruefen && !zahl(z.menge) ? 'pruefen' : '', ziehe === z.key ? 'zieht' : ''].join(' ')}
                onDragOver={(e) => { if (!ziehe) return; e.preventDefault(); if (ziehe !== z.key) verschiebe(ziehe, i) }}
                onKeyDown={(e) => tabellenTaste(e, z, i)}>
                <td className="griff" draggable title="Ziehen zum Umsortieren (oder Alt + ↑/↓)"
                  onDragStart={(e) => { setZiehe(z.key); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', z.name) }}
                  onDragEnd={() => setZiehe(null)}>⠿</td>
                <td className="tname">
                  <input className="input zname" list="zutatenkatalog" placeholder={i === 0 ? 'Zutat (Liste einfügen geht auch)' : 'Zutat'} value={z.name}
                    onChange={(e) => zeileAendern(z.key, { name: e.target.value })} onPaste={(e) => zutatenEinfuegen(e, z)} aria-label="Zutat" />
                  {neu && <span className="badge neu">neu</span>}
                  {z.original && <small className="original" title="So stand es in der Vorlage">„{z.original}“</small>}
                </td>
                <td><input className="input menge" inputMode="decimal" value={z.menge} placeholder="–"
                  onChange={(e) => zeileAendern(z.key, { menge: e.target.value })} aria-label="Menge" /></td>
                <td><select className="input einheit" value={z.einheit} onChange={(e) => zeileAendern(z.key, { einheit: e.target.value })} aria-label="Einheit">
                  <option value="">–</option>
                  {EINHEITEN.map((e) => <option key={e}>{e}</option>)}
                </select></td>
                <td><input className="input notiz" value={z.notiz} placeholder=""
                  onChange={(e) => zeileAendern(z.key, { notiz: e.target.value })} aria-label="Notiz" /></td>
                <td><select className={`input abteilung${z.katalog ? ' geaendert' : ''}`} value={abteilung} disabled={!z.name.trim()} aria-label="Abteilung"
                  onChange={(e) => zeileAendern(z.key, { abteilung: e.target.value, katalog: !neu })}>
                  {daten.abteilungen.map((a) => <option key={a.id}>{a.name}</option>)}
                </select></td>
                <td className="center"><input type="checkbox" className="vorrat" checked={z.grundvorrat} disabled={!z.name.trim()} aria-label="Vorrat"
                  onChange={(e) => zeileAendern(z.key, { grundvorrat: e.target.checked, katalog: !neu })} /></td>
                <td><button type="button" className="mini" aria-label="Zutat entfernen" tabIndex={-1} onClick={() => zeileEntfernen(z.key)}>✕</button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )

  const zutatenAbschnitt = zeige('zutaten') && (
    <section className="card stack">
      <div className="kopf">
        <h2>Zutaten</h2>
        {portionenStepper}
      </div>
      <datalist id="zutatenkatalog">
        {daten.zutaten.map((z) => <option key={z.id} value={z.name} />)}
      </datalist>
      {breit ? zutatenTabelle : zutatenHandy}
      <button type="button" className="btn ghost" onClick={() => {
        const neu = neueZeile(); setZeilen([...zeilen, neu]); if (breit) setFokus(neu.key)
      }}>＋ Zutat</button>
      {breit
        ? <p className="muted klein">Tab = nächstes Feld · Enter = neue Zeile · Alt + ↑/↓ oder ⠿ ziehen = umsortieren · mehrzeilige Zutatenliste ins Feld „Zutat“ einfügen = wird aufgeteilt.
          Abteilung und Vorrat gelten für die Zutat in <b>allen</b> Rezepten; „Vorrat“ kommt nicht auf die Einkaufsliste.</p>
        : <p className="muted klein">„Vorrat“ = haben wir immer da (Salz, Öl …), kommt nicht auf die Einkaufsliste. Abteilung antippen zum Ändern.</p>}
    </section>
  )

  const schritteEinzeln = (
    <>
      <ol className="schritteingabe">
        {schritte.map((s, i) => (
          <li key={i}>
            <span className="nr">{i + 1}</span>
            <textarea className="input" rows={3} value={s} placeholder={i === 0 ? 'Erster Schritt …' : 'Nächster Schritt …'}
              onChange={(e) => setSchritte(schritte.map((x, j) => j === i ? e.target.value : x))}
              onPaste={(e) => {
                const teile = textZuSchritten(e.clipboardData.getData('text'))
                if (teile.length > 1 && !s.trim()) {
                  e.preventDefault()
                  setSchritte([...schritte.slice(0, i), ...teile, ...schritte.slice(i + 1)])
                }
              }} aria-label={`Schritt ${i + 1}`} />
            <button type="button" className="mini" aria-label="Schritt entfernen"
              onClick={() => setSchritte(schritte.length > 1 ? schritte.filter((_, j) => j !== i) : [''])}>✕</button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn ghost" onClick={() => setSchritte([...schritte, ''])}>＋ Schritt</button>
    </>
  )

  const schritteAbschnitt = zeige('schritte') && (
    <section className="card stack">
      <div className="kopf">
        <h2>Zubereitung</h2>
        {breit && (
          <div className="segmented klein" role="group" aria-label="Darstellung der Schritte">
            <button type="button" aria-pressed={alsText} onClick={() => schritteModus(true)}>📝 Als Text</button>
            <button type="button" aria-pressed={!alsText} onClick={() => schritteModus(false)}>🔢 Einzeln</button>
          </div>
        )}
      </div>
      {breit && alsText ? (
        <>
          <textarea className="input schrittblock" value={schritteText} aria-label="Zubereitung als Text"
            rows={Math.min(30, Math.max(10, schritteText.split('\n').length + 2))}
            placeholder={'Erster Schritt …\n\nZweiter Schritt …'}
            onChange={(e) => { setSchritteText(e.target.value); setSchritte(textZuSchritten(e.target.value)) }} />
          <p className="muted klein">Ein Schritt pro Absatz – eine <b>Leerzeile</b> trennt die Schritte. Erkannt: {schritte.length} {schritte.length === 1 ? 'Schritt' : 'Schritte'}.</p>
        </>
      ) : (
        <>
          {schritteEinzeln}
          <p className="muted klein">Tipp: Längeren Text mit Leerzeilen einfügen – wird automatisch in Schritte aufgeteilt.</p>
        </>
      )}
    </section>
  )

  const kategorienAbschnitt = zeige('kategorien') && (
    <section className="card stack">
      <h2>Kategorien</h2>
      {GRUPPEN.map((g) => (
        <div key={g.id} className="stack-s">
          <h3>{g.ico} {g.text}</h3>
          <div className="chips">
            {daten.kategorien.filter((k) => k.gruppe === g.id).map((k) => (
              <button key={k.id} type="button" className="chip" aria-pressed={kategorien.includes(k.id)}
                onClick={() => setKategorien(kategorien.includes(k.id) ? kategorien.filter((x) => x !== k.id) : [...kategorien, k.id])}>
                {k.name}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )

  const schlagworteAbschnitt = zeige('kategorien') && (
    <section className="card stack">
      <h2>Schlagworte</h2>
      <p className="muted klein">Frei wählbar: Küche, Anlass, Saison, Persönliches, Gesundheit …</p>
      {schlagworte.length > 0 && (
        <div className="chips">
          {schlagworte.map((w) => (
            <button key={w} type="button" className="chip frei" aria-pressed
              onClick={() => setSchlagworte(schlagworte.filter((x) => x !== w))}>#{w} ✕</button>
          ))}
        </div>
      )}
      <div className="row">
        <input className="input" value={neuesWort} placeholder="z. B. italienisch, Sommer, Lieblingsessen"
          onChange={(e) => setNeuesWort(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); wortHinzu(neuesWort) } }}
          aria-label="Neues Schlagwort" />
        <button type="button" className="btn ghost" onClick={() => wortHinzu(neuesWort)} disabled={!neuesWort.trim()}>＋</button>
      </div>
      {wortVorschlaege.length > 0 && (
        <div className="chips">
          {wortVorschlaege.map((w) => <button key={w} type="button" className="chip leise" onClick={() => wortHinzu(w)}>＋ {w}</button>)}
        </div>
      )}
    </section>
  )

  const quelleAbschnitt = zeige('quelle') && (
    <section className="card stack">
      <div className="field">
        <label htmlFor="quelle">Quelle <span className="muted">(optional)</span></label>
        <input id="quelle" className="input" value={quelle} onChange={(e) => setQuelle(e.target.value)}
          placeholder="Link oder z. B. „Omas Kochbuch, S. 42“" />
      </div>
      {breit && /^https?:\/\//.test(quelle.trim()) && <a className="klein" href={quelle.trim()} target="_blank" rel="noreferrer">↗ Quelle in neuem Tab öffnen</a>}
    </section>
  )

  // ---------- Werkstatt am PC ----------
  if (werkstatt) {
    return (
      <form ref={formular} className="werkstatt-editor" onSubmit={speichern} noValidate>
        <div className="kopf">
          <div>
            <p className="kicker">{id ? 'Bearbeiten' : 'Neues Rezept'}{entwurf && <span className="badge entwurf">Entwurf</span>}</p>
            <h1>{name.trim() || 'Was kochen wir?'}</h1>
          </div>
          {id && <Link to={`/rezepte/${id}`} className="btn ghost klein" target="_blank">↗ Ansicht</Link>}
        </div>
        <div className="we-raster">
          <div className="we-haupt">
            {zutatenAbschnitt}
            {schritteAbschnitt}
          </div>
          <div className="we-seite">
            {fotoAbschnitt}
            {eckdatenAbschnitt}
            {quelleAbschnitt}
            <details className="card we-klapp">
              <summary><h2>Kategorien & Schlagworte</h2><span className="muted klein">{kategorien.length + schlagworte.length} gewählt</span></summary>
              <div className="stack">{kategorienAbschnitt}{schlagworteAbschnitt}</div>
            </details>
          </div>
        </div>
        <div className="speicherleiste we-leiste">
          {fehler && <div className="error">{fehler}</div>}
          <div className="row">
            {entwurf && (
              <label className="haken">
                <input type="checkbox" checked={geprueft} onChange={(e) => setGeprueft(e.target.checked)} />
                Geprüft – kein Entwurf mehr
              </label>
            )}
            <span className="muted klein we-status">{geaendert ? '● Ungespeicherte Änderungen' : '✓ Alles gespeichert'}</span>
            <button className="btn ghost" disabled={speichert || fotoArbeit}>{speichert ? 'Speichert …' : '✓ Speichern'}</button>
            <button className="btn" name="weiter" disabled={speichert || fotoArbeit}>Speichern & nächstes →</button>
          </div>
        </div>
      </form>
    )
  }

  // ---------- Handy ----------
  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">{teil ? `${TEILE[teil]} bearbeiten` : id ? 'Bearbeiten' : 'Neues Rezept'}</p>
          <h1>{name.trim() || (id ? 'Rezept' : 'Was kochen wir?')}</h1>
        </div>
        <Link to={id ? `/rezepte/${id}` : '/rezepte'} className="rundknopf flach" aria-label="Abbrechen">✕</Link>
      </div>

      <form className="stack" onSubmit={speichern} noValidate>
        {fotoAbschnitt}
        {eckdatenAbschnitt}
        {zutatenAbschnitt}
        {schritteAbschnitt}
        {kategorienAbschnitt}
        {schlagworteAbschnitt}
        {quelleAbschnitt}

        {fehler && <div className="error">{fehler}</div>}
        <div className="speicherleiste">
          <button className="btn block" disabled={speichert || fotoArbeit}>{speichert ? 'Speichert …' : teil ? '✓ Übernehmen' : id ? '✓ Änderungen speichern' : '✓ Rezept speichern'}</button>
        </div>
      </form>
    </main>
  )
}
