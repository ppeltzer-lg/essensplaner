// Hilfen für den Server-Teil (Cloudflare Pages Functions)

export type Umgebung = {
  VITE_SUPABASE_URL: string
  VITE_SUPABASE_PUBLISHABLE_KEY: string
  /** Geheimer Claude-API-Schlüssel – nur hier auf dem Server, nie im Browser */
  ANTHROPIC_API_KEY?: string
}

export function json(daten: unknown, status = 200): Response {
  return new Response(JSON.stringify(daten), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export const fehler = (meldung: string, status = 400) => json({ art: 'fehler', meldung }, status)

/** Prüft, ob die Anfrage von jemandem kommt, der in der App angemeldet ist */
export async function istAngemeldet(request: Request, env: Umgebung): Promise<boolean> {
  const auth = request.headers.get('authorization') ?? ''
  if (!/^Bearer\s+\S+$/.test(auth) || !env.VITE_SUPABASE_URL) return false
  const r = await fetch(`${env.VITE_SUPABASE_URL}/auth/v1/user`, {
    headers: { authorization: auth, apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
  })
  return r.ok
}

/** Nur öffentliche http(s)-Adressen zulassen */
export function pruefeAdresse(roh: string): URL | null {
  let u: URL
  try { u = new URL(roh.trim()) } catch { return null }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  const h = u.hostname.toLowerCase()
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')) return null
  if (/^(\d+\.){3}\d+$/.test(h) || h.includes(':')) return null // keine nackten IP-Adressen
  return u
}

export const BROWSER_KOPF = {
  'user-agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  'accept-language': 'de-DE,de;q=0.9,en;q=0.6',
}
