import { useCallback, useEffect, useState } from 'react'
import { ladeAbteilungen, ladeKategorien, ladeZutaten, type Abteilung, type Kategorie, type Zutat } from './rezepte'

export type Stammdaten = { kategorien: Kategorie[]; abteilungen: Abteilung[]; zutaten: Zutat[] }

let cache: Stammdaten | null = null
const hoerer = new Set<(s: Stammdaten) => void>()

export async function stammdatenNeuLaden(): Promise<Stammdaten> {
  const [kategorien, abteilungen, zutaten] = await Promise.all([ladeKategorien(), ladeAbteilungen(), ladeZutaten()])
  cache = { kategorien, abteilungen, zutaten }
  hoerer.forEach((h) => h(cache!))
  return cache
}

/** Kategorien, Abteilungen und Zutatenkatalog – einmal geladen, überall verfügbar */
export function useStammdaten() {
  const [daten, setDaten] = useState<Stammdaten | null>(cache)
  const [fehler, setFehler] = useState<unknown>(null)

  useEffect(() => {
    hoerer.add(setDaten)
    if (!cache) stammdatenNeuLaden().catch(setFehler)
    return () => { hoerer.delete(setDaten) }
  }, [])

  const neuLaden = useCallback(() => stammdatenNeuLaden(), [])
  return { daten, fehler, neuLaden }
}
