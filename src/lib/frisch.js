import { useEffect, useState } from 'react';
const PAUSE_MS = 20_000;
/**
 * Zähler, der hochzählt, sobald die App nach einer Pause (≥ 20 s im
 * Hintergrund) wieder vorne ist. Als Abhängigkeit in useEffect genutzt,
 * lädt eine Seite dann frisch – so sieht man, was das andere Handy
 * inzwischen gespeichert hat, ohne die App neu zu starten.
 */
export function useFrisch() {
    const [zaehler, setZaehler] = useState(0);
    useEffect(() => {
        let weg = document.visibilityState === 'hidden' ? Date.now() : 0;
        const wechsel = () => {
            if (document.visibilityState === 'hidden') {
                weg = Date.now();
                return;
            }
            if (weg && Date.now() - weg >= PAUSE_MS)
                setZaehler((z) => z + 1);
            weg = 0;
        };
        document.addEventListener('visibilitychange', wechsel);
        return () => document.removeEventListener('visibilitychange', wechsel);
    }, []);
    return zaehler;
}
