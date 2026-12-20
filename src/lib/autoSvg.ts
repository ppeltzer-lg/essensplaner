/*
 * Unser blauer 206+ (Fünftürer, Seitenansicht, ohne Logo) im Stil „Knuffig":
 * nach einer Foto-Vorlage nachgezeichnet, dann etwas gestaucht und mit größeren Rädern.
 * Front zeigt nach rechts. Die Formen stehen in Vorlagen-Koordinaten (Boden y=103.5)
 * und werden auf die Ausgabe (Boden y=100, Breite ~200) skaliert.
 * Skizzen und Varianten: /mnt/project-files/einkaufsauto/entwuerfe/
 */

const FARBE = {
  lack: '#1f5fd1', schatten: '#16449a', glanz: '#7fb0f2', unten: '#123a85',
  glas: '#c4dcf5', glasD: '#9fbde3', holm: '#1d2433', reifen: '#262222', felge: '#d3d8df', felgeD: '#8b929c',
  licht: '#fff6d8', rueck: '#c8311f', gummi: '#1b2a45', ink: '#1d2433',
}

const S = 240 / 165 // Vorlage → Ausgabe (Höhe)
const K = 0.84 // horizontale Stauchung → knuffig
const SX = S * K
const BODEN = 103.5, UNTEN = 92
const RAEDER = [50, 151.5]
const RAD_R = 16.5, BOGEN_R = 19.5
const TX = 140 - 107 * SX, TY = 100 - BODEN * S
const X = (x: number) => TX + x * SX
const Y = (y: number) => TY + y * S

function radlauf(cx: number) {
  const dx = Math.sqrt(BOGEN_R ** 2 - (UNTEN - (BODEN - RAD_R)) ** 2) / K
  return [(cx + dx).toFixed(2), (cx - dx).toFixed(2)]
}

const KOERPER = (() => {
  const a1 = radlauf(RAEDER[0]), a2 = radlauf(RAEDER[1])
  const rx = (BOGEN_R / K).toFixed(2)
  return `M29 ${UNTEN} C26.5 ${UNTEN} 24.6 90.4 24.3 87 L24 72 C24 64 26 58 30 53 C35 48 41 44 50 42 C62 39.5 84 39.5 100 41.5 C108 42.5 114 44 120 46.5 ` +
    `C130 52 138 58 146 61 C160 63 174 65 183 69 C188 72 190.5 76 190.3 81 C190.2 85.5 188.6 90 183 ${UNTEN} ` +
    `L${a2[0]} ${UNTEN} A${rx} ${BOGEN_R} 0 0 0 ${a2[1]} ${UNTEN} L${a1[0]} ${UNTEN} A${rx} ${BOGEN_R} 0 0 0 ${a1[1]} ${UNTEN} Z`
})()

const FENSTER = 'M56.5 57.5 L57.5 45 C72 42.6 96 42.8 110 45.2 C116 46.4 120 48.5 124 51 L131 58.6 C110 58.6 80 58 56.5 57.5 Z'
const HECKSCHEIBE = 'M30.5 53.5 C35 48 41 45 47.5 43.6 L45 52 C40 54 34 55.5 30.5 53.5 Z'
const B_SAEULE = 'M83.2 43.2 L89.8 43.4 L90.2 58.2 L83.6 58 Z'
const TUEREN = 'M48 59 C47 66 47.5 72 49.5 76 M86.8 58.5 L87.4 90.5 M121.5 58.8 C126 66 129 72 136 77'
const LEISTE = 'M33 77 L172 80.5'
const SPIEGEL = 'M118 56 C118 54 121 53.5 125 54.5 L128 58.5 L119.5 59.6 Z'
const LICHT_V = 'M166 64.5 C174 65.2 181 66.6 186 69.5 C187.6 70.6 188.2 71.6 188 72.6 C180 71.8 172 69 166 66.6 Z'
const MAUL = 'M178.5 80 L190.2 80 L189.6 88 L176.5 88 Z'
const RUECK = 'M24.4 62 L36 62.8 L35.4 68.4 L24 70 Z'
const GLANZ = 'M58 47 C76 44 98 44.4 112 47 M140 61.6 C156 63 170 64.6 180 67.6'
const sw = (w: number) => (w / S).toFixed(2) // Strichstärke in Ausgabe-Pixeln

function rad(x: number, y: number, r: number, mini: boolean) {
  const speichen = mini ? '' : [0, 72, 144, 216, 288].map((w) =>
    `<rect x="-1.6" y="${(-r * 0.6).toFixed(1)}" width="3.2" height="${(r * 0.46).toFixed(1)}" rx="1.6" fill="${FARBE.felgeD}" transform="rotate(${w})"/>`).join('')
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${r.toFixed(1)}" fill="${FARBE.reifen}"/>` +
    `<g class="auto-felge"><circle r="${(r * 0.64).toFixed(1)}" fill="${FARBE.felge}"/>${speichen}<circle r="${(r * 0.2).toFixed(1)}" fill="${FARBE.felgeD}"/></g></g>`
}

function tueten(m: number) {
  // Papiertüte, Baguette, Lauch und Apfel hinter den Seitenscheiben
  return `<g>
    ${m >= 2 ? '<path d="M60 58 L63.5 44 L67.5 44 L65.5 58 Z" fill="#e2b56f" transform="rotate(-14 64 52)"/>' : ''}
    ${m >= 3 ? '<g transform="rotate(10 76 52)"><rect x="74.5" y="48" width="3" height="12" rx="1.5" fill="#5aa04a"/><path d="M76 49 C72 46 72 44 72.5 42 M76.5 49 C79 46 81 45 83 44 M76 49 C76 46 76.5 44 77.5 41.5" stroke="#3f8a3a" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>' : ''}
    <path d="M66 51 L81 51 L82 60 L65 60 Z" fill="#d8a45a"/><path d="M66 51 L81 51 L80.6 53 L66.4 53 Z" fill="#b98336"/>
    ${m >= 2 ? '<circle cx="96" cy="55" r="3.8" fill="#e0402a"/><path d="M96 51.4 l.6 -1.8" stroke="#3f8a3a" stroke-width="1.2" stroke-linecap="round"/>' : ''}
    ${m >= 3 ? '<path d="M101 60 L104 51 L110 51 L109 60 Z" fill="#f2d39a"/>' : ''}
  </g>`
}

function schild(n: number) {
  // Dachschild wie beim Pizzataxi: Zahl der offenen Einkäufe
  const x = X(76), y = Y(40.5)
  const t = String(n)
  const b = 30 + (t.length - 1) * 12
  return `<g class="auto-schild"><rect x="${(x - 2.5).toFixed(1)}" y="${(y - 8).toFixed(1)}" width="5" height="8" fill="${FARBE.schatten}"/>
    <rect x="${(x - b / 2).toFixed(1)}" y="${(y - 33).toFixed(1)}" width="${b}" height="26" rx="9" fill="#f6b81c"/>
    <text x="${x.toFixed(1)}" y="${(y - 13.5).toFixed(1)}" text-anchor="middle" font-family="Outfit Variable, Outfit, system-ui, sans-serif" font-weight="800" font-size="19" fill="#5a3a00">${t}</text></g>`
}

let zaehler = 0

export type AutoOptionen = {
  /** Fassung fürs kleine Symbol: weniger Details */
  mini?: boolean
  /** 0–3: wie voll das Auto mit Einkäufen ist */
  tueten?: number
  /** Zahl auf dem Dachschild, null = kein Schild */
  schild?: number | null
  /** Scheinwerfer an (nachts / dunkles Design) */
  licht?: boolean
}

/** SVG-Inhalt (ohne <svg>-Hülle), Koordinaten: Boden bei y=100, Auto etwa x 37–243 */
export function autoInhalt(opt: AutoOptionen = {}) {
  const id = `auto${++zaehler}`
  const mini = !!opt.mini
  const t: string[] = []
  if (opt.licht && !mini) {
    t.push(`<defs><linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="#fff3b0" stop-opacity=".75"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient></defs>` +
      `<path d="M${X(186).toFixed(1)} ${Y(69).toFixed(1)} l90 16 v30 L${X(186).toFixed(1)} ${Y(72).toFixed(1)} Z" fill="url(#${id}l)"/>`)
  }
  const g: string[] = []
  g.push(`<clipPath id="${id}k"><path d="${KOERPER}"/></clipPath><clipPath id="${id}u"><rect width="220" height="${UNTEN}"/></clipPath>`)
  g.push(RAEDER.map((x) => `<ellipse cx="${x}" cy="${BODEN - RAD_R}" rx="${(BOGEN_R / K).toFixed(2)}" ry="${BOGEN_R}" fill="#14161c" clip-path="url(#${id}u)"/>`).join(''))
  g.push(`<path d="${KOERPER}" fill="${FARBE.lack}"/>`)
  g.push(`<g clip-path="url(#${id}k)"><rect y="80" width="220" height="20" fill="${FARBE.schatten}" opacity=".6"/><rect y="86" width="220" height="8" fill="${FARBE.unten}" opacity=".7"/></g>`)
  g.push(`<path d="${FENSTER}" fill="${FARBE.glas}"/><path d="${HECKSCHEIBE}" fill="${FARBE.glasD}"/>`)
  if (opt.tueten && !mini) g.push(`<clipPath id="${id}f"><path d="${FENSTER}"/></clipPath><g clip-path="url(#${id}f)">${tueten(opt.tueten)}</g>`)
  g.push(`<path d="${B_SAEULE}" fill="${FARBE.holm}"/>`)
  if (!mini) {
    g.push(`<path d="${GLANZ}" stroke="${FARBE.glanz}" stroke-width="${sw(2.5)}" fill="none" stroke-linecap="round" opacity=".85"/>`)
    g.push(`<path d="${TUEREN}" stroke="${FARBE.schatten}" stroke-width="${sw(1.6)}" fill="none" stroke-linecap="round"/>`)
    g.push(`<rect x="57" y="64" width="6" height="1.8" rx=".9" fill="${FARBE.schatten}"/><rect x="95" y="66.6" width="6" height="1.8" rx=".9" fill="${FARBE.schatten}"/>`)
    g.push(`<path d="${LEISTE}" stroke="${FARBE.gummi}" stroke-width="${sw(4)}" stroke-linecap="round" clip-path="url(#${id}k)"/>`)
  }
  g.push(`<path d="${SPIEGEL}" fill="${FARBE.schatten}"/>`)
  g.push(`<path d="${MAUL}" fill="${FARBE.gummi}" clip-path="url(#${id}k)"/>`)
  g.push(`<path d="${LICHT_V}" fill="${FARBE.licht}"/>`)
  // Pupille im Katzenaugen-Scheinwerfer: zwinkert ab und zu
  if (!mini) g.push(`<ellipse class="auto-auge" cx="182" cy="69.4" rx="${(1.5 / K).toFixed(2)}" ry="1.5" fill="${FARBE.ink}"/>`)
  g.push(`<path d="${RUECK}" fill="${FARBE.rueck}"/>`)
  t.push(`<g transform="matrix(${SX.toFixed(4)} 0 0 ${S.toFixed(4)} ${TX.toFixed(2)} ${TY.toFixed(2)})">${g.join('')}</g>`)
  for (const x of RAEDER) t.push(rad(X(x), Y(BODEN - RAD_R), RAD_R * S, mini))
  if (opt.schild != null && !mini) t.push(schild(opt.schild))
  return t.join('')
}

/** Ausschnitt fürs kleine Symbol: Auto + Straßenstrich, Unterkante bündig */
export const SYMBOL_VIEWBOX = '34 4 212 110'
export function symbolSvg() {
  return `<svg viewBox="${SYMBOL_VIEWBOX}" xmlns="http://www.w3.org/2000/svg"><rect class="auto-strasse" x="34" y="104" width="212" height="8" rx="4"/>${autoInhalt({ mini: true })}</svg>`
}
