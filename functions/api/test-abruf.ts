// VORÜBERGEHEND: prüft, ob Rezeptseiten vom Server aus erreichbar sind (wird vor dem Merge entfernt)
import { leseJsonLd, ogBild } from '../../server/jsonld'
import { BROWSER_KOPF, json, pruefeAdresse } from '../../server/umgebung'

export const onRequestGet: PagesFunction = async ({ request }) => {
  const url = pruefeAdresse(new URL(request.url).searchParams.get('url') ?? '')
  if (!url || !/(^|\.)(chefkoch\.de|lecker\.de|essen-und-trinken\.de|kitchenstories\.com)$/.test(url.hostname)) return json({ fehler: 'nur Testseiten' }, 400)
  const r = await fetch(url.href, { headers: { ...BROWSER_KOPF, accept: 'text/html' } })
  const html = await r.text()
  const roh = leseJsonLd(html, url.href)
  return json({ status: r.status, laenge: html.length, rezept: roh ? { name: roh.name, zutaten: roh.zutaten.length, schritte: roh.schritte.length, portionen: roh.portionen, zeit: roh.zeit_minuten, bild: roh.bild_url ?? ogBild(html, url.href), ersteZutaten: roh.zutaten.slice(0, 5), schritt1: roh.schritte[0]?.slice(0, 200) } : null, anfang: roh ? undefined : html.slice(0, 300) })
}
