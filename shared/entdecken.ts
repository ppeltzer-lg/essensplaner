// Gemeinsame Typen für „Entdecken“ (App + Server-Teil unter /functions)

export const ANZAHLEN = [3, 5, 10] as const
export type Anzahl = (typeof ANZAHLEN)[number]

/** „Mehr wie das hier“: wonach ähnlich? */
export type Richtung = 'art' | 'zutat' | 'neu'

export type Auftrag =
  | { art: 'kategorie'; name: string; beschreibung: string }
  | { art: 'frei'; text: string }
  | {
    art: 'aehnlich'
    richtung: Richtung
    rezept: { name: string; beschreibung: string; kategorien: string[]; zutaten: string[] }
  }

export type EntdeckenAnfrage = {
  anzahl: Anzahl
  auftrag: Auftrag
  /** Was es schon gibt – damit nichts doppelt vorgeschlagen wird */
  sammlung: { name: string; quelle: string | null }[]
  /** Gerichte mit 4 Sternen und mehr */
  lieblinge: string[]
}

/** Ein Fund aus dem Netz, wie Claude ihn abgibt (noch nicht geprüft) */
export type Fund = {
  name: string
  beschreibung: string
  url: string
  sprache: 'de' | 'en' | 'andere'
  zeit_minuten: number | null
  hauptzutaten: string[]
  warum: string
}

export type Kosten = {
  usd: number
  eingabe_tokens: number
  ausgabe_tokens: number
  suchen: number
  modell: string
}

/** Zeilen der Antwort (eine JSON-Zeile je Nachricht, damit die Verbindung offen bleibt) */
export type EntdeckenZeile =
  | { typ: 'status'; text: string }
  | { typ: 'fertig'; funde: Fund[]; kosten: Kosten }
  | { typ: 'fehler'; meldung: string; kosten?: Kosten }

/** Antwort von /api/vorschau – ob ein Link wirklich ein Rezept ist und welches Foto es hat */
export type Vorschau = {
  erreichbar: boolean
  rezept: boolean
  bild_url: string | null
  titel: string | null
}
