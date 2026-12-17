// GET /api/bild?url=… – holt das Rezeptbild einer Rezeptseite (der Browser darf das wegen CORS nicht selbst)
import { BROWSER_KOPF, fehler, istAngemeldet, pruefeAdresse, type Umgebung } from '../../server/umgebung'

const MAX = 8_000_000

export const onRequestGet: PagesFunction<Umgebung> = async ({ request, env }) => {
  if (!(await istAngemeldet(request, env))) return fehler('Bitte zuerst anmelden.', 401)
  const url = pruefeAdresse(new URL(request.url).searchParams.get('url') ?? '')
  if (!url) return fehler('Ungültige Bildadresse.')
  try {
    const r = await fetch(url.href, { headers: { ...BROWSER_KOPF, accept: 'image/avif,image/webp,image/jpeg,image/png,image/*' } })
    const typ = r.headers.get('content-type') ?? ''
    if (!r.ok || !/^image\/(jpeg|png|webp|avif|gif)/i.test(typ)) return fehler('Kein Bild gefunden.', 404)
    const daten = await r.arrayBuffer()
    if (daten.byteLength > MAX) return fehler('Das Bild ist zu groß.', 413)
    return new Response(daten, { headers: { 'content-type': typ, 'cache-control': 'private, max-age=600' } })
  } catch {
    return fehler('Bild nicht erreichbar.', 502)
  }
}
