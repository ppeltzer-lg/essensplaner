import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { gerichtEmoji } from '../components/RezeptBild';
import { useFrisch } from '../lib/frisch';
import { useAuth } from '../lib/auth';
import { SCHICHTEN, alsDatum, heuteIso, isoDatum, ladePlan, plusTage, setzeTag } from '../lib/plan';
import { ladeRezepte } from '../lib/rezepte';
import { fehlertext } from '../lib/supabase';
const KLASSE = { frei: 'fe', frueh: 'fr', spaet: 'sp' };
const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
/** Alle Tage, die im Monatsraster zu sehen sind (Montag bis Sonntag) */
function raster(jahr, monat) {
    const erster = new Date(jahr, monat, 1, 12);
    const start = plusTage(isoDatum(erster), -((erster.getDay() + 6) % 7));
    const letzter = new Date(jahr, monat + 1, 0, 12);
    const ende = plusTage(isoDatum(letzter), 6 - ((letzter.getDay() + 6) % 7));
    const tage = [];
    for (let d = start; d <= ende; d = plusTage(d, 1))
        tage.push(d);
    return tage;
}
export default function Kalender() {
    const { haushalt } = useAuth();
    const jetzt = new Date();
    const [monat, setMonat] = useState({ j: jetzt.getFullYear(), m: jetzt.getMonth() });
    const [pinsel, setPinsel] = useState('frueh');
    const [plan, setPlan] = useState(new Map());
    const [rezepte, setRezepte] = useState(new Map());
    const [laedt, setLaedt] = useState(true);
    const [fehler, setFehler] = useState('');
    const tage = useMemo(() => raster(monat.j, monat.m), [monat]);
    const heute = heuteIso();
    const frisch = useFrisch();
    useEffect(() => {
        ladeRezepte().then((r) => setRezepte(new Map(r.map((x) => [x.id, x])))).catch(() => { });
    }, [frisch]);
    useEffect(() => {
        let aktiv = true;
        setLaedt(true);
        ladePlan(tage[0], tage[tage.length - 1])
            .then((p) => { if (aktiv)
            setPlan((alt) => { const m = new Map(alt); p.forEach((e) => m.set(e.datum, e)); return m; }); })
            .catch((e) => setFehler(fehlertext(e)))
            .finally(() => aktiv && setLaedt(false));
        return () => { aktiv = false; };
    }, [tage, frisch]);
    async function tippe(d) {
        if (!haushalt)
            return;
        const alt = plan.get(d);
        const neu = pinsel === 'leeren' || alt?.schicht === pinsel ? null : pinsel;
        if ((alt?.schicht ?? null) === neu)
            return;
        // Neue Schicht = Vorauswahl gilt wieder (Aufwand/Umfang zurück auf automatisch)
        const felder = { schicht: neu, aufwand: null, umfang: null };
        setPlan((p) => new Map(p).set(d, { ...(alt ?? { id: '', haushalt_id: haushalt.id, datum: d, rezept_id: null, personen: 2,
                beilagensalat: false, cheat_day: false, doppelt: false, reste_von: null }), ...felder }));
        try {
            const e = await setzeTag(haushalt.id, d, felder);
            setPlan((p) => new Map(p).set(d, e));
            setFehler('');
        }
        catch (e) {
            setFehler(fehlertext(e));
            setPlan((p) => { const m = new Map(p); if (alt)
                m.set(d, alt);
            else
                m.delete(d); return m; });
        }
    }
    function blaettern(n) {
        const d = new Date(monat.j, monat.m + n, 1);
        setMonat({ j: d.getFullYear(), m: d.getMonth() });
    }
    const imMonat = (d) => alsDatum(d).getMonth() === monat.m;
    const zaehler = SCHICHTEN.map((s) => ({ ...s, n: tage.filter((d) => imMonat(d) && plan.get(d)?.schicht === s.id).length }));
    const titel = new Date(monat.j, monat.m, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    return (_jsxs("main", { className: "page", children: [_jsxs("div", { className: "kopf", children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: "Dienstplan" }), _jsx("h1", { children: "Schichten eintragen" })] }), _jsx(Link, { to: "/plan", className: "rundknopf flach", "aria-label": "Zur\u00FCck zum Wochenplan", children: "\u2190" })] }), _jsx("p", { className: "muted klein", children: "Schicht w\u00E4hlen, dann die Tage antippen. Nochmal tippen entfernt sie wieder. Der Wochenplan stellt Aufwand und Umfang danach automatisch ein." }), _jsxs("div", { className: "pinsel", role: "radiogroup", "aria-label": "Was eintragen?", children: [SCHICHTEN.map((s) => (_jsx("button", { type: "button", role: "radio", "aria-checked": pinsel === s.id, className: `pchip ${KLASSE[s.id]}${pinsel === s.id ? ' an' : ''}`, onClick: () => setPinsel(s.id), children: s.text }, s.id))), _jsx("button", { type: "button", role: "radio", "aria-checked": pinsel === 'leeren', className: `pchip${pinsel === 'leeren' ? ' an' : ''}`, onClick: () => setPinsel('leeren'), children: "Leeren" })] }), _jsxs("section", { className: "card kalender", children: [_jsxs("div", { className: "tk-kopf", children: [_jsx("button", { type: "button", className: "pfeil", onClick: () => blaettern(-1), "aria-label": "Vorheriger Monat", children: "\u2039" }), _jsxs("div", { children: [_jsx("h2", { children: titel }), laedt && _jsx("p", { className: "muted klein", children: "l\u00E4dt \u2026" })] }), _jsx("button", { type: "button", className: "pfeil", onClick: () => blaettern(1), "aria-label": "N\u00E4chster Monat", children: "\u203A" })] }), _jsxs("div", { className: "kgitter", role: "grid", "aria-label": titel, children: [WT.map((w) => _jsx("span", { className: "kwt", role: "columnheader", children: w }, w)), tage.map((d) => {
                                const e = plan.get(d), r = e?.rezept_id ? rezepte.get(e.rezept_id) : undefined;
                                const s = e?.schicht;
                                return (_jsxs("button", { type: "button", role: "gridcell", onClick: () => tippe(d), className: `ktag${imMonat(d) ? '' : ' fremd'}${d < heute ? ' vorbei' : ''}${d === heute ? ' heute' : ''}${s ? ` ${KLASSE[s]}` : ''}`, "aria-label": `${alsDatum(d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}: ${s ? SCHICHTEN.find((x) => x.id === s).text : 'keine Schicht'}${r ? `, ${r.name}` : ''}`, children: [_jsx("span", { className: "kt-nr", children: alsDatum(d).getDate() }), _jsx("span", { className: "kt-s", children: s ? SCHICHTEN.find((x) => x.id === s).kurz : '' }), r && _jsx("span", { className: "kt-essen", title: r.name, children: e?.reste_von ? '♨️' : gerichtEmoji(r.name) })] }, d));
                            })] })] }), fehler && _jsx("div", { className: "error", children: fehler }), _jsx("div", { className: "kzaehler", children: zaehler.map((z) => _jsxs("span", { className: `pille ${KLASSE[z.id]}`, children: [z.n, "\u00D7 ", z.text] }, z.id)) }), _jsx(Link, { to: "/plan", className: "btn block", children: "Zum Wochenplan" })] }));
}
