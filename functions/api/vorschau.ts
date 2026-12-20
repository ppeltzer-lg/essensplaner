// GET /api/vorschau?url=… – ist unter dem Link wirklich ein Rezept, und welches Foto hat es?
import type { Vorschau } from '../../shared/entdecken'
import { leseJsonLd, ogBild } from '../../server/jsonld'
import { BROWSER_KOPF, fehler, istAngemeldet, json, pruefeAdresse, type Umgebung } from '../../server/umgebung'

const MAX_HTML = 3_000_000

export const onRequestGet: PagesFunction<Umgebung> = async ({ request, env }) => {
  if (!(await istAngemeldet(request, env))) return fehler('Bitte zuerst anmelden.', 401)
  const url = pruefeAdresse(new URL(request.url).searchParams.get('url') ?? '')
  if (!url) return fehler('Ungültige Adresse.')
  const nichts: Vorschau = { erreichbar: false, rezept: false, bild_url: null, titel: null }
  try {
    const r = await fetch(url.href, { headers: { ...BROWSER_KOPF, accept: 'text/html,application/xhtml+xml' }, redirect: 'follow' })
    if (!r.ok || !/html|xml|text/i.test(r.headers.get('content-type') ?? 'text/html')) return json(nichts)
    const html = (await r.text()).slice(0, MAX_HTML)
    const roh = leseJsonLd(html, url.href)
    const titel = roh?.name ?? html.match(/<title[^>]*>([^<]{1,200})/i)?.[1]?.trim() ?? null
    return json({ erreichbar: true, rezept: Boolean(roh && roh.zutaten.length), bild_url: roh?.bild_url ?? ogBild(html, url.href), titel } satisfies Vorschau)
  } catch {
    return json(nichts)
  }
}
