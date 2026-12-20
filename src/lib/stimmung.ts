/**
 * Stimmung für den Kopfbereich: Tageszeit und Jahreszeit.
 * Grob nach Sonnenauf- und -untergang in Deutschland, damit es im Winter
 * schon um halb fünf dämmert und im Sommer erst gegen neun.
 */
export type Tageszeit = 'morgen' | 'tag' | 'abend' | 'nacht'
export type Jahreszeit = 'winter' | 'fruehling' | 'sommer' | 'herbst'

export function jahreszeit(d = new Date()): Jahreszeit {
  const m = d.getMonth() // 0 = Januar
  if (m === 11 || m <= 1) return 'winter'
  if (m <= 4) return 'fruehling'
  if (m <= 7) return 'sommer'
  return 'herbst'
}

// Ungefähre Sonnenzeiten je Monat (Stunde mit Nachkommastellen)
const AUFGANG = [8.2, 7.6, 6.7, 6.6, 5.6, 5.0, 5.3, 6.0, 6.9, 7.7, 7.6, 8.2]
const UNTERGANG = [16.6, 17.5, 18.3, 20.1, 20.9, 21.5, 21.4, 20.6, 19.5, 18.4, 16.6, 16.3]

export function tageszeit(d = new Date()): Tageszeit {
  const h = d.getHours() + d.getMinutes() / 60
  const auf = AUFGANG[d.getMonth()], unter = UNTERGANG[d.getMonth()]
  if (h < auf - 0.5 || h >= unter + 1.5) return 'nacht'
  if (h < auf + 2.5) return 'morgen'
  if (h < unter - 0.75) return 'tag'
  return 'abend'
}

export function gruss(d = new Date()): string {
  const h = d.getHours()
  if (h >= 5 && h < 11) return 'Guten Morgen'
  if (h >= 11 && h < 14) return 'Mahlzeit'
  if (h >= 14 && h < 17) return 'Hallo'
  if (h >= 17 && h < 22) return 'Guten Abend'
  return 'Gute Nacht'
}

/** Besondere Tage, die in der Wochenleiste und im Teilen-Bild stehen */
const FESTTAGE: Record<string, string> = {
  '12-24': 'Heiligabend', '12-25': '1. Weihnachtstag', '12-26': '2. Weihnachtstag',
  '12-31': 'Silvester', '01-01': 'Neujahr',
}
export function festtag(iso: string): string | null {
  return FESTTAGE[iso.slice(5)] ?? null
}
