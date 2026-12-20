// Entdecken: neue Rezepte im Netz finden lassen, prüfen und als Entwurf holen
import type { Anzahl, Auftrag, EntdeckenAnfrage, EntdeckenZeile, Fund, Kosten, Richtung, Vorschau } from '../../shared/entdecken'
import { ladeWertungen } from './bewertungen'
import { normal } from './rezepte'
import { supabase } from './supabase'

export type { Anzahl, Auftrag, Fund, Kosten, Richtung }

// ---------- Kategorien (in den Einstellungen änderbar) ----------

export type EntdeckenKategorie = { id: string; name: string; beschreibung: string; emoji: string; position: number }

export async function ladeEntdeckenKategorien(): Promise<EntdeckenKategorie[]> {
  const { data, error } = await supabase.from('entdecken_kategorien').select('id, name, beschreibung, emoji, position')
    .order('position').order('name')
  if (error) throw error
  return data as EntdeckenKategorie[]
}

export async function speichereEntdeckenKategorie(haushaltId: string, k: Omit<EntdeckenKategorie, 'id'> & { id?: string }) {
  const zeile = { haushalt_id: haushaltId, name: k.name.trim(), beschreibung: k.beschreibung.trim(), emoji: k.emoji.trim() || '✨', position: k.position }
  const { error } = k.id
    ? await supabase.from('entdecken_kategorien').update(zeile).eq('id', k.id)
    : await supabase.from('entdecken_kategorien').insert(zeile)
  if (error) throw error
}

export async function loescheEntdeckenKategorie(id: string) {
  const { error } = await supabase.from('entdecken_kategorien').delete().eq('id', id)
  if (error) throw error
}

export async function sortiereEntdeckenKategorien(ids: string[]) {
  await Promise.all(ids.map((id, position) => supabase.from('entdecken_kategorien').update({ position }).eq('id', id)))
}

// ---------- Was mitgeschickt wird ----------

export type Bestand = { sammlung: EntdeckenAnfrage['sammlung']; lieblinge: string[] }

/** Namen + Links der Sammlung und die Lieblinge (ab 4 Sternen) */
export async function ladeBestand(): Promise<Bestand> {
  const [{ data, error }, wertungen] = await Promise.all([
    supabase.from('rezepte').select('id, name, quelle').order('name').limit(2000),
    ladeWertungen().catch(() => new Map()),
  ])
  if (error) throw error
  const rezepte = data as { id: string; name: string; quelle: string | null }[]
  return {
    sammlung: rezepte.map((r) => ({ name: r.name, quelle: r.quelle || null })),
    lieblinge: rezepte.filter((r) => { const w = wertungen.get(r.id); return w && w.anzahl > 0 && w.sterne >= 4 }).map((r) => r.name),
  }
}

// ---------- Server fragen ----------

async function kopf(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const t = data.session?.access_token
  return t ? { authorization: `Bearer ${t}` } : {}
}

export class SuchFehler extends Error {
  constructor(meldung: string, public kosten?: Kosten) { super(meldung) }
}

/** Startet die Suche. Fortschritt kommt über status(), das Ergebnis als Rückgabe. */
export async function suche(anfrage: EntdeckenAnfrage, status: (text: string) => void, signal?: AbortSignal): Promise<{ funde: Fund[]; kosten: Kosten }> {
  let r: Response
  try {
    r = await fetch('/api/entdecken', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', ...(await kopf()) },
      body: JSON.stringify(anfrage),
    })
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e
    throw new SuchFehler('Keine Verbindung. Bist du online?')
  }
  if (!r.ok || !r.body) {
    const d = await r.json().catch(() => null) as { meldung?: string } | null
    throw new SuchFehler(d?.meldung ?? (r.status === 404 ? 'Entdecken ist hier noch nicht verfügbar.' : `Unerwartete Antwort (Fehler ${r.status}).`))
  }
  const leser = r.body.pipeThrough(new TextDecoderStream()).getReader()
  let puffer = ''
  try {
    for (;;) {
      const { value, done } = await leser.read()
      if (value) puffer += value
      let i: number
      while ((i = puffer.indexOf('\n')) >= 0) {
        const zeile = puffer.slice(0, i).trim()
        puffer = puffer.slice(i + 1)
        if (!zeile) continue
        const z = JSON.parse(zeile) as EntdeckenZeile
        if (z.typ === 'status') { if (z.text) status(z.text) }
        else if (z.typ === 'fertig') return { funde: z.funde, kosten: z.kosten }
        else throw new SuchFehler(z.meldung, z.kosten)
      }
      if (done) break
    }
  } catch (e) {
    if (e instanceof SuchFehler || (e as Error)?.name === 'AbortError') throw e
    throw new SuchFehler('Die Verbindung ist abgerissen. War die App kurz im Hintergrund? Bitte nochmal versuchen.')
  }
  throw new SuchFehler('Die Verbindung ist abgerissen. War die App kurz im Hintergrund? Bitte nochmal versuchen.')
}

// ---------- Funde prüfen ----------

/** Link vergleichbar machen: ohne https, www, Parameter und Schrägstrich am Ende */
export function linkSchluessel(url: string): string {
  try {
    const u = new URL(url)
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`.toLowerCase()
  } catch { return url.trim().toLowerCase() }
}

export type GeprueftFund = Fund & { bild_url: string | null; geprueft: boolean }

async function vorschau(url: string): Promise<Vorschau | null> {
  try {
    const r = await fetch(`/api/vorschau?url=${encodeURIComponent(url)}`, { headers: await kopf() })
    return r.ok ? await r.json() as Vorschau : null
  } catch { return null }
}

/**
 * Öffnet jeden Link einmal: Seiten, die es nicht gibt, fliegen raus; Seiten mit
 * echtem Rezept kommen nach vorn. Doppelte (Link oder Name schon in der Sammlung) fallen weg.
 */
export async function pruefeFunde(funde: Fund[], anzahl: number, bestand: Bestand): Promise<{ gut: GeprueftFund[]; verworfen: number }> {
  const links = new Set(bestand.sammlung.filter((r) => r.quelle).map((r) => linkSchluessel(r.quelle!)))
  const namen = new Set(bestand.sammlung.map((r) => normal(r.name)))
  const eindeutig: Fund[] = []
  for (const f of funde) {
    if (!/^https?:\/\//i.test(f.url)) continue
    const l = linkSchluessel(f.url)
    if (links.has(l) || namen.has(normal(f.name))) continue
    links.add(l); namen.add(normal(f.name))
    eindeutig.push(f)
  }
  const ergebnis: (GeprueftFund | null)[] = new Array(eindeutig.length).fill(null)
  let naechster = 0
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (naechster < eindeutig.length) {
      const i = naechster++
      const v = await vorschau(eindeutig[i].url)
      if (v?.erreichbar) ergebnis[i] = { ...eindeutig[i], bild_url: v.bild_url, geprueft: v.rezept }
    }
  }))
  const da = ergebnis.filter((x): x is GeprueftFund => x !== null)
  const gut = [...da.filter((f) => f.geprueft), ...da.filter((f) => !f.geprueft)].slice(0, anzahl)
  return { gut, verworfen: funde.length - gut.length }
}

/** Bild einer Fremdseite über unseren Server holen und als lokale Adresse zeigen */
export async function bildAdresse(url: string): Promise<string | null> {
  try {
    const r = await fetch(`/api/bild?url=${encodeURIComponent(url)}`, { headers: await kopf() })
    if (!r.ok) return null
    return URL.createObjectURL(await r.blob())
  } catch { return null }
}

// ---------- Letztes Ergebnis merken (es hat Geld gekostet) ----------

const MERK = 'kuechenwichtel-entdecken'

export type Ergebnis = { titel: string; funde: GeprueftFund[]; kosten: Kosten; verworfen: number; zeit: number }

export function merkeErgebnis(e: Ergebnis | null) {
  try { if (e) sessionStorage.setItem(MERK, JSON.stringify(e)); else sessionStorage.removeItem(MERK) } catch { /* egal */ }
}

export function letztesErgebnis(): Ergebnis | null {
  try {
    const e = JSON.parse(sessionStorage.getItem(MERK) ?? 'null') as Ergebnis | null
    return e && Date.now() - e.zeit < 6 * 3600_000 ? e : null
  } catch { return null }
}

export const RICHTUNGEN: { id: Richtung; titel: string; text: string; ico: string }[] = [
  { id: 'art', ico: '🍲', titel: 'Gleiche Art', text: 'z. B. vom Thai-Curry zu anderen Currys' },
  { id: 'zutat', ico: '🥕', titel: 'Gleiche Hauptzutat', text: 'z. B. vom Lachs-Gericht zu anderen mit Lachs' },
  { id: 'neu', ico: '🧭', titel: 'Gleiche Richtung, neue Zutaten', text: 'gleiche Stimmung, bewusst anders – für Abwechslung' },
]
