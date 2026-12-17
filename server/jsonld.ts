// Liest ein schema.org-Rezept (JSON-LD) aus dem HTML einer Rezeptseite – ganz ohne KI
import type { RohRezept } from '../shared/rezept-import'

type Knoten = Record<string, unknown>

export function entities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
}

/** Text säubern: HTML-Reste und Entities entfernen, Leerraum zusammenziehen */
function sauber(x: unknown): string {
  if (typeof x !== 'string') return ''
  return entities(entities(x).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
}

const istRezept = (k: Knoten) => {
  const t = k['@type']
  return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))
}

function findeRezept(x: unknown): Knoten | null {
  if (Array.isArray(x)) {
    for (const e of x) { const r = findeRezept(e); if (r) return r }
    return null
  }
  if (!x || typeof x !== 'object') return null
  const k = x as Knoten
  if (istRezept(k)) return k
  if (k['@graph']) return findeRezept(k['@graph'])
  if (k.mainEntity) return findeRezept(k.mainEntity)
  return null
}

/** ISO-8601-Dauer (PT1H30M, P0DT0H45M) → Minuten */
export function minuten(x: unknown): number | null {
  if (typeof x !== 'string') return null
  const m = x.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/i)
  if (!m) return null
  const min = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return min > 0 ? min : null
}

function liste(x: unknown): string[] {
  if (Array.isArray(x)) return x.flatMap(liste)
  if (typeof x === 'string') return x.split(/\s*,\s*/).map(sauber).filter(Boolean)
  return []
}

function schritte(x: unknown): string[] {
  if (typeof x === 'string') {
    return sauber(x).split(/\n+|(?<=\.)\s+(?=\d+\.\s)/).map((s) => s.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean)
  }
  if (Array.isArray(x)) return x.flatMap(schritte)
  if (x && typeof x === 'object') {
    const k = x as Knoten
    if (k.itemListElement) return schritte(k.itemListElement) // HowToSection
    return schritte(k.text ?? k.name ?? '')
  }
  return []
}

function portionen(x: unknown): number | null {
  const werte = Array.isArray(x) ? x : [x]
  for (const w of werte) {
    const m = String(w ?? '').match(/\d+/)
    if (m) { const n = Number(m[0]); if (n >= 1 && n <= 50) return n }
  }
  return null
}

function bild(x: unknown): string | null {
  if (typeof x === 'string') return x
  if (Array.isArray(x)) { for (const e of x) { const b = bild(e); if (b) return b } return null }
  if (x && typeof x === 'object') return bild((x as Knoten).url ?? (x as Knoten).contentUrl)
  return null
}

export function leseJsonLd(html: string, basis: string): RohRezept | null {
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi
  for (const m of html.matchAll(re)) {
    let daten: unknown
    try { daten = JSON.parse(m[1].trim()) } catch { continue }
    const r = findeRezept(daten)
    if (!r) continue
    const zutaten = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : Array.isArray(r.ingredients) ? r.ingredients : [])
      .map(sauber).filter(Boolean)
    if (!zutaten.length) continue
    const vor = minuten(r.prepTime), koch = minuten(r.cookTime)
    let bildUrl = bild(r.image)
    try { if (bildUrl) bildUrl = new URL(bildUrl, basis).href } catch { bildUrl = null }
    return {
      name: sauber(r.name),
      beschreibung: sauber(r.description).slice(0, 300),
      portionen: portionen(r.recipeYield),
      zeit_minuten: minuten(r.totalTime) ?? ((vor ?? 0) + (koch ?? 0) || null),
      ruhezeit_minuten: minuten(r.restTime ?? r.restingTime),
      zutaten,
      schritte: schritte(r.recipeInstructions),
      schlagworte: liste(r.keywords).slice(0, 30),
      kategorie_text: [...liste(r.recipeCategory), ...liste(r.recipeCuisine)],
      bild_url: bildUrl,
    }
  }
  return null
}

/** Lesbarer Seitentext für die KI, wenn kein strukturiertes Rezept da ist */
export function seitenText(html: string): string {
  const body = html.replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)[\s\S]*?<\/\1>/gi, ' ')
  return sauber(body.replace(/<\/(p|div|li|h\d|tr|section|article)>/gi, '\n')).slice(0, 60_000)
}

export function ogBild(html: string, basis: string): string | null {
  const m = html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i)
  if (!m) return null
  try { return new URL(entities(m[1]), basis).href } catch { return null }
}
