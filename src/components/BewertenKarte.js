import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import RezeptBild, { gerichtEmoji } from './RezeptBild';
import { SterneWahl } from './Sterne';
import { useAuth } from '../lib/auth';
import { bewerteTag, ladeOffene, loescheBewertung } from '../lib/bewertungen';
import { heuteIso, tageZwischen, wochentag } from '../lib/plan';
import { fehlertext } from '../lib/supabase';
function wann(datum) {
    const t = tageZwischen(datum, heuteIso());
    if (t === 0)
        return 'heute';
    if (t === 1)
        return 'gestern';
    if (t === 2)
        return 'vorgestern';
    return `am ${wochentag(datum, true)}`;
}
/**
 * Fragt nach dem Essen aktiv nach: „Wie war’s gestern?“
 * Zeigt immer nur ein Gericht, danach das nächste offene.
 */
export default function BewertenKarte({ onBewertet }) {
    const { haushalt } = useAuth();
    const [offen, setOffen] = useState(null);
    const [fertig, setFertig] = useState(null);
    const [fehler, setFehler] = useState('');
    const [laeuft, setLaeuft] = useState(false);
    useEffect(() => { ladeOffene().then(setOffen).catch(() => setOffen([])); }, []);
    if (!haushalt || !offen)
        return null;
    const o = offen[0];
    async function speichern(sterne) {
        if (!o || laeuft)
            return;
        setLaeuft(true);
        try {
            const b = await bewerteTag(haushalt.id, o.eintrag, sterne);
            setOffen(offen.slice(1));
            setFertig({ o, b });
            setFehler('');
            onBewertet?.();
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
        finally {
            setLaeuft(false);
        }
    }
    async function rueckgaengig() {
        if (!fertig)
            return;
        try {
            await loescheBewertung(fertig.b.id);
            setOffen([fertig.o, ...offen]);
            setFertig(null);
            onBewertet?.();
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
    }
    if (fertig && (!o || fertig.b.sterne !== null)) {
        const s = fertig.b.sterne;
        return (_jsxs("section", { className: "bewerten card danke", "aria-live": "polite", children: [_jsxs("p", { children: [s === null ? _jsxs(_Fragment, { children: ["Alles klar, \u201E", fertig.o.rezept.name, "\u201C z\u00E4hlt nicht."] })
                            : _jsxs(_Fragment, { children: [_jsx("b", { children: "Danke!" }), " ", '★'.repeat(s), '☆'.repeat(5 - s), " f\u00FCr \u201E", fertig.o.rezept.name, "\u201C."] }), o ? '' : s !== null && s <= 2 ? ' Das kommt seltener in die Vorschläge.' : s !== null && s >= 4 ? ' Das kommt öfter in die Vorschläge.' : ''] }), _jsxs("div", { className: "row", children: [_jsx("button", { type: "button", className: "btn ghost klein", onClick: rueckgaengig, children: "R\u00FCckg\u00E4ngig" }), o && _jsxs("button", { type: "button", className: "btn klein", onClick: () => setFertig(null), children: ["Weiter (", offen.length, ") \u203A"] })] })] }));
    }
    if (!o)
        return null;
    return (_jsxs("section", { className: "bewerten card", "aria-label": "Essen bewerten", children: [_jsxs("div", { className: "bw-kopf", children: [_jsx("div", { className: "bw-bild", children: _jsx(RezeptBild, { pfad: o.rezept.foto_url, name: o.rezept.name, emoji: gerichtEmoji(o.rezept.name) }) }), _jsxs("div", { style: { minWidth: 0 }, children: [_jsxs("p", { className: "kicker", children: ["Wie war\u2019s ", wann(o.eintrag.datum), "?"] }), _jsx("h3", { className: "vname", children: _jsx(Link, { to: `/rezepte/${o.rezept.id}`, children: o.rezept.name }) }), offen.length > 1 && _jsxs("p", { className: "muted klein", children: ["noch ", offen.length - 1, " weitere", offen.length > 2 ? '' : 's', " offen"] })] })] }), _jsx(SterneWahl, { wert: null, onWahl: speichern, deaktiviert: laeuft }), fehler && _jsx("div", { className: "error", children: fehler }), _jsx("button", { type: "button", className: "bw-nicht", onClick: () => speichern(null), disabled: laeuft, children: "Doch nicht gekocht" })] }));
}
