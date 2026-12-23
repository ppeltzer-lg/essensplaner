import { supabase } from './supabase'

// ---------- Feste Listen ----------------------------------------------

export const EINHEITEN = ['g', 'kg', 'ml', 'l', 'Stück', 'EL', 'TL', 'Prise', 'Bund', 'Dose', 'Glas', 'Packung'] as const

export type Aufwand = 'simpel' | 'mittel' | 'aufwaendig'
export type Umfang = 'leicht' | 'vollwertig'
export type Mahlzeit = 'hauptgericht' | 'fruehstueck' | 'snack' | 'getraenk'
export const MAHLZEITEN: { id: Mahlzeit; text: string; mehrzahl: string; ico: string }[] = [
  { id: 'hauptgericht', text: 'Hauptgericht', mehrzahl: 'Hauptgerichte', ico: '🍽️' },
  { id: 'fruehstueck', text: 'Frühstück', mehrzahl: 'Frühstück', ico: '🥣' },
  { id: 'snack', text: 'Snack', mehrzahl: 'Snacks', ico: '🍪' },
  { id: 'getraenk', text: 'Getränk', mehrzahl: 'Getränke', ico: '🥤' },
]
export type Gruppe = 'basis' | 'eiweiss' | 'zubereitung' | 'gerichtsart'

export const AUFWAND: Record<Aufwand, { text: string; ico: string }> = {
  simpel: { text: 'Simpel', ico: '🟢' },
  mittel: { text: 'Mittel', ico: '🟡' },
  aufwaendig: { text: 'Aufwändig', ico: '🔴' },
}
export const UMFANG: Record<Umfang, string> = { leicht: 'Leicht', vollwertig: 'Vollwertig' }

export const GRUPPEN: { id: Gruppe; text: string; ico: string }[] = [
  { id: 'basis', text: 'Basis', ico: '🍚' },
  { id: 'eiweiss', text: 'Eiweißquelle', ico: '🍗' },
  { id: 'zubereitung', text: 'Zubereitung', ico: '🍳' },
  { id: 'gerichtsart', text: 'Gerichtsart', ico: '🍲' },
]

// ---------- Typen ------------------------------------------------------

export type Kategorie = { id: string; gruppe: Gruppe; name: string; reihenfolge: number }
export type Abteilung = { id: string; name: string; reihenfolge: number }
export type Zutat = { id: string; name: string; einheit: string; abteilung_id: string | null; grundvorrat: boolean }

export type RezeptKurz = {
  id: string
  name: string
  foto_url: string | null
  mahlzeit: Mahlzeit
  aufwand: Aufwand
  umfang: Umfang
  aufwaermbar: boolean
  zeit_minuten: number | null
  schlagworte: string[]
  kategorien: string[] // IDs
  zutaten_namen: string[]
  entwurf: boolean
  erstellt_am: string
}

export type RezeptZutat = {
  zutat_id: string
  name: string
  menge: number | null
  einheit: string | null
  notiz: string | null
  grundvorrat: boolean
}

export type Rezept = Omit<RezeptKurz, 'zutaten_namen' | 'erstellt_am'> & {
  beschreibung: string | null
  ruhezeit_minuten: number | null
  grundportionen: number
  schritte: string[]
  quelle: string | null
  zutaten: RezeptZutat[]
  unsicher: string[]
}

// ---------- Laden ------------------------------------------------------

export async function ladeKategorien(): Promise<Kategorie[]> {
  const { data, error } = await supabase.from('kategorien').select('id, gruppe, name, reihenfolge')
    .order('reihenfolge').order('name')
  if (error) throw error
  return data as Kategorie[]
}

export async function ladeAbteilungen(): Promise<Abteilung[]> {
  const { data, error } = await supabase.from('abteilungen').select('id, name, reihenfolge').order('reihenfolge')
  if (error) throw error
  return data
}

export async function ladeZutaten(): Promise<Zutat[]> {
  const { data, error } = await supabase.from('zutaten').select('id, name, einheit, abteilung_id, grundvorrat').order('name')
  if (error) throw error
  return data
}

export async function ladeRezepte(): Promise<RezeptKurz[]> {
  const { data, error } = await supabase.from('rezepte')
    .select('id, name, foto_url, mahlzeit, aufwand, umfang, aufwaermbar, zeit_minuten, schlagworte, entwurf, erstellt_am, rezept_kategorien(kategorie_id), rezept_zutaten(zutaten(name))')
    .order('name')
  if (error) throw error
  return (data as unknown as (RezeptKurz & {
    rezept_kategorien: { kategorie_id: string }[]
    rezept_zutaten: { zutaten: { name: string } | null }[]
  })[]).map(({ rezept_kategorien, rezept_zutaten, ...r }) => ({
    ...r,
    kategorien: rezept_kategorien.map((k) => k.kategorie_id),
    zutaten_namen: rezept_zutaten.map((z) => z.zutaten?.name ?? '').filter(Boolean),
  }))
}

export async function ladeRezept(id: string): Promise<Rezept | null> {
  const { data, error } = await supabase.from('rezepte')
    .select(`id, name, beschreibung, foto_url, mahlzeit, aufwand, umfang, aufwaermbar, zeit_minuten, ruhezeit_minuten,
      grundportionen, schritte, schlagworte, quelle, entwurf, unsicher, rezept_kategorien(kategorie_id),
      rezept_zutaten(menge, einheit, notiz, position, zutaten(id, name, grundvorrat))`)
    .eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  const d = data as unknown as Omit<Rezept, 'kategorien' | 'zutaten'> & {
    rezept_kategorien: { kategorie_id: string }[]
    rezept_zutaten: { menge: number | null; einheit: string | null; notiz: string | null; position: number;
      zutaten: { id: string; name: string; grundvorrat: boolean } }[]
  }
  const { rezept_kategorien, rezept_zutaten, ...rest } = d
  return {
    ...rest,
    kategorien: rezept_kategorien.map((k) => k.kategorie_id),
    zutaten: [...rezept_zutaten].sort((a, b) => a.position - b.position).map((z) => ({
      zutat_id: z.zutaten.id, name: z.zutaten.name, grundvorrat: z.zutaten.grundvorrat,
      menge: z.menge === null ? null : Number(z.menge), einheit: z.einheit, notiz: z.notiz,
    })),
  }
}

// ---------- Speichern --------------------------------------------------

export type ZutatEingabe = {
  zutat_id: string | null
  name: string
  menge: number | null
  einheit: string | null
  notiz: string
  abteilung?: string
  grundvorrat?: boolean
}

export type RezeptEingabe = {
  id: string | null
  name: string
  beschreibung: string
  foto_url: string | null
  mahlzeit: Mahlzeit
  aufwand: Aufwand
  umfang: Umfang
  aufwaermbar: boolean
  zeit_minuten: number | null
  ruhezeit_minuten: number | null
  grundportionen: number
  quelle: string
  schritte: string[]
  schlagworte: string[]
  kategorien: string[]
  zutaten: ZutatEingabe[]
}

export async function speichereRezept(r: RezeptEingabe): Promise<string> {
  const { data, error } = await supabase.rpc('rezept_speichern', { p: r })
  if (error) throw error
  return data as string
}

export async function loescheRezept(id: string, foto: string | null, neueZutaten: string[] = []) {
  const { error } = await supabase.from('rezepte').delete().eq('id', id)
  if (error) throw error
  if (foto) await supabase.storage.from('rezeptfotos').remove([foto])
  // Beim Verwerfen eines Entwurfs: frisch angelegte Zutaten wieder aus dem Katalog nehmen,
  // sofern kein anderes Rezept sie benutzt
  for (const z of neueZutaten) {
    const { count } = await supabase.from('rezept_zutaten').select('rezept_id', { count: 'exact', head: true }).eq('zutat_id', z)
    if (count === 0) await supabase.from('zutaten').delete().eq('id', z)
  }
}

/** Ein geladenes Rezept wieder in die Form bringen, die rezept_speichern erwartet */
export function alsEingabe(r: Rezept): RezeptEingabe {
  return {
    id: r.id, name: r.name, beschreibung: r.beschreibung ?? '', foto_url: r.foto_url, mahlzeit: r.mahlzeit, aufwand: r.aufwand,
    umfang: r.umfang, aufwaermbar: r.aufwaermbar, zeit_minuten: r.zeit_minuten, ruhezeit_minuten: r.ruhezeit_minuten,
    grundportionen: r.grundportionen, quelle: r.quelle ?? '', schritte: r.schritte, schlagworte: r.schlagworte,
    kategorien: r.kategorien,
    zutaten: r.zutaten.map((z) => ({ zutat_id: z.zutat_id, name: z.name, menge: z.menge, einheit: z.einheit, notiz: z.notiz ?? '' })),
  }
}

// ---------- Entwürfe ---------------------------------------------------

/** Abschnitte der Rezeptansicht, die man einzeln bearbeiten kann */
export type Teil = 'foto' | 'eckdaten' | 'zutaten' | 'schritte' | 'kategorien' | 'quelle'

/** Welche Unsicher-Marker gehören zu welchem Abschnitt? */
export function markerVon(teil: Teil, m: string): boolean {
  const k = markerArt(m)
  switch (teil) {
    case 'eckdaten': return ['mahlzeit', 'aufwand', 'umfang', 'aufwaermbar', 'zeit'].includes(k)
    case 'zutaten': return k === 'portionen' || k === 'zutat' || k === 'neu'
    case 'schritte': return k === 'schritte'
    case 'kategorien': return k === 'kategorien'
    default: return false
  }
}

/** „zutat:3|200g Mehl“ → zutat */
export const markerArt = (m: string) => m.split(/[:|]/, 1)[0]

/** Marker für Zutat an Position i (0-basiert): undefined = nicht markiert, sonst Originalzeile ('' wenn keine) */
export function zutatMarker(unsicher: string[], i: number): string | undefined {
  for (const m of unsicher) {
    const t = /^zutat:(\d+)(?:\|(.*))?$/s.exec(m)
    if (t && Number(t[1]) === i) return t[2] ?? ''
  }
  return undefined
}

export const neueZutatIds = (unsicher: string[]) => unsicher.filter((m) => m.startsWith('neu:')).map((m) => m.slice(4))

export async function setzeEntwurf(id: string, werte: { entwurf?: boolean; unsicher?: string[] }) {
  const { error } = await supabase.from('rezepte').update(werte).eq('id', id)
  if (error) throw error
}

// ---------- Fotos ------------------------------------------------------

const urlCache = new Map<string, { url: string; bis: number }>()

/** Holt (zwischengespeicherte) Anzeige-Adressen für private Fotos */
export async function fotoAdressen(pfade: string[]): Promise<Record<string, string>> {
  const jetzt = Date.now()
  const fehlend = [...new Set(pfade)].filter((p) => ((urlCache.get(p)?.bis ?? 0) <= jetzt))
  if (fehlend.length) {
    const { data } = await supabase.storage.from('rezeptfotos').createSignedUrls(fehlend, 60 * 60 * 24)
    for (const d of data ?? []) {
      if (d.signedUrl && d.path) urlCache.set(d.path, { url: d.signedUrl, bis: jetzt + 1000 * 60 * 60 * 23 })
    }
  }
  const aus: Record<string, string> = {}
  for (const p of pfade) { const c = urlCache.get(p); if (c) aus[p] = c.url }
  return aus
}

/** Verkleinert ein Bild im Browser auf höchstens ~200 KB (JPEG) */
export async function verkleinereFoto(datei: File, maxKante = 1280, zielBytes = 200_000): Promise<Blob> {
  const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' } as ImageBitmapOptions)
  let kante = maxKante
  for (let versuch = 0; versuch < 6; versuch++) {
    const f = Math.min(1, kante / Math.max(bild.width, bild.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f)
    c.getContext('2d')!.drawImage(bild, 0, 0, c.width, c.height)
    for (const q of [0.82, 0.72, 0.62]) {
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', q))
      if (blob && blob.size <= zielBytes) return blob
    }
    kante = Math.round(kante * 0.8)
  }
  throw new Error('Das Foto ließ sich nicht verkleinern.')
}

export async function ladeFotoHoch(haushaltId: string, blob: Blob): Promise<string> {
  const pfad = `${haushaltId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('rezeptfotos').upload(pfad, blob, { contentType: 'image/jpeg', upsert: false })
  if (error) throw error
  return pfad
}

export async function loescheFoto(pfad: string) {
  await supabase.storage.from('rezeptfotos').remove([pfad])
}

// ---------- Hilfen -----------------------------------------------------

export function zeitText(min: number | null): string {
  if (!min) return ''
  if (min < 60) return `${min} Min.`
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h} Std. ${m} Min.` : `${h} Std.`
}

/** Menge hübsch darstellen: 0.5 → ½, 1.25 → 1¼, 333.33 → 333 */
export function mengeText(m: number | null): string {
  if (m === null) return ''
  const brueche: [number, string][] = [[0.25, '¼'], [0.333, '⅓'], [0.5, '½'], [0.667, '⅔'], [0.75, '¾']]
  if (m < 10) {
    const ganz = Math.floor(m), rest = m - ganz
    if (rest < 0.05) return String(ganz)
    for (const [w, z] of brueche) if (Math.abs(rest - w) < 0.04) return (ganz ? String(ganz) : '') + z
    return m.toLocaleString('de-DE', { maximumFractionDigits: 1 })
  }
  if (m < 100) return String(Math.round(m))
  return String(Math.round(m / 5) * 5)
}

export function normal(s: string) {
  return s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[̀-ͯ]/g, '')
}

// ---------- Rezeptliste als Text (zum Einfügen in einen Chat mit Claude) ----------

/** Quelle knapp: Links ohne https://www. und Abfrage-Teil, sonst Text gekürzt */
function kurzeQuelle(q: string | null): string {
  const t = (q ?? '').trim()
  if (!t) return ''
  try {
    const u = new URL(t)
    return (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, '')
  } catch {
    return t.length > 60 ? t.slice(0, 57) + '…' : t
  }
}

/** Ganze Sammlung als kompakter Text: pro Mahlzeit-Art eine Liste mit Name | Kategorien | Quelle */
export async function rezeptlisteAlsText(): Promise<{ text: string; anzahl: number }> {
  const [{ data, error }, kategorien] = await Promise.all([
    supabase.from('rezepte').select('name, mahlzeit, quelle, entwurf, rezept_kategorien(kategorie_id)').order('name'),
    ladeKategorien(),
  ])
  if (error) throw error
  const rezepte = data as unknown as { name: string; mahlzeit: Mahlzeit; quelle: string | null; entwurf: boolean; rezept_kategorien: { kategorie_id: string }[] }[]
  const gruppenFolge = GRUPPEN.map((g) => g.id)
  const kat = new Map(kategorien.map((k) => [k.id, k]))
  const heute = new Date().toLocaleDateString('de-DE')
  const zeilen = [
    `Unsere Rezeptsammlung im Küchenwichtel (${rezepte.length} Rezepte, Stand ${heute}).`,
    'Bitte keine dieser Gerichte erneut vorschlagen – auch keine sehr ähnlichen Varianten.',
    'Format: Name | feste Kategorien | Quelle   (📝 = Entwurf, noch nicht geprüft)',
  ]
  for (const m of MAHLZEITEN) {
    const teil = rezepte.filter((r) => r.mahlzeit === m.id)
    if (!teil.length) continue
    zeilen.push('', `## ${m.mehrzahl} (${teil.length})`)
    for (const r of teil) {
      const k = r.rezept_kategorien.map((x) => kat.get(x.kategorie_id)).filter((x): x is Kategorie => !!x)
        .sort((a, b) => gruppenFolge.indexOf(a.gruppe) - gruppenFolge.indexOf(b.gruppe) || a.reihenfolge - b.reihenfolge)
        .map((x) => x.name).join(', ')
      zeilen.push(['- ' + (r.entwurf ? '📝 ' : '') + r.name, k || '–', kurzeQuelle(r.quelle) || '–'].join(' | '))
    }
  }
  return { text: zeilen.join('\n'), anzahl: rezepte.length }
}
