import { useCallback, useEffect, useState } from 'react';
import { ladeAbteilungen, ladeKategorien, ladeZutaten } from './rezepte';
let cache = null;
const hoerer = new Set();
export async function stammdatenNeuLaden() {
    const [kategorien, abteilungen, zutaten] = await Promise.all([ladeKategorien(), ladeAbteilungen(), ladeZutaten()]);
    cache = { kategorien, abteilungen, zutaten };
    hoerer.forEach((h) => h(cache));
    return cache;
}
/** Kategorien, Abteilungen und Zutatenkatalog – einmal geladen, überall verfügbar */
export function useStammdaten() {
    const [daten, setDaten] = useState(cache);
    const [fehler, setFehler] = useState(null);
    useEffect(() => {
        hoerer.add(setDaten);
        if (!cache)
            stammdatenNeuLaden().catch(setFehler);
        return () => { hoerer.delete(setDaten); };
    }, []);
    const neuLaden = useCallback(() => stammdatenNeuLaden(), []);
    return { daten, fehler, neuLaden };
}
