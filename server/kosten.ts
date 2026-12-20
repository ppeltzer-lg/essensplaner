// Was ein Claude-Aufruf ungefähr gekostet hat (Listenpreise in US-Dollar)
import type Anthropic from '@anthropic-ai/sdk'
import type { Kosten } from '../shared/entdecken'

/** Preise je 1 Mio. Tokens: Eingabe, Ausgabe, Cache-Lesen (Stand Dezember 2026) */
const PREISE: [RegExp, number, number, number][] = [
  [/opus-5-5/, 4, 20, 0.2],
  [/opus/, 5, 25, 0.5],
  [/sonnet/, 2, 10, 0.2],
  [/haiku/, 0.1, 0.5, 0.01],
  [/fable|mythos/, 8, 40, 0.2],
]
/** 10 $ je 1000 Websuchen */
const JE_SUCHE = 0.01

export function leer(modell: string): Kosten {
  return { usd: 0, eingabe_tokens: 0, ausgabe_tokens: 0, suchen: 0, modell }
}

/** Kosten einer Antwort zu bisherigen Kosten addieren */
export function addiere(k: Kosten, antwort: Pick<Anthropic.Beta.BetaMessage, 'usage' | 'model'>): Kosten {
  const u = antwort.usage
  const [, ein, aus, lesen] = PREISE.find(([re]) => re.test(antwort.model)) ?? PREISE[0]
  const eingabe = u.input_tokens ?? 0
  const schreiben = u.cache_creation_input_tokens ?? 0
  const gelesen = u.cache_read_input_tokens ?? 0
  const ausgabe = u.output_tokens ?? 0
  const suchen = u.server_tool_use?.web_search_requests ?? 0
  const usd = (eingabe * ein + schreiben * ein * 1.25 + gelesen * lesen + ausgabe * aus) / 1_000_000 + suchen * JE_SUCHE
  return {
    usd: k.usd + usd,
    eingabe_tokens: k.eingabe_tokens + eingabe + schreiben + gelesen,
    ausgabe_tokens: k.ausgabe_tokens + ausgabe,
    suchen: k.suchen + suchen,
    modell: antwort.model,
  }
}
