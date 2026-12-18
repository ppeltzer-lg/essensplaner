import { supabase } from './supabase'
import type { Aufwand, Kategorie, RezeptKurz, Umfang } from './rezepte'
import { NEULING_BIS, START_WERT, wertungVon, type Wertung } from './bewertungen'

// ---------- Typen ------------------------------------------------------

export type Schicht = 'frei' | 'frueh' | 'spaet'

export type PlanEintrag = {
  id: string
  haushalt_id: string
  datum: string // JJJJ-MM-TT
  rezept_id: string | null
  personen: number
  schicht: Schicht | null
  aufwand: Aufwand | null // null = Vorauswahl der Schicht
  umfang: Umfang | null
  beilagensalat: boolean
  cheat_day: boolean
  doppelt: boolean
  reste_von: string | null
}

export type TagFelder = Partial<Omit<PlanEintrag, 'id' | 'haushalt_id' | 'datum'>>

export const SCHICHTEN: { id: Schicht; text: string; kurz: string }[] = [
  { id: 'frei', text: 'Frei', kurz: 'Frei' },
  { id: 'frueh', text: 'Früh', kurz: 'Früh' },
  { id: 'spaet', text: 'Spät', kurz: 'Spät' },
]

/** Vorauswahl je Schicht – jederzeit überstimmbar */
export const VORAUSWAHL: Record<Schicht | 'keine', { aufwand: Aufwand; umfang: Umfang; text: string }> = {
  frei: { aufwand: 'aufwaendig', umfang: 'vollwertig', text: 'Freier Tag: Zeit zum Kochen. Vorauswahl aufwändig und vollwertig.' },
  frueh: { aufwand: 'mittel', umfang: 'vollwertig', text: 'Frühdienst: abends ist Zeit. Vorauswahl mittel und vollwertig.' },
  spaet: { aufwand: 'simpel', umfang: 'vollwertig', text: 'Spätdienst: Simples und Aufwärmbares kommt nach oben.' },
  keine: { aufwand: 'mittel', umfang: 'vollwertig', text: 'Noch keine Schicht eingetragen. Vorauswahl mittel und vollwertig.' },
}

export const STANDARD_PERSONEN = 2

// ---------- Datum ------------------------------------------------------

export function isoDatum(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0'), t = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${t}`
}
export function alsDatum(iso: string): Date {
  const [j, m, t] = iso.split('-').map(Number)
  return new Date(j, m - 1, t, 12)
}
export function plusTage(iso: string, n: number): string {
  const d = alsDatum(iso); d.setDate(d.getDate() + n); return isoDatum(d)
}
export function tageZwischen(a: string, b: string): number {
  return Math.round((alsDatum(b).getTime() - alsDatum(a).getTime()) / 86_400_000)
}
export const heuteIso = () => isoDatum(new Date())

/** Die nächsten n Tage ab heute */
export function naechsteTage(n = 5): string[] {
  const h = heuteIso()
  return Array.from({ length: n }, (_, i) => plusTage(h, i))
}

export function wochentag(iso: string, lang = false) {
  return alsDatum(iso).toLocaleDateString('de-DE', { weekday: lang ? 'long' : 'short' }).replace('.', '')
}
export function tagName(iso: string): string {
  const d = tageZwischen(heuteIso(), iso)
  if (d === 0) return 'Heute'
  if (d === 1) return 'Morgen'
  return wochentag(iso, true)
}

// ---------- Laden & Speichern ------------------------------------------

export async function ladePlan(von: string, bis: string): Promise<PlanEintrag[]> {
  const { data, error } = await supabase.from('plan_eintraege').select('*')
    .gte('datum', von).lte('datum', bis).order('datum')
  if (error) throw error
  return data as PlanEintrag[]
}

/** Wann gab es welches Gericht zuletzt (vor heute)? */
export async function ladeZuletzt(): Promise<Map<string, string>> {
  const { data, error } = await supabase.from('plan_eintraege').select('rezept_id, datum')
    .not('rezept_id', 'is', null).lt('datum', heuteIso()).order('datum', { ascending: false }).limit(2000)
  if (error) throw error
  const m = new Map<string, string>()
  for (const r of data as { rezept_id: string; datum: string }[]) if (!m.has(r.rezept_id)) m.set(r.rezept_id, r.datum)
  return m
}

/** Legt den Tag an oder ändert nur die übergebenen Felder */
export async function setzeTag(haushaltId: string, datum: string, felder: TagFelder): Promise<PlanEintrag> {
  const { data, error } = await supabase.from('plan_eintraege')
    .upsert({ haushalt_id: haushaltId, datum, ...felder }, { onConflict: 'haushalt_id,datum' })
    .select('*').single()
  if (error) throw error
  return data as PlanEintrag
}

export async function aendereEintrag(id: string, felder: TagFelder): Promise<PlanEintrag> {
  const { data, error } = await supabase.from('plan_eintraege').update(felder).eq('id', id).select('*').single()
  if (error) throw error
  return data as PlanEintrag
}

// ---------- Vorschläge -------------------------------------------------

export type Vorschlag = {
  rezept: RezeptKurz
  art: 'eigen' | 'lange' | 'neu'
  gruende: string[]
  hinweise: string[]
  zuletzt: string // „vor 12 Tagen“, „noch nie geplant“
}

const FLEISCH = new Set(['Rind', 'Schwein', 'Geflügel', 'Hack', 'Wurst'])
const CHEAT = new Set(['Burger/Sandwich', 'Pizza/Flammkuchen'])
const STUFE: Record<Aufwand, number> = { simpel: 1, mittel: 2, aufwaendig: 3 }

export function wirksam(e: Pick<PlanEintrag, 'schicht' | 'aufwand' | 'umfang'> | undefined) {
  const v = VORAUSWAHL[e?.schicht ?? 'keine']
  return { aufwand: e?.aufwand ?? v.aufwand, umfang: e?.umfang ?? v.umfang, angepasst: !!(e?.aufwand || e?.umfang) }
}

function zufall(text: string, seed: number) {
  let h = 2166136261 ^ seed
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
  return ((h >>> 0) % 10_000) / 10_000
}

export function zuletztText(zuletzt: string | undefined, datum: string) {
  if (!zuletzt) return 'noch nie geplant'
  const t = tageZwischen(zuletzt, datum)
  if (t <= 1) return 'zuletzt gestern'
  if (t < 14) return `zuletzt vor ${t} Tagen`
  if (t < 60) return `zuletzt vor ${Math.round(t / 7)} Wochen`
  return `zuletzt vor ${Math.round(t / 30)} Monaten`
}

export type VorschlagEingabe = {
  datum: string
  eintrag: PlanEintrag | undefined
  rezepte: RezeptKurz[]
  plan: Map<string, PlanEintrag> // nach Datum, inkl. ±14 Tage
  fenster: string[] // die 5 sichtbaren Tage (für die Fleisch-Regel)
  zuletzt: Map<string, string>
  kategorien: Map<string, Kategorie>
  wertungen: Map<string, Wertung>
  seed: number
}

/** Wie stark die Sterne die Reihenfolge verschieben: 1 Stern ≈ −6, 5 Sterne ≈ +3 */
const STERNE_GEWICHT = 2.4

/**
 * Drei Vorschläge: die zwei am besten passenden eigenen Gerichte
 * und eins zum Ausprobieren: bevorzugt ein Neuling (unter 3 Bewertungen),
 * sonst das, was ihr am längsten nicht gegessen habt.
 * Gut bewertete Gerichte rutschen nach oben, schlecht bewertete nach unten.
 * Abwechslungsregeln: gleiche Basis nicht an zwei Tagen hintereinander,
 * kein Gericht doppelt innerhalb von 14 Tagen, höchstens dreimal Fleisch in 5 Tagen.
 */
export function vorschlaege(x: VorschlagEingabe): Vorschlag[] {
  const { datum, eintrag, plan, kategorien } = x
  const { aufwand, umfang } = wirksam(eintrag)
  const cheat = !!eintrag?.cheat_day
  const spaet = eintrag?.schicht === 'spaet'
  const rezeptVon = new Map(x.rezepte.map((r) => [r.id, r]))
  const kats = (r: RezeptKurz) => r.kategorien.map((k) => kategorien.get(k)).filter((k): k is Kategorie => !!k)
  const basis = (r: RezeptKurz) => kats(r).filter((k) => k.gruppe === 'basis' && k.name !== 'ohne Beilage').map((k) => k.name)
  const istFleisch = (r: RezeptKurz) => kats(r).some((k) => k.gruppe === 'eiweiss' && FLEISCH.has(k.name))

  // Was ist rundherum schon geplant?
  const nachbarBasis = new Map<string, string>() // Basis → „gestern“/„morgen“
  for (const [n, wort] of [[-1, 'gestern'], [1, 'morgen']] as const) {
    const r = rezeptVon.get(plan.get(plusTage(datum, n))?.rezept_id ?? '')
    if (r) for (const b of basis(r)) nachbarBasis.set(b, wort)
  }
  const kuerzlich = new Map<string, string>() // Rezept → Datum (±14 Tage, ohne diesen Tag und Reste)
  for (const e of plan.values()) {
    if (!e.rezept_id || e.datum === datum || e.reste_von) continue
    if (Math.abs(tageZwischen(e.datum, datum)) < 14) kuerzlich.set(e.rezept_id, e.datum)
  }
  const fleischTage = x.fenster.filter((d) => d !== datum).filter((d) => {
    const e = plan.get(d); const r = rezeptVon.get(e?.rezept_id ?? '')
    return r && !e?.reste_von && istFleisch(r)
  }).length

  // Entwürfe erst vorschlagen, wenn sie fertig geprüft sind (von Hand einplanen geht trotzdem)
  const bewertet = x.rezepte.filter((r) => r.mahlzeit === 'hauptgericht' && !r.entwurf).map((r) => {
    let s = 0
    const gruende: string[] = [], hinweise: string[] = []
    if (cheat) {
      if (kats(r).some((k) => CHEAT.has(k.name))) { s += 4; gruende.push('Cheat-Day-Klassiker') }
    } else {
      const diff = Math.abs(STUFE[r.aufwand] - STUFE[aufwand])
      s += diff === 0 ? 4 : diff === 1 ? 1.2 : -3
      if (diff === 0) gruende.push(r.aufwand === 'aufwaendig' ? 'aufwändig' : r.aufwand)
      if (r.umfang === umfang) { s += 3; gruende.push(umfang) } else s -= 0.5
      if (spaet) { if (r.aufwaermbar) { s += 2.5; gruende.push('aufwärmbar') } else s -= 1 }
    }
    if (kuerzlich.has(r.id)) {
      s -= 20
      hinweise.push(`schon am ${alsDatum(kuerzlich.get(r.id)!).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })} geplant`)
    }
    const gleich = basis(r).find((b) => nachbarBasis.has(b))
    if (gleich) { s -= 8; hinweise.push(`${gleich} auch ${nachbarBasis.get(gleich)}`) }
    if (istFleisch(r) && fleischTage >= 3) { s -= 8; hinweise.push('schon 3× Fleisch in diesen 5 Tagen') }
    s += (wertungVon(x.wertungen, r.id).rang - START_WERT) * STERNE_GEWICHT
    s += zufall(r.id + datum, x.seed) * 2.6
    return { r, s, gruende, hinweise }
  }).sort((a, b) => b.s - a.s)

  const zuVorschlag = (v: (typeof bewertet)[number], art: Vorschlag['art']): Vorschlag => ({
    rezept: v.r, art, gruende: v.gruende, hinweise: v.hinweise, zuletzt: zuletztText(x.zuletzt.get(v.r.id), datum),
  })

  const eigene = bewertet.slice(0, 2)
  const rest = bewertet.slice(2)
  // Dritter Platz: unter den brauchbaren Kandidaten …
  const brauchbar = rest.filter((v) => v.s > (rest[0]?.s ?? 0) - 6 && v.s > -5)
  const pool = brauchbar.length ? brauchbar : rest
  const alter = (v: (typeof bewertet)[number]) => {
    const z = x.zuletzt.get(v.r.id)
    return z ? tageZwischen(z, datum) : 10_000 + v.s // noch nie: ganz vorne, bester zuerst
  }
  const nachAlter = (l: typeof pool) => [...l].sort((a, b) => alter(b) - alter(a))[0]
  // … bevorzugt ein Neuling, der noch Bewertungen braucht, sonst das am längsten nicht geplante
  const neuling = nachAlter(pool.filter((v) => wertungVon(x.wertungen, v.r.id).anzahl < NEULING_BIS))
  const dritter = neuling ?? nachAlter(pool)
  const art: Vorschlag['art'] = neuling ? 'neu' : 'lange'

  return [...eigene.map((v) => zuVorschlag(v, 'eigen')), ...(dritter ? [zuVorschlag(dritter, art)] : [])]
}
