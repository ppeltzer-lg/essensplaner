// POST /api/entdecken – Claude sucht neue Rezepte im Netz.
// Antwort: eine JSON-Zeile je Nachricht (Fortschritt, dann Ergebnis). So bleibt die
// Verbindung während der ein bis zwei Minuten offen und das Handy sieht, was passiert.
import Anthropic from '@anthropic-ai/sdk'
import { ANZAHLEN, type EntdeckenAnfrage, type EntdeckenZeile, type Kosten } from '../../shared/entdecken'
import { entdecke } from '../../server/entdecken'
import { fehler, istAngemeldet, type Umgebung } from '../../server/umgebung'

const text = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const liste = (x: unknown, max: number, laenge: number) =>
  (Array.isArray(x) ? x : []).map((s) => text(s, laenge)).filter(Boolean).slice(0, max)

/** Anfrage prüfen und auf vernünftige Größen kürzen */
function pruefe(roh: unknown): EntdeckenAnfrage | null {
  const a = roh as EntdeckenAnfrage
  if (!a || !ANZAHLEN.includes(a.anzahl)) return null
  const t = a.auftrag
  let auftrag: EntdeckenAnfrage['auftrag']
  if (t?.art === 'kategorie') {
    const name = text(t.name, 80)
    if (!name) return null
    auftrag = { art: 'kategorie', name, beschreibung: text(t.beschreibung, 300) }
  } else if (t?.art === 'frei') {
    const wunsch = text(t.text, 300)
    if (!wunsch) return null
    auftrag = { art: 'frei', text: wunsch }
  } else if (t?.art === 'aehnlich' && ['art', 'zutat', 'neu'].includes(t.richtung)) {
    const name = text(t.rezept?.name, 120)
    if (!name) return null
    auftrag = {
      art: 'aehnlich', richtung: t.richtung,
      rezept: { name, beschreibung: text(t.rezept.beschreibung, 300), kategorien: liste(t.rezept.kategorien, 20, 40), zutaten: liste(t.rezept.zutaten, 30, 60) },
    }
  } else return null
  const sammlung = (Array.isArray(a.sammlung) ? a.sammlung : []).slice(0, 1500)
    .map((r) => ({ name: text(r?.name, 120), quelle: text(r?.quelle, 300) || null })).filter((r) => r.name)
  return { anzahl: a.anzahl, auftrag, sammlung, lieblinge: liste(a.lieblinge, 100, 120) }
}

function kiFehlertext(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'Der Claude-Schlüssel stimmt nicht. Bitte in Cloudflare prüfen.'
  if (e instanceof Anthropic.PermissionDeniedError) return 'Der Claude-Schlüssel darf das nicht. Ist Guthaben im Claude-Konto?'
  if (e instanceof Anthropic.RateLimitError) return 'Claude ist gerade ausgelastet. Bitte gleich nochmal versuchen.'
  if (e instanceof Anthropic.BadRequestError && /credit|balance/i.test(e.message)) return 'Das Guthaben im Claude-Konto ist aufgebraucht.'
  if (e instanceof Anthropic.APIError) return `Claude meldet einen Fehler (${e.status ?? '?'}).`
  return e instanceof Error ? e.message : 'Unbekannter Fehler bei der Suche.'
}

export const onRequestPost: PagesFunction<Umgebung> = async ({ request, env, waitUntil }) => {
  if (!(await istAngemeldet(request, env))) return fehler('Bitte zuerst anmelden.', 401)
  if (!env.ANTHROPIC_API_KEY) return fehler('Für das Entdecken fehlt noch der Claude-Schlüssel.', 501)
  let anfrage: EntdeckenAnfrage | null
  try { anfrage = pruefe(await request.json()) } catch { anfrage = null }
  if (!anfrage) return fehler('Ungültige Anfrage.')

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>()
  const schreiber = writable.getWriter()
  const kodierer = new TextEncoder()
  let offen = true
  const sende = (z: EntdeckenZeile) => {
    if (!offen) return Promise.resolve()
    return schreiber.write(kodierer.encode(JSON.stringify(z) + '\n')).catch(() => { offen = false })
  }

  const arbeit = (async () => {
    // Herzschlag, damit nichts unterwegs die Verbindung kappt
    const puls = setInterval(() => { void sende({ typ: 'status', text: '' }) }, 10_000)
    try {
      await sende({ typ: 'status', text: '🧑‍🍳 Der Wichtel macht sich auf die Suche …' })
      const { funde, kosten } = await entdecke(env.ANTHROPIC_API_KEY!, anfrage!, (t) => { void sende({ typ: 'status', text: t }) })
      await sende({ typ: 'fertig', funde, kosten })
    } catch (e) {
      const kosten = (e as { kosten?: Kosten })?.kosten
      await sende({ typ: 'fehler', meldung: kiFehlertext(e), ...(kosten ? { kosten } : {}) })
    } finally {
      clearInterval(puls)
      offen = false
      await schreiber.close().catch(() => {})
    }
  })()
  waitUntil(arbeit)

  return new Response(readable, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  })
}
