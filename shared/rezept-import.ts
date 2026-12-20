// Gemeinsame Typen für den Rezept-Import (App + Server-Teil unter /functions)
import type { Kosten } from './entdecken'

export const IMPORT_EINHEITEN = ['g', 'kg', 'ml', 'l', 'Stück', 'EL', 'TL', 'Prise', 'Bund', 'Dose', 'Glas', 'Packung'] as const

export type ImportKatalog = {
  zutaten: string[]
  abteilungen: string[]
  kategorien: { basis: string[]; eiweiss: string[]; zubereitung: string[]; gerichtsart: string[] }
}

export type ImportAnfrage =
  | { art: 'link'; url: string; katalog: ImportKatalog; /** Immer mit Claude auslesen (übersetzen, umrechnen, einordnen) */ ki?: boolean }
  | { art: 'foto'; bilder: { media_type: 'image/jpeg' | 'image/png' | 'image/webp'; data: string }[]; katalog: ImportKatalog }

/** Rezept so, wie es strukturiert (schema.org) auf der Seite steht – noch ungeprüft */
export type RohRezept = {
  name: string
  beschreibung: string
  portionen: number | null
  zeit_minuten: number | null
  ruhezeit_minuten: number | null
  zutaten: string[]
  schritte: string[]
  schlagworte: string[]
  kategorie_text: string[]
  bild_url: string | null
}

export type KiZutat = {
  menge: number | null
  einheit: string | null
  name: string
  notiz: string
  original: string
  abteilung: string
  grundvorrat: boolean
}

/** Rezept, das Claude ausgelesen und schon zugeordnet hat */
export type KiRezept = {
  name: string
  beschreibung: string
  portionen: number | null
  zeit_minuten: number | null
  ruhezeit_minuten: number | null
  mahlzeit: 'hauptgericht' | 'fruehstueck' | 'snack' | 'getraenk'
  aufwand: 'simpel' | 'mittel' | 'aufwaendig'
  umfang: 'leicht' | 'vollwertig'
  aufwaermbar: boolean
  zutaten: KiZutat[]
  schritte: string[]
  kategorien: string[]
  schlagworte: string[]
  hinweis: string | null
}

export type ImportAntwort =
  | { art: 'strukturiert'; quelle: string; roh: RohRezept }
  | { art: 'ki'; quelle: string | null; rezept: KiRezept; bild_url: string | null; kosten?: Kosten }
  | { art: 'fehler'; meldung: string }
