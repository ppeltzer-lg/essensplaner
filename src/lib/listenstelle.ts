/** Merkt sich, wo man in der Rezeptliste war, solange man sich nur Rezepte ansieht. */

const KEY = 'essensplaner-rezeptstelle'

export type Stelle = {
  y: number
  /** Angetipptes Rezept und sein Abstand zum oberen Bildschirmrand */
  id: string
  oben: number
}

export function merkeStelle(s: Stelle) {
  try { sessionStorage.setItem(KEY, JSON.stringify(s)) } catch { /* egal */ }
}

export function liesStelle(): Stelle | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') } catch { return null }
}

export function vergissStelle() {
  try { sessionStorage.removeItem(KEY) } catch { /* egal */ }
}

/** Abstand zum Seitenanfang; anders als getBoundingClientRect unabhängig von laufenden Einblend-Animationen */
export function abstandOben(el: HTMLElement): number {
  let y = 0
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop
  return y
}
