// Was die KI (Claude) kostet: jede Suche und jedes Auslesen wird gemerkt
import type { Kosten } from '../../shared/entdecken'
import { supabase } from './supabase'

export type KostenArt = 'entdecken' | 'import'

export async function merkeKosten(haushaltId: string, art: KostenArt, k: Kosten, details: Record<string, unknown> = {}) {
  const { error } = await supabase.from('ki_kosten').insert({
    haushalt_id: haushaltId, art, usd: Math.round(k.usd * 10000) / 10000,
    details: { ...details, modell: k.modell, eingabe_tokens: k.eingabe_tokens, ausgabe_tokens: k.ausgabe_tokens, suchen: k.suchen },
  })
  if (error) throw error
}

export type Monatskosten = { summe: number; entdecken: number; import: number; suchen: number; vormonat: number }

/** Summe dieses Monats (und zum Vergleich des Vormonats) */
export async function ladeMonatskosten(): Promise<Monatskosten> {
  const jetzt = new Date()
  const monat = new Date(jetzt.getFullYear(), jetzt.getMonth(), 1)
  const vormonat = new Date(jetzt.getFullYear(), jetzt.getMonth() - 1, 1)
  const { data, error } = await supabase.from('ki_kosten').select('art, usd, erstellt_am')
    .gte('erstellt_am', vormonat.toISOString()).limit(5000)
  if (error) throw error
  const m: Monatskosten = { summe: 0, entdecken: 0, import: 0, suchen: 0, vormonat: 0 }
  for (const z of data as { art: KostenArt; usd: number | string; erstellt_am: string }[]) {
    const usd = Number(z.usd)
    if (new Date(z.erstellt_am) < monat) { m.vormonat += usd; continue }
    m.summe += usd
    m[z.art] += usd
    if (z.art === 'entdecken') m.suchen += 1
  }
  return m
}

/** 0.2345 → „0,23 $“ */
export function dollar(usd: number): string {
  if (usd > 0 && usd < 0.01) return '< 0,01 $'
  return `${usd.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
}
