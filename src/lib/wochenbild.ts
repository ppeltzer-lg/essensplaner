import { gerichtEmoji } from '../components/RezeptBild'
import { fotoAdressen } from './rezepte'
import { jahreszeit } from './stimmung'
import { wichtelSvg } from './wichtelSvg'
import { gerichtText, tagTitel, zeitraumText, type WochenTag } from './woche'

/*
 * Malt die „bunte App-Karte“ mit den nächsten 5 Tagen als Bild (1080 × 1350,
 * das Hochformat, das WhatsApp & Co. ohne Beschnitt zeigen).
 */
const B = 1080, H = 1350
const KOPF = 'Outfit Variable, Outfit, system-ui, sans-serif'
const TEXT = 'Nunito Sans Variable, Nunito Sans, system-ui, sans-serif'

function bildLaden(src: string, cors = false): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.onload = () => ok(img)
    img.onerror = () => ok(null)
    img.src = src
  })
}

function rund(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.roundRect(x, y, w, h, r)
}

function farbton(name: string) {
  let h = 0
  for (const z of name) h = (h * 31 + z.charCodeAt(0)) % 360
  return h
}

/** Text, der in die Breite passt: erst kleiner, dann mit „…“ */
function passend(c: CanvasRenderingContext2D, text: string, breite: number, gewicht: number, groesse: number, min: number) {
  let g = groesse
  for (; g > min; g -= 2) { c.font = `${gewicht} ${g}px ${KOPF}`; if (c.measureText(text).width <= breite) return text }
  c.font = `${gewicht} ${min}px ${KOPF}`
  let t = text
  while (t.length > 3 && c.measureText(t + ' …').width > breite) t = t.slice(0, -1)
  return t === text ? t : t.trimEnd() + ' …'
}

export async function wochenbild(tage: WochenTag[]): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`800 80px ${KOPF}`), document.fonts.load(`700 44px ${KOPF}`), document.fonts.load(`400 40px ${TEXT}`),
  ]).catch(() => {})

  const pfade = tage.map((t) => t.rezept?.foto_url).filter((p): p is string => !!p)
  const adressen = pfade.length ? await fotoAdressen(pfade).catch(() => ({} as Record<string, string>)) : {}
  const [wichtel, ...fotos] = await Promise.all([
    bildLaden('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(wichtelSvg({ saison: jahreszeit() }))),
    ...tage.map((t) => { const u = t.rezept?.foto_url && adressen[t.rezept.foto_url]; return u ? bildLaden(u, true) : Promise.resolve(null) }),
  ])

  const cv = document.createElement('canvas')
  cv.width = B; cv.height = H
  const c = cv.getContext('2d')!

  // Grund und rotes Band
  c.fillStyle = '#fffaf6'; c.fillRect(0, 0, B, H)
  const band = 360
  const g = c.createRadialGradient(B, 0, 0, B, 0, 1500)
  g.addColorStop(0, '#f07b4f'); g.addColorStop(.42, '#d23f27'); g.addColorStop(1, '#a92f1b')
  c.fillStyle = g; c.fillRect(0, 0, B, band)

  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'
  c.font = `800 84px ${KOPF}`
  c.fillText('Das gibt’s', 60, 140); c.fillText('bei uns', 60, 228)
  c.globalAlpha = .92; c.font = `400 42px ${TEXT}`
  c.fillText(zeitraumText(tage), 60, 296); c.globalAlpha = 1

  if (wichtel) {
    const w = 270, h = w * wichtel.naturalHeight / wichtel.naturalWidth || w * 470 / 440
    c.save(); c.translate(B - w / 2 - 30, band + 30 - h / 2); c.rotate(-6 * Math.PI / 180)
    c.shadowColor = 'rgba(60,10,5,.3)'; c.shadowBlur = 24; c.shadowOffsetY = 14
    c.drawImage(wichtel, -w / 2, -h / 2, w, h); c.restore()
  }

  // Tage
  const x = 42, breite = B - 84, zh = 160, abst = 18
  let y = band + 40
  tage.forEach((t, i) => {
    const heute = i === 0
    rund(c, x, y, breite, zh, 40)
    c.fillStyle = heute ? '#fff1ec' : '#ffffff'; c.fill()
    c.lineWidth = 3; c.strokeStyle = heute ? '#f3b7a9' : '#efdcd2'; c.stroke()

    // Foto oder gezeichneter Teller
    const fx = x + 16, fy = y + 16, fw = 150, fh = zh - 32
    c.save(); rund(c, fx, fy, fw, fh, 28); c.clip()
    const foto = fotos[i]
    if (foto) {
      const s = Math.max(fw / foto.naturalWidth, fh / foto.naturalHeight)
      const w = foto.naturalWidth * s, h = foto.naturalHeight * s
      c.drawImage(foto, fx + (fw - w) / 2, fy + (fh - h) / 2, w, h)
    } else {
      const name = t.rezept?.name ?? 'offen'
      const hue = farbton(name)
      const lg = c.createLinearGradient(fx, fy, fx + fw, fy + fh)
      lg.addColorStop(0, t.rezept ? `hsl(${hue} 55% 88%)` : '#f6ebe4'); lg.addColorStop(1, t.rezept ? `hsl(${hue + 40} 50% 80%)` : '#efdcd2')
      c.fillStyle = lg; c.fillRect(fx, fy, fw, fh)
      if (t.rezept) {
        c.fillStyle = 'rgba(60,30,10,.14)'; c.beginPath(); c.arc(fx + fw / 2, fy + fh / 2 + 3, 50, 0, 7); c.fill()
        c.fillStyle = '#fffdfb'; c.beginPath(); c.arc(fx + fw / 2, fy + fh / 2, 50, 0, 7); c.fill()
      }
      c.font = `56px ${TEXT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'
      c.fillText(t.rezept ? gerichtEmoji(t.rezept.name, [], t.rezept.mahlzeit ?? undefined) : t.eintrag?.cheat_day ? '🍕' : '🤔', fx + fw / 2, fy + fh / 2 + 4)
      c.textAlign = 'left'; c.textBaseline = 'alphabetic'
    }
    c.restore()

    // Tag und Gericht
    const tx = fx + fw + 30, tb = x + breite - tx - 30
    c.font = `800 32px ${KOPF}`; c.fillStyle = heute ? '#d23f27' : '#a98a73'
    c.letterSpacing = '2px'
    c.fillText(tagTitel(t.datum).toUpperCase(), tx, y + 62)
    c.letterSpacing = '0px'
    c.fillStyle = t.rezept || t.eintrag?.cheat_day ? '#2a1d18' : '#8a7468'
    const text = passend(c, gerichtText(t), tb, 700, 46, 36)
    c.fillText(text, tx, y + 118)
    y += zh + abst
  })

  c.font = `700 34px ${KOPF}`; c.fillStyle = '#a98a73'; c.textAlign = 'center'
  c.fillText('Geplant mit dem Küchenwichtel', B / 2, H - 34)

  return new Promise((ok, fehl) => cv.toBlob((b) => (b ? ok(b) : fehl(new Error('Bild konnte nicht erstellt werden'))), 'image/jpeg', 0.92))
}
