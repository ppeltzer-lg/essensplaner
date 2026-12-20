import type { Jahreszeit } from './stimmung'

/*
 * Der Küchenwichtel (Topfgucker mit Kochmütze) als SVG-Text, mit kleinen
 * Extras je Jahreszeit und müden Augen in der Nacht. Gleiche Formen wie
 * src/assets/kuechenwichtel.svg. Wird inline gezeigt und fürs Teilen-Bild
 * auf eine Leinwand gemalt.
 */
const DAMPF = `<path class="w-dampf" d="M140 140 c-18 -22 18 -34 0 -60" stroke="#efdcd2" stroke-width="12" fill="none" stroke-linecap="round"/><path class="w-dampf w-dampf2" d="M372 150 c-18 -22 18 -34 0 -60" stroke="#efdcd2" stroke-width="12" fill="none" stroke-linecap="round"/>`
const KOPF = `<g transform="translate(372 250) rotate(26)"><rect x="-7" y="-10" width="14" height="150" rx="7" fill="#c98a4b"/><ellipse cx="0" cy="-42" rx="26" ry="38" fill="#c98a4b"/><ellipse cx="0" cy="-44" rx="17" ry="27" fill="#a96d33" opacity=".35"/></g><ellipse cx="256" cy="300" rx="92" ry="70" fill="#f8d3bb"/><circle cx="198" cy="316" r="14" fill="#f2a08c" opacity=".55"/><circle cx="314" cy="316" r="14" fill="#f2a08c" opacity=".55"/><path d="M180 250 C138 240 132 170 180 152 C184 100 246 86 266 120 C292 84 362 100 352 156 C392 176 380 240 334 250 Z" fill="#fff" stroke="#d9b8a8" stroke-width="8"/><path d="M168 230 L344 230 L340 274 C300 262 212 262 172 274 Z" fill="#fff" stroke="#d9b8a8" stroke-width="8" stroke-linejoin="round"/><path d="M214 236 v28 M256 236 v26 M298 236 v28" stroke="#d9b8a8" stroke-width="5"/>`
const AUGEN_WACH = `<circle cx="218" cy="298" r="10" fill="#2a1d18"/><circle cx="221" cy="294" r="3" fill="#fff"/><circle cx="294" cy="298" r="10" fill="#2a1d18"/><circle cx="297" cy="294" r="3" fill="#fff"/>`
const AUGEN_MUEDE = `<path d="M206 298 q12 10 24 0 M282 298 q12 10 24 0" stroke="#2a1d18" stroke-width="6" fill="none" stroke-linecap="round"/>`
const TOPF = `<path d="M100 340 L412 340 L396 448 C392 474 372 490 346 490 L166 490 C140 490 120 474 116 448 Z" fill="#d23f27"/><path d="M300 340 L412 340 L396 448 C392 474 372 490 346 490 L300 490 Z" fill="#a92f1b" opacity=".35"/><rect x="80" y="326" width="352" height="34" rx="17" fill="#a92f1b"/><rect x="56" y="378" width="44" height="22" rx="11" fill="#a92f1b"/><rect x="412" y="378" width="44" height="22" rx="11" fill="#a92f1b"/><ellipse cx="256" cy="322" rx="28" ry="24" fill="#ec937a"/><ellipse cx="247" cy="313" rx="8" ry="6" fill="#fff" opacity=".5"/><circle cx="160" cy="420" r="16" fill="#fff" opacity=".2"/><circle cx="196" cy="450" r="9" fill="#fff" opacity=".2"/>`
const EXTRA: Record<Jahreszeit, string> = {
  // Schal über dem Topfrand und Schnee auf der Mütze
  winter: `<path d="M138 318 C200 344 312 344 374 318 L380 356 C312 382 200 382 132 356 Z" fill="#2f6b3a"/><path d="M150 330 C210 352 302 352 362 330" stroke="#fff" stroke-width="7" fill="none" stroke-dasharray="16 14" opacity=".85"/><path d="M320 350 l26 6 l-12 92 l-30 -4 Z" fill="#2f6b3a"/><path d="M326 372 l24 4 M322 398 l24 4 M318 424 l24 4" stroke="#fff" stroke-width="6" opacity=".85"/><path d="M306 446 l-4 14 M314 447 l-2 14 M322 448 l0 14 M330 449 l2 13" stroke="#2f6b3a" stroke-width="5" stroke-linecap="round"/><path d="M182 156 C186 110 244 96 266 126 C292 92 350 104 348 150 C330 136 300 132 266 140 C236 130 204 136 182 156 Z" fill="#fff" stroke="#d9e6f2" stroke-width="5"/>`,
  // Basilikumzweig an der Mütze
  fruehling: `<path d="M318 112 C324 92 330 80 340 70" stroke="#2f6b3a" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="350" cy="84" rx="20" ry="11" fill="#58a55c" transform="rotate(-30 350 84)"/><ellipse cx="318" cy="76" rx="17" ry="10" fill="#6cbf6a" transform="rotate(40 318 76)"/><ellipse cx="338" cy="58" rx="14" ry="8" fill="#58a55c" transform="rotate(-70 338 58)"/>`,
  // Kirschtomate auf der Mütze
  sommer: `<circle cx="330" cy="104" r="22" fill="#e0402a"/><circle cx="323" cy="97" r="6" fill="#fff" opacity=".45"/><path d="M330 84 l-10 -8 M330 84 l10 -9 M330 84 l0 -12 M330 84 l-13 2 M330 84 l13 2" stroke="#2f6b3a" stroke-width="5" stroke-linecap="round"/>`,
  // Herbstblatt an der Mütze
  herbst: `<g transform="translate(196 126) rotate(-24)"><path d="M0 -30 L8 -12 L26 -18 L16 0 L30 10 L10 12 L8 30 L0 18 L-8 30 L-10 12 L-30 10 L-16 0 L-26 -18 L-8 -12 Z" fill="#e07a1f" stroke="#b85c10" stroke-width="3" stroke-linejoin="round"/><path d="M0 -20 V34" stroke="#b85c10" stroke-width="3"/></g>`,
}
const ZZZ = `<text x="372" y="214" font-family="Outfit Variable, sans-serif" font-weight="800" font-size="44" fill="#fff" opacity=".9">z</text><text x="404" y="176" font-family="Outfit Variable, sans-serif" font-weight="800" font-size="30" fill="#fff" opacity=".7">z</text>`

export function wichtelSvg({ saison, muede = false }: { saison?: Jahreszeit; muede?: boolean } = {}): string {
  // Der Basilikumzweig ragt etwas über die Mütze hinaus
  const oben = saison === 'fruehling' ? 30 : 40
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 ${oben} 440 ${510 - oben}">${DAMPF}${KOPF}${muede ? AUGEN_MUEDE : AUGEN_WACH}${TOPF}${saison ? EXTRA[saison] : ''}${muede ? ZZZ : ''}</svg>`
}
