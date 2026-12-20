import { supabase } from './supabase'
import { alsDatum, ladePlan, naechsteTage, tageZwischen, heuteIso, type PlanEintrag } from './plan'
import { festtag } from './stimmung'

export type WochenRezept = { id: string; name: string; foto_url: string | null; mahlzeit: string | null }
export type WochenTag = { datum: string; eintrag: PlanEintrag | null; rezept: WochenRezept | null }

/** Die nächsten 5 Tage mit Plan-Eintrag und Gericht */
export async function ladeWoche(): Promise<WochenTag[]> {
  const tage = naechsteTage(5)
  const plan = await ladePlan(tage[0], tage[4])
  const ids = [...new Set(plan.map((e) => e.rezept_id).filter((x): x is string => !!x))]
  const rezepte = new Map<string, WochenRezept>()
  if (ids.length) {
    const { data, error } = await supabase.from('rezepte').select('id, name, foto_url, mahlzeit').in('id', ids)
    if (error) throw error
    for (const r of data ?? []) rezepte.set(r.id, r)
  }
  return tage.map((d) => {
    const e = plan.find((p) => p.datum === d) ?? null
    return { datum: d, eintrag: e, rezept: e?.rezept_id ? rezepte.get(e.rezept_id) ?? null : null }
  })
}

/** „Heute“, „Morgen“ oder der Wochentag; Festtage gehen vor */
export function tagTitel(iso: string, lang = true): string {
  const fest = festtag(iso)
  const d = tageZwischen(heuteIso(), iso)
  const wt = alsDatum(iso).toLocaleDateString('de-DE', { weekday: lang ? 'long' : 'short' }).replace('.', '')
  if (d === 0) return fest ? `Heute · ${fest}` : `Heute · ${wt}`
  return fest ?? wt
}

/** Was an dem Tag auf dem Tisch steht, in Worten */
export function gerichtText(t: WochenTag): string {
  if (t.rezept) return t.eintrag?.reste_von ? `Reste vom ${t.rezept.name}` : t.rezept.name
  if (t.eintrag?.cheat_day) return 'Cheat-Day: freie Wahl'
  return 'Wird noch überlegt …'
}

export function zeitraumText(tage: WochenTag[]): string {
  const a = alsDatum(tage[0].datum), b = alsDatum(tage[tage.length - 1].datum)
  const monat = (d: Date) => d.toLocaleDateString('de-DE', { month: 'long' })
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}. bis ${b.getDate()}. ${monat(b)}`
    : `${a.getDate()}. ${monat(a)} bis ${b.getDate()}. ${monat(b)}`
}

/** Schlichte Text-Fassung, z. B. für WhatsApp */
export function wocheAlsText(tage: WochenTag[]): string {
  const zeilen = tage.map((t) => {
    const kurz = alsDatum(t.datum).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })
    const fest = festtag(t.datum)
    return `${kurz}${fest ? ` (${fest})` : ''}: ${gerichtText(t)}`
  })
  return `Das gibt’s bei uns (${zeitraumText(tage)}):\n${zeilen.join('\n')}`
}
