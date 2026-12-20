/*
 * Landstraße für den Kopf der Einkaufsliste: Himmel, Hügel, Bäume, Straße.
 * Markt (links) und Haus mit Wichtel (rechts) sind eigene kleine Bilder,
 * damit sie bei jeder Bildschirmbreite am Rand stehen.
 */
const W = 400, H = 140

function baum(x: number, y: number, s: number, f: string) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2" y="-4" width="4" height="14" fill="#6b4a2a"/><circle cx="0" cy="-14" r="12" fill="${f}"/><circle cx="5" cy="-18" r="5" fill="#fff" opacity=".12"/></g>`
}

export function landstrasse(d: boolean) {
  const himmel = d ? ['#16233a', '#2b3d5c'] : ['#bfdcf7', '#eef6ff']
  const deko = d
    ? [[30, 16], [80, 30], [140, 12], [220, 24], [300, 14], [360, 34], [250, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#fff" opacity=".8"/>`).join('') +
      `<circle cx="330" cy="26" r="11" fill="#f6ecd0"/><circle cx="335" cy="22" r="10" fill="${himmel[0]}"/>`
    : `<circle cx="330" cy="28" r="14" fill="#ffd66b"/><g fill="#fff" opacity=".9"><ellipse cx="90" cy="28" rx="22" ry="8"/><ellipse cx="104" cy="22" rx="14" ry="9"/><ellipse cx="230" cy="40" rx="18" ry="6"/></g>`
  const gruen = d ? '#2c4a33' : ''
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="himmel-${d ? 'd' : 'h'}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${himmel[0]}"/><stop offset="1" stop-color="${himmel[1]}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#himmel-${d ? 'd' : 'h'})"/>${deko}
    <path d="M0 94 C60 66 120 74 180 88 C240 68 320 60 ${W} 84 V${H} H0Z" fill="${d ? '#22382a' : '#a9d39a'}"/>
    <path d="M0 106 C80 88 150 98 220 104 C290 92 350 94 ${W} 102 V${H} H0Z" fill="${d ? '#1c2e22' : '#7dbb6c'}"/>
    ${baum(150, 100, 1, gruen || '#4f9a4a')}${baum(176, 104, .8, gruen || '#3f8a3a')}${baum(262, 98, .9, gruen || '#5aa04a')}
    <rect x="0" y="112" width="${W}" height="${H - 112}" fill="${d ? '#2b2624' : '#6f6a68'}"/>
    <rect x="0" y="112" width="${W}" height="3" fill="${d ? '#3b3532' : '#8b8684'}"/>
    <path d="M0 126 H${W}" stroke="${d ? '#8a7f6a' : '#f4efe6'}" stroke-width="2.5" stroke-dasharray="14 12"/></svg>`
}

export function markt(d: boolean) {
  const streifen = [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${-4 + i * 10} -25 a5 5 0 0 0 10 0" fill="${i % 2 ? '#fff' : '#d23f27'}"/>`).join('')
  return `<svg viewBox="-6 -48 64 50" width="64" height="50" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="-34" width="52" height="34" fill="${d ? '#3b2d28' : '#fff'}" stroke="${d ? '#5a463e' : '#efdcd2'}" stroke-width="2"/>
    <path d="M-4 -34 h60 v9 h-60z" fill="#d23f27"/>${streifen}
    <rect x="-2" y="-46" width="56" height="12" rx="3" fill="#f6b81c"/><text x="26" y="-36.8" text-anchor="middle" font-family="Outfit Variable, Outfit, system-ui" font-weight="800" font-size="9" fill="#5a3a00">MARKT</text>
    <rect x="6" y="-16" width="16" height="16" fill="${d ? '#f6d27a' : '#bcd6f2'}" opacity="${d ? 0.7 : 1}"/><rect x="30" y="-18" width="16" height="18" fill="${d ? '#2a1d18' : '#a9c6e8'}"/></svg>`
}

export function haus(d: boolean, gross = false) {
  const wichtel = `<g transform="translate(12.5 -12) scale(.045) translate(-256 -330)"><ellipse cx="256" cy="300" rx="92" ry="70" fill="#f8d3bb"/><path d="M180 250 C138 240 132 170 180 152 C184 100 246 86 266 120 C292 84 362 100 352 156 C392 176 380 240 334 250 Z" fill="#fff"/><circle cx="218" cy="298" r="12" fill="#2a1d18"/><circle cx="294" cy="298" r="12" fill="#2a1d18"/></g>`
  return `<svg viewBox="-8 -56 60 58" width="${gross ? 120 : 60}" height="${gross ? 116 : 58}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="-32" width="44" height="32" fill="${d ? '#4a3a33' : '#fde6a6'}"/>
    <path d="M-6 -30 L22 -54 L50 -30 Z" fill="#a92f1b"/><rect x="32" y="-50" width="6" height="12" fill="#6b5a52"/>
    <rect x="6" y="-24" width="13" height="12" rx="2" fill="${d ? '#f6d27a' : '#bcd6f2'}"/>${wichtel}
    <rect x="25" y="-20" width="12" height="20" rx="2" fill="#2f6b3a"/><circle cx="34" cy="-10" r="1.3" fill="#f6b81c"/></svg>`
}
