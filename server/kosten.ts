// Was ein Claude-Aufruf ungefähr gekostet hat (Listenpreise in US-Dollar)
import type Anthropic from '@anthropic-ai/sdk'
import type { Kosten } from '../shared/entdecken'

type Preis = { ein: number; aus: number; lesen: number }

/** Preise je 1 Mio. Tokens (Stand Dezember 2026). Haiku wird ab 100.000 Tokens Eingabe teurer. */
function preis(modell: string, eingabe: number): Preis {
  if (/haiku/.test(modell)) return eingabe > 100_000 ? { ein: 0.5, aus: 2.5, lesen: 0.05 } : { ein: 0.1, aus: 0.5, lesen: 0.01 }
  if (/sonnet/.test(modell)) return { ein: 2, aus: 10, lesen: 0.1 }
  if (/opus-5-5/.test(modell)) return { ein: 4, aus: 20, lesen: 0.2 }
  if (/opus/.test(modell)) return { ein: 5, aus: 25, lesen: 0.5 }
  if (/fable|mythos/.test(modell)) return { ein: 8, aus: 40, lesen: 0.2 }
  return { ein: 4, aus: 20, lesen: 0.2 }
}
/** 10 $ je 1000 Websuchen */
const JE_SUCHE = 0.01

type Zaehler = { input_tokens?: number | null; output_tokens?: number | null; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null }

function betrag(modell: string, z: Zaehler) {
  const eingabe = z.input_tokens ?? 0
  const schreiben = z.cache_creation_input_tokens ?? 0
  const gelesen = z.cache_read_input_tokens ?? 0
  const ausgabe = z.output_tokens ?? 0
  const p = preis(modell, eingabe + schreiben + gelesen)
  return {
    usd: (eingabe * p.ein + schreiben * p.ein * 1.25 + gelesen * p.lesen + ausgabe * p.aus) / 1_000_000,
    eingabe: eingabe + schreiben + gelesen,
    ausgabe,
  }
}

export function leer(modell: string): Kosten {
  return { usd: 0, eingabe_tokens: 0, ausgabe_tokens: 0, suchen: 0, modell }
}

/** Kosten einer Antwort zu bisherigen Kosten addieren (je Runde der Websuche einzeln gerechnet) */
export function addiere(k: Kosten, antwort: Pick<Anthropic.Beta.BetaMessage, 'usage' | 'model'>): Kosten {
  const u = antwort.usage
  const runden = (u.iterations ?? []).filter((r) => r.type !== 'compaction') as Zaehler[]
  const teile = runden.length ? runden.map((r) => betrag(antwort.model, r)) : [betrag(antwort.model, u)]
  const suchen = u.server_tool_use?.web_search_requests ?? 0
  return {
    usd: k.usd + teile.reduce((s, t) => s + t.usd, 0) + suchen * JE_SUCHE,
    eingabe_tokens: k.eingabe_tokens + teile.reduce((s, t) => s + t.eingabe, 0),
    ausgabe_tokens: k.ausgabe_tokens + teile.reduce((s, t) => s + t.ausgabe, 0),
    suchen: k.suchen + suchen,
    modell: antwort.model,
  }
}
