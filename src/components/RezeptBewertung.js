import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { SterneAnzeige, SterneWahl } from './Sterne';
import { useAuth } from '../lib/auth';
import { berechneWertungen, bewerteRezept, ladeBewertungen, loescheBewertung, wertungVon } from '../lib/bewertungen';
import { alsDatum } from '../lib/plan';
import { fehlertext } from '../lib/supabase';
/** Sterne im Rezept: Schnitt, selbst bewerten und die bisherigen Wertungen */
export default function RezeptBewertung({ rezeptId }) {
    const { haushalt } = useAuth();
    const [liste, setListe] = useState(null);
    const [offen, setOffen] = useState(false);
    const [verlauf, setVerlauf] = useState(false);
    const [fehler, setFehler] = useState('');
    useEffect(() => { ladeBewertungen(rezeptId).then(setListe).catch(() => setListe([])); }, [rezeptId]);
    const echte = useMemo(() => liste?.filter((b) => b.sterne !== null) ?? [], [liste]);
    const w = useMemo(() => wertungVon(berechneWertungen(echte), rezeptId), [echte, rezeptId]);
    if (!liste || !haushalt)
        return null;
    async function neu(sterne) {
        try {
            const b = await bewerteRezept(haushalt.id, rezeptId, sterne);
            setListe([b, ...liste]);
            setOffen(false);
            setFehler('');
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
    }
    async function weg(id) {
        try {
            await loescheBewertung(id);
            setListe(liste.filter((b) => b.id !== id));
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
    }
    return (_jsxs("section", { className: "rezeptsterne card", children: [_jsxs("div", { className: "kopf", children: [_jsx(SterneAnzeige, { w: w, groesse: 20 }), !offen && _jsx("button", { type: "button", className: "btn ghost klein", onClick: () => setOffen(true), children: "\u2605 Bewerten" })] }), offen && (_jsxs("div", { className: "stack-s", children: [_jsx("p", { className: "muted klein", children: "Wie hat es euch geschmeckt?" }), _jsx(SterneWahl, { wert: null, onWahl: neu }), _jsx("button", { type: "button", className: "bw-nicht", onClick: () => setOffen(false), children: "Abbrechen" })] })), fehler && _jsx("div", { className: "error", children: fehler }), echte.length > 0 && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "bw-nicht", "aria-expanded": verlauf, onClick: () => setVerlauf(!verlauf), children: verlauf ? 'Verlauf ausblenden' : `Alle ${echte.length} ${echte.length === 1 ? 'Bewertung' : 'Bewertungen'} ansehen` }), verlauf && (_jsx("ul", { className: "bw-verlauf", children: echte.map((b) => (_jsxs("li", { children: [_jsx("span", { children: alsDatum(b.datum).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' }) }), _jsxs("span", { className: "bw-st", "aria-label": `${b.sterne} Sterne`, children: ['★'.repeat(b.sterne), _jsx("i", { children: '★'.repeat(5 - b.sterne) })] }), _jsx("button", { type: "button", onClick: () => weg(b.id), "aria-label": "Bewertung l\u00F6schen", children: "\u2715" })] }, b.id))) }))] }))] }));
}
