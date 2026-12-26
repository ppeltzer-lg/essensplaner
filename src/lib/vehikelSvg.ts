/*
 * Einkaufs-Vehikel im selben knuffigen Stil wie unser 206+ (autoSvg.ts): Seitenansicht,
 * Front nach rechts, Boden bei y=100, Breite etwa x 30–240. Lackfarbe frei wählbar.
 * Entwürfe: /mnt/project-files/einkaufsvehikel/entwuerfe/
 */
import { autoInhalt, FARBE, type AutoOptionen, type Toene } from './autoSvg'

let vz = 0

/* ---------- Farben: aus einem Lackton entstehen Schatten und Glanz ---------- */
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mische = (a: string, b: string, t: number) => { const x = hexRgb(a), y = hexRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('') }
/** Der blaue 206+ behält seine handgemischten Töne */
export const toene = (l: string): Toene => l === FARBE.lack ? FARBE : ({ lack: l, schatten: mische(l, '#101a3a', .32), unten: mische(l, '#101a3a', .5), glanz: mische(l, '#ffffff', .48) })

/* ---------- Bausteine ---------- */
type Rad = { mini?: boolean; weisswand?: boolean; felge?: string; nabe?: string }
function reifen(x: number, y: number, r: number, o: Rad = {}) {
  const sp = o.mini ? '' : [0, 72, 144, 216, 288].map((w) => `<rect x="-2" y="${-r * .6}" width="4" height="${r * .46}" rx="1.4" fill="#8b929c" transform="rotate(${w})"/>`).join('')
  return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#262222"/>${o.weisswand ? `<circle r="${r * .8}" fill="#fbf6ea"/>` : ''}<g class="auto-felge"><circle r="${r * (o.weisswand ? .56 : .64)}" fill="${o.felge ?? '#d3d8df'}"/>${sp}<circle r="${r * .2}" fill="${o.nabe ?? '#8b929c'}"/></g></g>`
}
/** Schild mit der Zahl der offenen Einkäufe */
function tafel(n: number | null | undefined, x: number, y: number, stange = 8) {
  if (n == null) return ''
  const t = String(n), b = 30 + (t.length - 1) * 12
  return `<g class="auto-schild"><rect x="${x - 2}" y="${y - stange}" width="4" height="${stange}" fill="#6b5a52"/><rect x="${x - b / 2}" y="${y - stange - 25}" width="${b}" height="26" rx="9" fill="#f6b81c"/><text x="${x}" y="${y - stange - 5.5}" text-anchor="middle" font-family="Outfit Variable, Outfit, system-ui, sans-serif" font-weight="800" font-size="19" fill="#5a3a00">${t}</text></g>`
}
function lichtkegel(x: number, y: number) {
  const id = `lk${++vz}`
  return `<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#fff3b0" stop-opacity=".75"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient></defs><path d="M${x} ${y - 3} l80 14 V${Math.min(y + 48, 104)} L${x} ${y + 3} Z" fill="url(#${id})"/>`
}
const auge = (x: number, y: number, r = 2.2) => `<circle class="auto-auge" cx="${x}" cy="${y}" r="${r}" fill="#1d2433"/>`

/** Einkäufe, die oben aus einem Behälter schauen. (x, y) = linke obere Ecke der Öffnung, b = Breite */
function einkauf(m: number, x: number, y: number, b: number) {
  if (!m) return ''
  const p = (f: number) => x + b * f
  return `<g>
    ${m >= 3 ? `<path d="M${p(.7)} ${y + 6} l3 -22" stroke="#5aa04a" stroke-width="4" stroke-linecap="round"/><path d="M${p(.7) + 3} ${y - 14} q-7 -5 -6 -12 M${p(.7) + 3} ${y - 14} q1 -8 5 -13 M${p(.7) + 3} ${y - 14} q6 -4 11 -5" stroke="#3f8a3a" stroke-width="3" fill="none" stroke-linecap="round"/>` : ''}
    ${m >= 2 ? `<g transform="rotate(-16 ${p(.3)} ${y})"><rect x="${p(.3) - 4}" y="${y - 24}" width="8" height="32" rx="4" fill="#dba557"/><path d="M${p(.3) - 2.5} ${y - 17} l5 -3 M${p(.3) - 2.5} ${y - 10} l5 -3" stroke="#fbe3b4" stroke-width="1.6"/></g>` : ''}
    <path d="M${p(.36)} ${y - 11} h${b * .34} l1.5 19 h${-b * .34 - 3} Z" fill="#d8a45a"/><path d="M${p(.36)} ${y - 11} h${b * .34} l.4 4 h${-b * .34 - .8} Z" fill="#b98336"/>
    ${m >= 2 ? `<circle cx="${p(.84)}" cy="${y - 2}" r="5.5" fill="#e0402a"/><path d="M${p(.84)} ${y - 7} l1 -3" stroke="#3f8a3a" stroke-width="1.8" stroke-linecap="round"/>` : ''}
    ${m >= 3 ? `<circle cx="${p(.12)}" cy="${y - 1}" r="5" fill="#f39a1f"/>` : ''}</g>`
}

/* ---------- Bulli, nach der Samba-Vorlage (Bild 450 breit, Boden y=252) ---------- */
function bulli(F: Toene, o: AutoOptionen) {
  const id = `b${++vz}`, m = o.mini, menge = o.tueten ?? 0, SXb = .475, SYb = .545
  const X = (x: number) => 31 + (x - 15) * SXb, Y = (y: number) => 100 - (252 - y) * SYb
  const K = 'M31 210 L29 134 C30 112 34 92 41 80 C45 72 54 69 68 68 L352 68 C374 69 386 74 393 86 C402 104 409 128 415 148 C421 168 425 186 425 210 Z'
  const RAD = [102, 338], R = 20
  const boegen = RAD.map((x) => `<ellipse cx="${X(x)}" cy="${100 - R}" rx="24" ry="23.5" fill="#14161c"/>`).join('')
  const fen = [[68, 48], [125, 48], [182, 48], [239, 51]]
  const g = `<clipPath id="${id}"><path d="${K}"/></clipPath><path d="${K}" fill="#fdf6e8"/>
    <g clip-path="url(#${id})"><path d="M20 215 V129 H362 C386 131 400 152 412 178 C418 192 424 200 432 204 V215 Z" fill="${F.lack}"/><path d="M20 215 V190 H432 V215 Z" fill="${F.schatten}" opacity=".55"/>
    <path d="M20 129 H362 C386 131 400 152 412 178 C418 192 424 200 432 204" fill="none" stroke="${F.schatten}" stroke-width="${m ? 7 : 4}"/>
    ${m ? '' : `<path d="M30 70 H400 V62 H30Z" fill="#fff"/><path d="M20 136 H362 C380 139 392 154 402 174" fill="none" stroke="${F.glanz}" stroke-width="3.5" opacity=".9"/>`}</g>
    ${m ? '' : `<path d="M118 69 L122 61 Q220 55 320 61 L326 69 Z" fill="#cdbfae"/><path d="M160 60 v8 M200 58 v10 M240 58 v10 M280 59 v9" stroke="#a99a88" stroke-width="2"/>`}
    ${m ? '' : [[70, 40], [120, 46], [182, 46], [244, 46], [304, 44]].map(([x, b]) => `<rect x="${x}" y="74" width="${b}" height="7" rx="3.5" fill="#a9c8ea"/>`).join('')}
    <clipPath id="${id}f">${fen.map(([x, b]) => `<rect x="${x}" y="88" width="${b}" height="34" rx="6"/>`).join('')}</clipPath>
    <path d="M44 91 Q46 88 50 88 H58 V122 H38 Q39 104 44 91Z" fill="#9fbde3"/>
    ${fen.map(([x, b]) => `<rect x="${x}" y="88" width="${b}" height="34" rx="6" fill="#c4dcf5"/>`).join('')}
    <rect x="301" y="88" width="60" height="34" rx="6" fill="#c4dcf5"/><path d="M372 88 H385 Q395 104 401 125 Q388 125 380 122 Z" fill="#9fbde3"/>
    ${menge && !m ? `<g clip-path="url(#${id}f)"><path d="M76 98 h26 l3 26 h-32z" fill="#d8a45a"/><path d="M76 98 h26 l.6 5 h-27z" fill="#b98336"/>
      ${menge > 1 ? '<path d="M132 124 L144 84 L153 86 L143 124Z" fill="#dba557"/><circle cx="160" cy="114" r="9" fill="#e0402a"/><path d="M160 105 l2 -5" stroke="#3f8a3a" stroke-width="3"/>' : ''}
      ${menge > 2 ? '<path d="M206 126 V104 M206 106 Q196 98 194 86 M206 106 Q206 94 210 84 M206 106 Q214 98 222 94" stroke="#4d9540" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M250 102 h26 l3 22 h-32z" fill="#f2d39a"/><path d="M250 102 h26 l.6 5 h-27z" fill="#d8b06a"/>' : ''}</g>` : ''}
    ${m ? '' : `<path d="M178 126 V208 M236 126 V208 M297 86 V190 M366 131 V188" stroke="${F.schatten}" stroke-width="2.6" fill="none"/>
      <path d="M62 142 h26 M62 149 h26 M62 156 h26 M62 163 h26" stroke="${F.schatten}" stroke-width="3.4" stroke-linecap="round"/>
      <rect x="240" y="147" width="16" height="5" rx="2.5" fill="#f1f3f6"/><rect x="302" y="147" width="16" height="5" rx="2.5" fill="#f1f3f6"/>`}
    <path d="M27 162 h9 v18 h-8z" fill="#c8311f"/>`
  return (o.licht ? lichtkegel(X(424), Y(170)) : '') +
    `<g transform="matrix(${SXb} 0 0 ${SYb} ${X(0)} ${Y(0)})">${g}</g>` +
    `<clipPath id="${id}u"><rect x="0" y="0" width="280" height="${Y(210)}"/></clipPath><g clip-path="url(#${id}u)">${boegen}</g>` +
    `<rect x="${X(12)}" y="${Y(197)}" width="${X(56) - X(12)}" height="7.5" rx="3.7" fill="#eef0f3" stroke="#aab0b8" stroke-width="1"/><rect x="${X(392)}" y="${Y(197)}" width="${X(438) - X(392)}" height="7.5" rx="3.7" fill="#eef0f3" stroke="#aab0b8" stroke-width="1"/>` +
    `<ellipse cx="${X(412)}" cy="${Y(171)}" rx="${m ? 6.5 : 6}" ry="${m ? 8 : 7.4}" fill="#fff6d8" stroke="#aab0b8" stroke-width="1.6"/>${m ? '' : auge(X(415), Y(171), 2.3)}` +
    RAD.map((x) => reifen(X(x), 100 - R, R, { weisswand: true, mini: true, felge: '#dfe3e8', nabe: F.lack })).join('') +
    (m ? '' : tafel(o.schild, X(140), Y(62)))
}

/* ---------- Sportwagen, nach der Coupé-Vorlage (Bild 474 breit, Boden y=133) ---------- */
function flitzer(F: Toene, o: AutoOptionen) {
  const id = `s${++vz}`, m = o.mini, menge = o.tueten ?? 0, SXs = .468, SYs = .66
  const X = (x: number) => 140 + (x - 238) * SXs, Y = (y: number) => 100 - (133 - y) * SYs
  const K = 'M24 117 C17 104 15 88 18 72 C19 56 22 46 30 41 C58 38 82 32 108 22 C136 10 168 8 204 9 C244 10 272 24 304 41 C350 41 398 46 428 60 C448 70 460 88 460 104 L456 118 Z'
  const RAD = [84, 372], R = 21
  const G = 'M112 39 C136 22 164 17 196 17 C236 17 262 28 290 45 C240 48 170 48 112 39 Z'
  const g = `<clipPath id="${id}"><path d="${K}"/></clipPath><path d="${K}" fill="${F.lack}"/>
    <g clip-path="url(#${id})"><path d="M0 106 H480 V130 H0Z" fill="#1b1d24"/><path d="M0 96 H480 V107 H0Z" fill="${F.schatten}" opacity=".6"/>
    ${m ? '' : `<path d="M150 104 C196 98 238 84 262 62 C268 76 262 92 244 104 Z" fill="${F.schatten}" opacity=".75"/><path d="M296 92 C306 76 316 66 332 60 C326 74 320 84 318 96Z" fill="${F.unten}"/>`}
    <path d="M424 92 L470 88 V112 H414 Z" fill="#1b1d24"/></g>
    <path d="${G}" fill="#c4dcf5"/><path d="M112 39 C130 26 148 20 166 18 L160 45 C142 44 126 42 112 39Z" fill="#9fbde3"/><path d="M166 17 h11 l-6 30 h-11z" fill="${F.schatten}"/>
    ${m ? '' : `<path d="M40 48 C70 44 100 34 122 24 M308 48 C350 48 392 53 420 65" stroke="${F.glanz}" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/>
      <path d="M168 48 C166 66 170 84 180 98 M292 46 C296 62 294 78 286 100" stroke="${F.schatten}" stroke-width="2.6" fill="none"/><rect x="182" y="58" width="16" height="4" rx="2" fill="${F.schatten}"/>`}
    <path d="M262 41 q3 -9 15 -8 l5 10z" fill="${F.schatten}"/>
    <path d="M392 54 C414 56 432 64 443 79 C424 76 404 68 392 54Z" fill="#fff6d8"/>
    <path d="M20 47 C15 41 12 37 13 33 C28 36 46 36 64 33 L58 40 Z" fill="${F.unten}"/><ellipse cx="25" cy="64" rx="8" ry="7" fill="#e0402a"/>`
  // Einkäufe: Tüten auf dem Heck festgezurrt, Baguette aus dem Fenster
  const pack = !m && menge ? `<g>${menge > 1 ? '<path d="M66 31 h15 l1 16 h-17z" fill="#f2d39a"/><path d="M66 31 h15 l.2 3.4 h-15.4z" fill="#d8b06a"/>' : ''}
      ${menge > 2 ? '<path d="M60 26 l-3 -13 M57 14 q-6 -2 -8 -7 M57 14 q0 -7 3 -10 M57 14 q5 -3 9 -3" stroke="#4d9540" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="76" cy="28" r="4.6" fill="#e0402a"/>' : ''}
      <path d="M50 23 h17 l1.4 25 h-20z" fill="#d8a45a"/><path d="M50 23 h17 l.3 4 h-17.6z" fill="#b98336"/><path d="M46 45 Q60 28 86 33" stroke="#4a3a33" stroke-width="2" fill="none"/></g>` : ''
  return (o.licht ? lichtkegel(X(438), Y(72)) : '') + pack +
    `<g transform="matrix(${SXs} 0 0 ${SYs} ${X(0)} ${Y(0)})">${g}</g>` + (m ? '' : auge(X(426), Y(68), 1.9)) +
    `<clipPath id="${id}u"><rect x="0" y="0" width="280" height="${Y(117)}"/></clipPath><g clip-path="url(#${id}u)">${RAD.map((x) => `<circle cx="${X(x)}" cy="${100 - R}" r="24" fill="#14161c"/>`).join('')}</g>` +
    RAD.map((x) => reifen(X(x), 100 - R, R, { mini: m, felge: '#e6e9ee' })).join('') +
    (m ? '' : tafel(o.schild, X(160), Y(10)))
}

/* ---------- Fahrrad ---------- */
function fahrrad(F: Toene, o: AutoOptionen) {
  const m = o.mini, menge = o.tueten ?? 0, w = m ? 9 : 6.5, H = [80, 71], V = [200, 71], R = m ? 26 : 27
  const rad = ([x, y]: number[]) => `<g transform="translate(${x} ${y})"><circle class="v-reifen" r="${R}" fill="none" stroke="#262222" stroke-width="${m ? 7 : 5}"/><g class="auto-felge">${m ? '' : `<circle r="${R - 4}" fill="none" stroke="#c3c9d1" stroke-width="2"/>` + [0, 30, 60, 90, 120, 150].map((a) => `<path d="M0 ${-R + 4} V${R - 4}" stroke="#aeb5be" stroke-width="1.2" transform="rotate(${a})"/>`).join('')}<circle r="${m ? 5 : 4}" fill="#8b929c"/></g></g>`
  const korb = `<path d="M193 22 H235 L229 48 H199 Z" fill="#c98a4b"/>${m ? '' : '<path d="M195 30 H233 M197 39 H231 M204 23 l3 25 M214 23 v25 M224 23 l-3 25" stroke="#96602b" stroke-width="1.8"/>'}<rect x="190" y="19" width="48" height="5.5" rx="2.7" fill="#a96d33"/>`
  return (o.licht ? lichtkegel(214, 56) : '') +
    rad(H) + rad(V) +
    (m ? '' : `<path d="M${H[0] - 31} ${H[1] - 3} A31 31 0 0 1 ${H[0] + 25} ${H[1] - 19} M${V[0] - 25} ${V[1] - 19} A31 31 0 0 1 ${V[0] + 29} ${V[1] - 12}" fill="none" stroke="${F.lack}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M56 37 H112 M60 38 L79 70" stroke="#6b7280" stroke-width="3.2" stroke-linecap="round" fill="none"/>`) +
    (menge > 2 && !m ? '<path d="M58 40 h34 l3 27 q-20 5 -40 0z" fill="#8a4b2a"/><path d="M58 40 h34 l1.4 11 q-18 6 -36.6 0z" fill="#a9623a"/><rect x="72" y="50" width="6" height="7" rx="2" fill="#f6b81c"/>' : '') +
    `<path d="M${H} L134 76 L118 34 M${H} L121 46" stroke="${F.schatten}" stroke-width="${w * .75}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
     <path d="M134 76 C160 74 174 62 184 44 M124 56 C146 58 168 48 182 36" stroke="${F.lack}" stroke-width="${w}" fill="none" stroke-linecap="round"/><path d="M134 76 L119 34" stroke="${F.lack}" stroke-width="${w}" stroke-linecap="round"/>
     <path d="M179 24 L187 50 L${V}" stroke="${F.lack}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    (m ? '' : `<path d="M136 60 C158 58 170 50 180 42" stroke="${F.glanz}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`) +
    `<path d="M180 26 L177 13 Q168 9 158 14" stroke="#6b7280" stroke-width="${m ? 6 : 4.5}" fill="none" stroke-linecap="round"/><path d="M166 11.5 L156 15" stroke="#4a3a33" stroke-width="${m ? 8 : 7}" stroke-linecap="round"/>
     <path d="M102 28 C108 24 124 26 136 29 C138 33 128 35 120 36 C110 37 100 36 102 28 Z" fill="#4a2f20"/>
     <circle cx="134" cy="76" r="${m ? 7 : 8.5}" fill="#c3c9d1"/><circle cx="134" cy="76" r="4" fill="#6b7280"/>` +
    (m ? '' : `<path d="M134 76 L126 91" stroke="#6b7280" stroke-width="3.6" stroke-linecap="round"/><path d="M119 92 h13" stroke="#2f2a2a" stroke-width="4" stroke-linecap="round"/>`) +
    (m ? '' : einkauf(menge, 196, 21, 38)) + korb +
    `<circle cx="207" cy="56" r="${m ? 6 : 6.5}" fill="#fff6d8" stroke="#8b929c" stroke-width="1.8"/>${m ? '' : auge(209, 56)}` +
    (m ? '' : tafel(o.schild, 66, 37, 22))
}

/* ---------- Motorroller ---------- */
function roller(F: Toene, o: AutoOptionen) {
  const id = `r${++vz}`, m = o.mini, menge = o.tueten ?? 0, R = 18
  const HECK = 'M44 80 C42 56 60 42 88 40 L130 41 C140 48 139 66 136 80 L128 88 L96 88 Q92 62 74 62 Q56 62 54 84 Z'
  return (o.licht ? lichtkegel(208, 13) : '') +
    reifen(76, 100 - R, R, { mini: true, weisswand: true, felge: '#dfe3e8' }) + reifen(208, 100 - R, R, { mini: true, weisswand: true, felge: '#dfe3e8' }) +
    `<path d="M184 30 L206 80" stroke="#8b929c" stroke-width="6" stroke-linecap="round"/>
    <path d="M184 76 C184 58 200 52 214 58 C226 63 232 74 230 84 C220 74 202 70 184 76 Z" fill="${F.lack}"/>
    <path d="M124 78 L160 78 C168 78 170 66 174 48 L182 14 L193 16 L188 50 C184 74 178 89 162 89 L124 89 Z" fill="${F.lack}"/><path d="M124 83 L162 83 C176 83 181 64 185 44 L191 16 L193 16 L188 50 C184 74 178 89 162 89 L124 89 Z" fill="${F.schatten}" opacity=".6"/>
    <clipPath id="${id}"><path d="${HECK}"/></clipPath><path d="${HECK}" fill="${F.lack}"/><g clip-path="url(#${id})"><path d="M40 78 H140 V90 H40Z" fill="${F.schatten}" opacity=".6"/></g>` +
    (m ? '' : `<path d="M58 56 C68 47 82 45 104 45" stroke="${F.glanz}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M104 58 h20 M105 64 h19 M106 70 h18" stroke="${F.schatten}" stroke-width="2.4" stroke-linecap="round"/><path d="M126 77 H160" stroke="#3a3330" stroke-width="3" stroke-linecap="round"/>`) +
    `<path d="M80 40 C78 31 86 29 100 30 C116 31 130 30 136 35 C138 40 134 42 128 42 L84 42 Z" fill="#4a2f20"/>
    <path d="M44 62 q-5 1 -4 9 h6z" fill="#c8311f"/>
    <path d="M40 40 H82 M52 41 L62 48" stroke="#8b929c" stroke-width="3.6" stroke-linecap="round" fill="none"/>` +
    (m ? '' : einkauf(menge, 40, 17, 36)) +
    `<path d="M36 14 H80 L78 38 H38 Z" fill="#c98a4b"/>${m ? '' : '<path d="M37 22 H79 M37.6 30 H78.4" stroke="#96602b" stroke-width="2"/>'}<path d="M36 14 h5 l1 24 h-4z M80 14 h-5 l-1 24 h4z" fill="#a96d33"/>
    <path d="M178 6 C184 -2 200 -1 206 6 C209 12 206 20 198 21 L184 21 C178 18 175 12 178 6 Z" fill="${F.lack}"/><path d="M184 6 L166 5" stroke="#4a3a33" stroke-width="${m ? 8 : 7}" stroke-linecap="round"/>
    ${m ? '' : `<path d="M182 0 L176 -15" stroke="#8b929c" stroke-width="2.4"/><ellipse cx="174" cy="-18" rx="6.5" ry="6" fill="#c4dcf5" stroke="#8b929c" stroke-width="2"/>`}
    <ellipse cx="205" cy="12" rx="6" ry="7.6" fill="#fff6d8" stroke="#aab0b8" stroke-width="1.8"/>${m ? '' : auge(207, 12)}` +
    (m ? '' : tafel(o.schild, 46, 15, 24))
}

/* ---------- Der Küchenwichtel, nur beim Einkaufswagen (Patricks Wunsch) ---------- */
/** Kopf des Topfguckers mit Kochmütze. (x, y) = Gesichtsmitte, s = Maßstab */
function kopf(x: number, y: number, s: number) {
  const b = 16
  return `<g class="v-kopf"><g transform="translate(${x} ${y}) scale(${s}) translate(-256 -300)">
    <ellipse cx="256" cy="304" rx="92" ry="70" fill="#f8d3bb"/>
    <circle cx="${196 + b}" cy="318" r="15" fill="#f2a08c" opacity=".6"/><circle cx="${316 + b * .8}" cy="318" r="14" fill="#f2a08c" opacity=".6"/>
    <path d="M${232 + b} 346 q26 22 50 0" stroke="#a8543f" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M180 250 C138 240 132 170 180 152 C184 100 246 86 266 120 C292 84 362 100 352 156 C392 176 380 240 334 250 Z" fill="#fff" stroke="#e3ccc0" stroke-width="8"/>
    <path d="M168 230 L344 230 L340 274 C300 262 212 262 172 274 Z" fill="#fff" stroke="#e3ccc0" stroke-width="8" stroke-linejoin="round"/>
    <path d="M214 236 v28 M256 236 v26 M298 236 v28" stroke="#e3ccc0" stroke-width="6"/>
    <circle cx="${218 + b}" cy="298" r="12" fill="#2a1d18"/><circle cx="${222 + b}" cy="293" r="4" fill="#fff"/>
    <circle cx="${294 + b}" cy="298" r="12" fill="#2a1d18"/><circle cx="${298 + b}" cy="293" r="4" fill="#fff"/>
    <ellipse cx="${256 + b * 1.3}" cy="322" rx="27" ry="23" fill="#ec937a"/><ellipse cx="${248 + b * 1.3}" cy="313" rx="8" ry="6" fill="#fff" opacity=".5"/></g></g>`
}
const HAUT = '#f8d3bb', JACKE = '#fffdf9', NAHT = '#d9c0b3', HOSE = '#4a5f8a', SCHUH = '#5b3a24'
const glied = (d: string, f: string, w: number) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
/** Kochjacke mit rotem Halstuch: Hüfte (hx, hy) bis Hals (sx, sy) */
function rumpf(hx: number, hy: number, sx: number, sy: number) {
  return `<path d="M${hx - 13} ${hy + 3} C${hx - 15} ${(hy + sy) / 2} ${sx - 13} ${sy + 4} ${sx - 6} ${sy} L${sx + 7} ${sy} C${sx + 14} ${sy + 5} ${hx + 15} ${(hy + sy) / 2 + 3} ${hx + 12} ${hy + 3} Q${hx} ${hy + 7} ${hx - 13} ${hy + 3} Z" fill="${JACKE}" stroke="${NAHT}" stroke-width="1.4"/>
    <circle cx="${(hx + sx) / 2 + 6}" cy="${(hy + sy) / 2 - 1}" r="1.3" fill="${NAHT}"/><circle cx="${(hx + sx) / 2 + 5}" cy="${(hy + sy) / 2 + 7}" r="1.3" fill="${NAHT}"/>`
}
const tuch = (x: number, y: number) => `<path d="M${x - 9} ${y - 2} Q${x + 1} ${y + 5} ${x + 11} ${y - 2} L${x + 9} ${y + 4} Q${x} ${y + 9} ${x - 8} ${y + 4} Z" fill="#d23f27"/>`

/* ---------- Zu Fuß mit Einkaufswagen ---------- */
function zufuss(F: Toene, o: AutoOptionen) {
  const m = o.mini, menge = o.tueten ?? 0, g = m ? 5 : 2.2, w = m ? 7 : 5
  const rolle = (x: number) => `<g transform="translate(${x} 92)"><path d="M0 0 V-8" stroke="#6b7280" stroke-width="4"/><circle r="8" fill="#262222"/><g class="auto-felge"><circle r="4.2" fill="#d3d8df"/><path d="M-3 0 H3" stroke="#8b929c" stroke-width="1.6"/></g></g>`
  const wagen = (o.licht ? lichtkegel(232, 42) : '') + (m ? '' : einkauf(menge, 136, 30, 78)) +
    (!m && menge > 1 ? '<path d="M150 36 h20 l1 26 h-22z" fill="#f2d39a"/><circle cx="190" cy="54" r="7" fill="#7dbb6c"/>' : '') +
    `<path d="M126 28 H230 L218 68 H140 Z" fill="#dfe5ec" fill-opacity="${m ? 1 : .45}"/>
    <path d="M${m ? '129 48 H224' : '129 38 H227 M132 48 H224 M136 58 H221'} M${m ? '158 28 L162 68 M196 28 L194 68' : '146 28 L154 68 M164 28 L168 68 M182 28 V68 M200 28 L196 68 M216 28 L208 68'}" stroke="#8b95a3" stroke-width="${g}" fill="none"/>
    <path d="M126 28 H230 L218 68 H140 Z" fill="none" stroke="${F.lack}" stroke-width="${w}" stroke-linejoin="round"/>
    <path d="M140 68 C132 76 134 84 142 84 H218" stroke="${F.schatten}" stroke-width="${w}" fill="none" stroke-linecap="round"/>
    <path d="M127 29 L112 22" stroke="#6b7280" stroke-width="5" stroke-linecap="round"/><path d="M117 24.5 L106 20" stroke="${F.lack}" stroke-width="${m ? 11 : 9}" stroke-linecap="round"/>
    ${rolle(146)}${rolle(212)}<rect x="216" y="80" width="11" height="8" rx="3" fill="${F.lack}"/>
    ${m ? '' : `<circle cx="228" cy="42" r="6.5" fill="#fff6d8" stroke="${F.schatten}" stroke-width="2"/>${auge(230, 42)}`}` + (m ? '' : tafel(o.schild, 219, 27, 14))
  // Im kleinen Symbol wäre er nicht zu erkennen, dort steht nur der Wagen
  if (m) return `<g transform="translate(140 100) scale(1.2) translate(-168 -100)">${wagen}</g>`
  return `<g class="v-bein h">${glied('M74 70 L64 92', mische(HOSE, '#101a3a', .3), 10)}${glied('M63 96 h8', SCHUH, 8)}</g><g class="v-bein v">${glied('M76 70 L88 92', HOSE, 10)}${glied('M87 96 h9', SCHUH, 8)}</g>` +
    wagen + rumpf(75, 70, 80, 36) + glied('M82 44 L98 40 L108 24', JACKE, 9) + `<circle cx="109" cy="22" r="5" fill="${HAUT}"/>` + kopf(84, 18, .185) + tuch(81, 35)
}

/* ---------- Übersicht ---------- */
export type VehikelId = 'auto' | 'bulli' | 'flitzer' | 'rad' | 'roller' | 'fuss'
type Vehikel = { id: VehikelId; name: string; farbe: string; malen: (f: Toene, o: AutoOptionen) => string; box: string }

/** farbe = Vorgabe, box = Ausschnitt fürs kleine Symbol */
export const VEHIKEL: Vehikel[] = [
  { id: 'auto', name: 'Unser 206+', farbe: '#1f5fd1', malen: (f, o) => autoInhalt({ ...o, farben: f }), box: '34 4 212 110' },
  { id: 'bulli', name: 'Bulli', farbe: '#2a9d98', malen: bulli, box: '28 -4 206 118' },
  { id: 'flitzer', name: 'Sportwagen', farbe: '#d23f27', malen: flitzer, box: '30 12 220 102' },
  { id: 'rad', name: 'Fahrrad', farbe: '#3f8a3a', malen: fahrrad, box: '48 4 194 110' },
  { id: 'roller', name: 'Motorroller', farbe: '#f2b01e', malen: roller, box: '30 -6 206 120' },
  { id: 'fuss', name: 'Zu Fuß', farbe: '#c2447a', malen: zufuss, box: '56 -4 176 118' },
]
export const vehikelVon = (id: VehikelId) => VEHIKEL.find((v) => v.id === id) ?? VEHIKEL[0]

export const LACKE: [name: string, farbe: string][] = [
  ['Kräftig blau', '#1f5fd1'], ['Türkis', '#2a9d98'], ['Tomatenrot', '#d23f27'], ['Kräutergrün', '#3f8a3a'], ['Salbei', '#86a98a'],
  ['Safrangelb', '#f2b01e'], ['Beere', '#c2447a'], ['Creme', '#ead9b8'], ['Anthrazit', '#474d5a'],
]

/** Großes Bild für Landstraße und „Alles im Wagen!" */
export function vehikelBild(id: VehikelId, farbe: string, opt: AutoOptionen = {}) {
  return `<svg viewBox="30 -30 220 135" xmlns="http://www.w3.org/2000/svg">${vehikelVon(id).malen(toene(farbe), opt)}</svg>`
}

/** Kleines Symbol: Vehikel auf einem Stück Straße, Unterkante bündig */
export function vehikelSymbol(id: VehikelId, farbe: string) {
  const v = vehikelVon(id), [x, , b] = v.box.split(' ')
  return `<svg viewBox="${v.box}" xmlns="http://www.w3.org/2000/svg"><rect class="auto-strasse" x="${x}" y="104" width="${b}" height="8" rx="4"/>${v.malen(toene(farbe), { mini: true })}</svg>`
}
