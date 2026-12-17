import { supabase } from './supabase'
import { naechsteTage, plusTage, wochentag, type PlanEintrag } from './plan'
import { mengeText, type Abteilung, type Zutat } from './rezepte'

// =====================================================================
// Einkaufsliste
//
// Die Liste wird nicht gespeichert, sondern immer frisch aus dem Plan der
// nächsten 5 Tage berechnet. Gespeichert wird nur, was ihr damit macht:
// Haken je Plan-Tag und Zutat, „haben wir schon“, eigene Zusätze.
// So passt die Liste automatisch, wenn ihr ein Gericht tauscht oder die
// Personenzahl ändert, und Abgehaktes bleibt trotzdem erhalten.
// =====================================================================

export const TAGE_AUF_DER_LISTE = 5

export type Quelle = 'rezept' | 'salat'
export type Status = 'gekauft' | 'vorhanden'
export type Mengen = Record<string, number> // Einheit → Menge; '—' = ohne Mengenangabe

export type Posten = {
  id: string
  haushalt_id: string
  zutat_id: string | null
  freitext: string | null
  plan_eintrag_id: string | null
  quelle: Quelle | null
  rezept_id: string | null
  mengen: Mengen
  abgehakt: boolean
  vorhanden: boolean
  erstellt_am?: string
}

export type SalatZutat = { id: string; zutat_id: string; menge: number | null; einheit: string | null; position: number }

type RezeptInfo = {
  id: string; name: string; grundportionen: number
  zutaten: { zutat_id: string; menge: number | null; einheit: string | null }[]
}

export type EinkaufDaten = {
  plan: PlanEintrag[]
  rezepte: RezeptInfo[]
  zutaten: Zutat[]
  abteilungen: Abteilung[]
  salat: SalatZutat[]
  posten: Posten[]
  geladen: number
}

// ---------- Laden ------------------------------------------------------

export async function ladeEinkauf(): Promise<EinkaufDaten> {
  const tage = naechsteTage(TAGE_AUF_DER_LISTE)
  // einen Tag mehr: Reste vom letzten Tag zählen beim Kochtag mit
  const [plan, zutaten, abteilungen, salat, posten] = await Promise.all([
    supabase.from('plan_eintraege').select('*').gte('datum', tage[0]).lte('datum', plusTage(tage[tage.length - 1], 1)).order('datum'),
    supabase.from('zutaten').select('id, name, einheit, abteilung_id, grundvorrat').order('name'),
    supabase.from('abteilungen').select('id, name, reihenfolge').order('reihenfolge'),
    supabase.from('salat_zutaten').select('id, zutat_id, menge, einheit, position').order('position'),
    supabase.from('einkaufsposten')
      .select('id, haushalt_id, zutat_id, freitext, plan_eintrag_id, quelle, rezept_id, mengen, abgehakt, vorhanden, erstellt_am')
      .order('erstellt_am'),
  ])
  for (const r of [plan, zutaten, abteilungen, salat, posten]) if (r.error) throw r.error

  const ids = [...new Set((plan.data as PlanEintrag[]).map((e) => e.rezept_id).filter((x): x is string => !!x))]
  let rezepte: RezeptInfo[] = []
  if (ids.length) {
    const { data, error } = await supabase.from('rezepte')
      .select('id, name, grundportionen, rezept_zutaten(zutat_id, menge, einheit)').in('id', ids)
    if (error) throw error
    rezepte = (data as unknown as (Omit<RezeptInfo, 'zutaten'> & { rezept_zutaten: RezeptInfo['zutaten'] })[])
      .map(({ rezept_zutaten, ...r }) => ({ ...r, zutaten: rezept_zutaten.map((z) => ({ ...z, menge: z.menge === null ? null : Number(z.menge) })) }))
  }
  return {
    plan: plan.data as PlanEintrag[],
    rezepte,
    zutaten: zutaten.data as Zutat[],
    abteilungen: abteilungen.data as Abteilung[],
    salat: (salat.data as SalatZutat[]).map((s) => ({ ...s, menge: s.menge === null ? null : Number(s.menge) })),
    posten: posten.data as Posten[],
    geladen: Date.now(),
  }
}

// ---------- Mengen -----------------------------------------------------

const ZAEHLBAR = new Set(['Stück', 'Bund', 'Dose', 'Glas', 'Packung'])
const OHNE = '—'
const EPS = 1e-6

/** kg → g und l → ml, damit sich Mengen zusammenzählen lassen */
function normiert(menge: number | null, einheit: string | null, standard: string): [string, number] {
  if (menge === null) return [OHNE, 0]
  const e = einheit || standard
  if (e === 'kg') return ['g', menge * 1000]
  if (e === 'l') return ['ml', menge * 1000]
  return [e, menge]
}

function addiere(ziel: Mengen, dazu: Mengen) {
  for (const [e, m] of Object.entries(dazu)) ziel[e] = (ziel[e] ?? 0) + m
}

/** Für die Anzeige: Stückzahlen aufrunden, große Mengen in kg/l */
export function mengenText(m: Mengen): string {
  const teile: string[] = []
  for (const [e, wert] of Object.entries(m)) {
    if (e === OHNE) continue
    if (ZAEHLBAR.has(e)) { teile.push(`${Math.max(1, Math.ceil(wert - EPS))} ${e}`); continue }
    if (e === 'g' && wert >= 1000) { teile.push(`${(Math.round(wert / 100) / 10).toLocaleString('de-DE')} kg`); continue }
    if (e === 'ml' && wert >= 1000) { teile.push(`${(Math.round(wert / 100) / 10).toLocaleString('de-DE')} l`); continue }
    teile.push(`${mengeText(wert)} ${e}`)
  }
  return teile.join(' + ')
}

// ---------- Berechnen --------------------------------------------------

export type Beitrag = {
  plan_eintrag_id: string
  datum: string
  zutat_id: string
  quelle: Quelle
  rezept_id: string | null
  wofuer: string // „Curry“ oder „Salat“
  personen: number // so viele Portionen werden gekocht (inkl. Reste-Tag)
  mengen: Mengen
}

/** Ein Teil der Herkunftszeile, z. B. „Mi Curry“; bei Rezepten mit Sprungziel */
export type HerkunftTeil = { text: string; rezept_id: string | null; personen: number }

export type Zeile = {
  art: 'plan'
  key: string
  zutat: Zutat
  abteilung_id: string | null
  status: 'offen' | Status
  teilweise: boolean
  anzeige: string // was noch zu kaufen ist (oder was gekauft wurde)
  herkunft: HerkunftTeil[] // „Mi Curry · Do Salat“
  beitraege: Beitrag[]
}

export type EigeneZeile = {
  art: 'eigen'
  key: string
  posten: Posten
  name: string
  zutat: Zutat | null
  abteilung_id: string | null
  status: 'offen' | Status
}

export type VorratHinweis = { zutat: Zutat; wofuer: string[] }

export type Liste = {
  tage: string[]
  gerichte: number
  zeilen: (Zeile | EigeneZeile)[]
  vorrat: VorratHinweis[]
}

const hakenKey = (plan: string, zutat: string, quelle: string) => `${plan}|${zutat}|${quelle}`

export function berechneListe(d: EinkaufDaten, tage = naechsteTage(TAGE_AUF_DER_LISTE)): Liste {
  const zutatVon = new Map(d.zutaten.map((z) => [z.id, z]))
  const rezeptVon = new Map(d.rezepte.map((r) => [r.id, r]))
  const resteFuer = new Map(d.plan.filter((e) => e.reste_von).map((e) => [e.reste_von!, e]))
  const imFenster = new Set(tage)

  const beitraege = new Map<string, Beitrag>()
  const vorrat = new Map<string, Set<string>>()
  let gerichte = 0

  const dazu = (e: PlanEintrag, zutatId: string, quelle: Quelle, rezeptId: string | null, wofuer: string,
    menge: number | null, einheit: string | null, faktor: number, personen: number) => {
    const z = zutatVon.get(zutatId)
    if (!z) return
    if (z.grundvorrat) {
      if (!vorrat.has(z.id)) vorrat.set(z.id, new Set())
      vorrat.get(z.id)!.add(wofuer)
      return
    }
    const k = hakenKey(e.id, zutatId, quelle)
    const b = beitraege.get(k) ?? { plan_eintrag_id: e.id, datum: e.datum, zutat_id: zutatId, quelle, rezept_id: rezeptId, wofuer, personen, mengen: {} }
    const [einh, m] = normiert(menge, einheit, z.einheit)
    b.mengen[einh] = (b.mengen[einh] ?? 0) + m * faktor
    beitraege.set(k, b)
  }

  for (const e of d.plan) {
    if (!imFenster.has(e.datum)) continue
    const r = e.rezept_id ? rezeptVon.get(e.rezept_id) : undefined
    // Reste-Tag: eingekauft wird am Kochtag, für beide Tage
    if (r && !e.reste_von) {
      gerichte++
      const reste = e.doppelt ? resteFuer.get(e.id) : undefined
      const personen = e.personen + (e.doppelt ? (reste?.personen ?? e.personen) : 0)
      const faktor = personen / Math.max(1, r.grundportionen)
      for (const z of r.zutaten) dazu(e, z.zutat_id, 'rezept', r.id, kurzName(r.name), z.menge, z.einheit, faktor, personen)
    }
    if (e.beilagensalat) {
      for (const s of d.salat) dazu(e, s.zutat_id, 'salat', null, 'Salat', s.menge, s.einheit, e.personen / 2, e.personen)
    }
  }

  // Haken nachschlagen
  const haken = new Map<string, Posten>()
  for (const p of d.posten) if (p.plan_eintrag_id && p.zutat_id && p.quelle) haken.set(hakenKey(p.plan_eintrag_id, p.zutat_id, p.quelle), p)

  // Nach Zutat zusammenfassen
  const proZutat = new Map<string, Beitrag[]>()
  for (const b of beitraege.values()) proZutat.set(b.zutat_id, [...(proZutat.get(b.zutat_id) ?? []), b])

  const zeilen: (Zeile | EigeneZeile)[] = []
  for (const [zid, bs] of proZutat) {
    const zutat = zutatVon.get(zid)!
    bs.sort((a, b) => a.datum.localeCompare(b.datum))
    const gesamt: Mengen = {}, rest: Mengen = {}
    let offen = false, teilweise = false, alleVorhanden = true
    for (const b of bs) {
      addiere(gesamt, b.mengen)
      const h = haken.get(hakenKey(b.plan_eintrag_id, b.zutat_id, b.quelle))
      const gilt = h && (b.quelle === 'salat' || h.rezept_id === b.rezept_id)
      if (gilt) { teilweise = true; if (!h.vorhanden) alleVorhanden = false }
      for (const [e, m] of Object.entries(b.mengen)) {
        const fehlt = gilt ? (e === OHNE ? (e in h.mengen ? 0 : 1) : Math.max(0, m - (h.mengen[e] ?? 0))) : (e === OHNE ? 1 : m)
        if (fehlt > EPS) { offen = true; if (e !== OHNE) rest[e] = (rest[e] ?? 0) + fehlt }
      }
    }
    const status: Zeile['status'] = offen ? 'offen' : alleVorhanden ? 'vorhanden' : 'gekauft'
    zeilen.push({
      art: 'plan', key: `z-${zid}`, zutat, abteilung_id: zutat.abteilung_id, status,
      teilweise: offen && teilweise,
      anzeige: mengenText(offen ? rest : gesamt),
      herkunft: herkunftText(bs),
      beitraege: bs,
    })
  }

  // Eigene Zusätze und leerer Vorrat
  for (const p of d.posten) {
    if (p.plan_eintrag_id) continue
    const zutat = p.zutat_id ? zutatVon.get(p.zutat_id) ?? null : null
    if (!zutat && !p.freitext) continue
    zeilen.push({
      art: 'eigen', key: `e-${p.id}`, posten: p, zutat, name: p.freitext || zutat!.name,
      abteilung_id: zutat?.abteilung_id ?? null,
      status: p.abgehakt ? (p.vorhanden ? 'vorhanden' : 'gekauft') : 'offen',
    })
  }

  return {
    tage, gerichte, zeilen,
    vorrat: [...vorrat].map(([id, w]) => ({ zutat: zutatVon.get(id)!, wofuer: [...w] }))
      .sort((a, b) => a.zutat.name.localeCompare(b.zutat.name, 'de')),
  }
}

/** „Hähnchen-Ananas-Curry nach Robs Art“ → „Hähnchen-Ananas-Curry“ */
function kurzName(n: string) {
  const k = n.split(/\s+(?:mit|nach|und|à|a la|in)\s+/i)[0]
  return k.length > 26 ? k.slice(0, 24).trimEnd() + '…' : k
}

function herkunftText(bs: Beitrag[]): HerkunftTeil[] {
  const teile: HerkunftTeil[] = []
  for (const b of bs) {
    const text = `${wochentag(b.datum)} ${b.wofuer}`
    if (!teile.some((t) => t.text === text)) teile.push({ text, rezept_id: b.quelle === 'rezept' ? b.rezept_id : null, personen: b.personen })
  }
  return teile
}

// ---------- Änderungen (mit Warteschlange für offline) ----------------

export type HakenEintrag = {
  plan_eintrag_id: string; zutat_id: string; quelle: Quelle; rezept_id: string | null; mengen: Mengen; status: Status | null
}

export type Aenderung =
  | { typ: 'markieren'; eintraege: HakenEintrag[] }
  | { typ: 'eigen'; posten: Posten }
  | { typ: 'eigen_loeschen'; ids: string[] }

export function hakenFuer(z: Zeile, status: Status | null): HakenEintrag[] {
  return z.beitraege.map((b) => ({
    plan_eintrag_id: b.plan_eintrag_id, zutat_id: b.zutat_id, quelle: b.quelle, rezept_id: b.rezept_id, mengen: b.mengen, status,
  }))
}

/** Noch nicht übertragene Änderungen schon mal anzeigen */
export function wendeAn(posten: Posten[], aenderungen: Aenderung[], haushaltId: string): Posten[] {
  let p = posten
  for (const a of aenderungen) {
    if (a.typ === 'markieren') {
      for (const x of a.eintraege) {
        const k = hakenKey(x.plan_eintrag_id, x.zutat_id, x.quelle)
        p = p.filter((q) => !(q.plan_eintrag_id && q.zutat_id && q.quelle && hakenKey(q.plan_eintrag_id, q.zutat_id, q.quelle) === k))
        if (x.status) p = [...p, {
          id: `lokal-${k}`, haushalt_id: haushaltId, zutat_id: x.zutat_id, freitext: null, plan_eintrag_id: x.plan_eintrag_id,
          quelle: x.quelle, rezept_id: x.rezept_id, mengen: x.mengen, abgehakt: true, vorhanden: x.status === 'vorhanden',
        }]
      }
    } else if (a.typ === 'eigen') {
      p = p.some((q) => q.id === a.posten.id) ? p.map((q) => (q.id === a.posten.id ? a.posten : q)) : [...p, a.posten]
    } else {
      p = p.filter((q) => !a.ids.includes(q.id))
    }
  }
  return p
}

export async function uebertrage(a: Aenderung) {
  if (a.typ === 'markieren') {
    const { error } = await supabase.rpc('einkauf_markieren', { p: a.eintraege })
    if (error) throw error
  } else if (a.typ === 'eigen') {
    const { erstellt_am: _e, ...zeile } = a.posten
    const { error } = await supabase.from('einkaufsposten').upsert({ ...zeile, abgehakt_am: zeile.abgehakt ? new Date().toISOString() : null })
    if (error) throw error
  } else {
    const { error } = await supabase.from('einkaufsposten').delete().in('id', a.ids)
    if (error) throw error
  }
}

export function istNetzfehler(e: unknown) {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : String(e)
  return (typeof navigator !== 'undefined' && !navigator.onLine) || /fetch|network|load failed|timeout|offline/i.test(msg)
}

// ---------- Darstellung ------------------------------------------------

export const ABTEILUNG_ICO: Record<string, string> = {
  'Obst & Gemüse': '🥦', 'Brot & Backwaren': '🥖', 'Kühlregal': '🧀', 'Fleisch & Fisch': '🥩',
  'Nudeln, Reis & Getreide': '🍝', 'Konserven & Gläser': '🥫', 'Gewürze & Backzutaten': '🧂', 'Tiefkühl': '🧊',
  'Getränke': '🥤', 'Drogerie & Haushalt': '🧻', 'Sonstiges': '🛍️',
}
