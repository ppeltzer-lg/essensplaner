import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild';
import { SterneAnzeige } from '../components/Sterne';
import { useFrisch } from '../lib/frisch';
import { ladeWertungen, wertungVon } from '../lib/bewertungen';
import { AUFWAND, GRUPPEN, MAHLZEITEN, ladeRezepte, normal, zeitText } from '../lib/rezepte';
import { useStammdaten } from '../lib/stammdaten';
import { fehlertext } from '../lib/supabase';
const FILTER_KEY = 'essensplaner-rezeptfilter';
function ladeFilter() {
    try {
        return { suche: '', mahlzeit: null, aufwand: [], kategorien: [], ...JSON.parse(sessionStorage.getItem(FILTER_KEY) ?? '{}') };
    }
    catch {
        return { suche: '', mahlzeit: null, aufwand: [], kategorien: [] };
    }
}
export default function Rezepte() {
    const { daten } = useStammdaten();
    const [rezepte, setRezepte] = useState(null);
    const [fehler, setFehler] = useState('');
    const [filter, setFilter] = useState(ladeFilter);
    const [panel, setPanel] = useState(false);
    const [wertungen, setWertungen] = useState(new Map());
    const frisch = useFrisch();
    useEffect(() => { ladeRezepte().then(setRezepte).catch((e) => setFehler(fehlertext(e))); }, [frisch]);
    useEffect(() => { ladeWertungen().then(setWertungen).catch(() => { }); }, [frisch]);
    useEffect(() => { sessionStorage.setItem(FILTER_KEY, JSON.stringify(filter)); }, [filter]);
    const katName = useMemo(() => new Map(daten?.kategorien.map((k) => [k.id, k]) ?? []), [daten]);
    const treffer = useMemo(() => {
        if (!rezepte)
            return [];
        const q = normal(filter.suche.trim());
        // Innerhalb einer Gruppe: eine reicht (oder). Zwischen Gruppen: alle müssen passen (und).
        const jeGruppe = new Map();
        for (const id of filter.kategorien) {
            const g = katName.get(id)?.gruppe;
            if (g)
                jeGruppe.set(g, (jeGruppe.get(g) ?? new Set()).add(id));
        }
        return rezepte.filter((r) => {
            if (filter.mahlzeit && r.mahlzeit !== filter.mahlzeit)
                return false;
            if (filter.aufwand.length && !filter.aufwand.includes(r.aufwand))
                return false;
            for (const ids of jeGruppe.values())
                if (!r.kategorien.some((k) => ids.has(k)))
                    return false;
            if (!q)
                return true;
            const text = normal([r.name, ...r.schlagworte, ...r.zutaten_namen,
                ...r.kategorien.map((k) => katName.get(k)?.name ?? '')].join(' '));
            return q.split(/\s+/).every((w) => text.includes(w));
        });
    }, [rezepte, filter, katName]);
    const anzahlFilter = filter.aufwand.length + filter.kategorien.length;
    const umschalten = (liste, x) => liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x];
    return (_jsxs("main", { className: "page", children: [_jsxs("div", { className: "kopf", children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: "Sammlung" }), _jsx("h1", { children: "Rezepte" })] }), rezepte && _jsx("span", { className: "zaehler", children: rezepte.length })] }), _jsxs("div", { className: "suche", children: [_jsx("span", { "aria-hidden": true, children: "\uD83D\uDD0E" }), _jsx("input", { type: "search", placeholder: "Gericht, Zutat oder Schlagwort \u2026", value: filter.suche, onChange: (e) => setFilter({ ...filter, suche: e.target.value }), "aria-label": "Rezepte durchsuchen" }), _jsxs("button", { type: "button", className: `filterknopf ${anzahlFilter ? 'aktiv' : ''}`, onClick: () => setPanel(!panel), "aria-expanded": panel, "aria-label": "Filter", children: ["\u2699\uFE0E", anzahlFilter > 0 && _jsx("b", { children: anzahlFilter })] })] }), _jsxs("div", { className: "reiter", role: "group", "aria-label": "Mahlzeit", children: [_jsx("button", { type: "button", "aria-pressed": !filter.mahlzeit, onClick: () => setFilter({ ...filter, mahlzeit: null }), children: "Alle" }), MAHLZEITEN.map((m) => (_jsxs("button", { type: "button", "aria-pressed": filter.mahlzeit === m.id, onClick: () => setFilter({ ...filter, mahlzeit: filter.mahlzeit === m.id ? null : m.id }), children: [_jsx("span", { "aria-hidden": true, children: m.ico }), m.mehrzahl, rezepte && _jsx("small", { children: rezepte.filter((r) => r.mahlzeit === m.id).length })] }, m.id)))] }), _jsxs("div", { className: "chips scroll", role: "group", "aria-label": "Aufwand", children: [Object.keys(AUFWAND).map((a) => (_jsxs("button", { type: "button", className: "chip", "aria-pressed": filter.aufwand.includes(a), onClick: () => setFilter({ ...filter, aufwand: umschalten(filter.aufwand, a) }), children: [AUFWAND[a].ico, " ", AUFWAND[a].text] }, a))), filter.kategorien.map((id) => katName.get(id) && (_jsxs("button", { type: "button", className: "chip", "aria-pressed": true, onClick: () => setFilter({ ...filter, kategorien: umschalten(filter.kategorien, id) }), children: [katName.get(id).name, " \u2715"] }, id)))] }), panel && daten && (_jsxs("section", { className: "card stack filterpanel", children: [GRUPPEN.map((g) => (_jsxs("div", { className: "stack-s", children: [_jsxs("h3", { children: [g.ico, " ", g.text] }), _jsx("div", { className: "chips", children: daten.kategorien.filter((k) => k.gruppe === g.id).map((k) => (_jsx("button", { type: "button", className: "chip", "aria-pressed": filter.kategorien.includes(k.id), onClick: () => setFilter({ ...filter, kategorien: umschalten(filter.kategorien, k.id) }), children: k.name }, k.id))) })] }, g.id))), _jsxs("div", { className: "row", children: [_jsx("button", { type: "button", className: "btn ghost", style: { flex: 1 }, onClick: () => setFilter({ suche: '', mahlzeit: null, aufwand: [], kategorien: [] }), children: "Zur\u00FCcksetzen" }), _jsxs("button", { type: "button", className: "btn", style: { flex: 1 }, onClick: () => setPanel(false), children: [treffer.length, " anzeigen"] })] })] })), fehler && _jsx("div", { className: "error", children: fehler }), !rezepte && !fehler && _jsx("div", { className: "spinner klein", "aria-label": "L\u00E4dt" }), rezepte && rezepte.length === 0 && (_jsxs("div", { className: "card center stack", style: { padding: '36px 22px' }, children: [_jsx("span", { style: { fontSize: 64 }, "aria-hidden": true, children: "\uD83D\uDCD6" }), _jsx("h2", { children: "Noch keine Rezepte" }), _jsx("p", { className: "muted", children: "Legt euer erstes Lieblingsgericht an \u2013 mit Zutaten, Schritten und Foto." }), _jsx(Link, { to: "/rezepte/neu", className: "btn", children: "\uFF0B Erstes Rezept anlegen" }), _jsx(Link, { to: "/rezepte/import", className: "btn ghost", children: "\uD83D\uDCE5 Aus Link oder Foto holen" })] })), rezepte && rezepte.length > 0 && treffer.length === 0 && (_jsxs("div", { className: "card center stack", children: [_jsx("span", { style: { fontSize: 44 }, "aria-hidden": true, children: "\uD83E\uDD37" }), _jsx("p", { className: "muted", children: "Nichts gefunden. Vielleicht einen Filter weniger?" })] })), _jsx("div", { className: "rezeptgitter", children: treffer.map((r, i) => {
                    const kats = r.kategorien.map((k) => katName.get(k)?.name ?? '');
                    return (_jsxs(Link, { to: `/rezepte/${r.id}`, className: "rezeptkarte", style: { animationDelay: `${Math.min(i, 12) * 30}ms` }, children: [_jsxs("div", { className: "bildrahmen", children: [_jsx(RezeptBild, { pfad: r.foto_url, name: r.name, emoji: gerichtEmoji(r.name, kats, r.mahlzeit) }), _jsx("span", { className: `aufwandpunkt ${r.aufwand}`, title: AUFWAND[r.aufwand].text })] }), _jsxs("div", { className: "karteninhalt", children: [_jsx("b", { children: r.name }), _jsx("small", { children: [AUFWAND[r.aufwand].text, zeitText(r.zeit_minuten), r.aufwaermbar ? '♨︎ aufwärmbar' : '']
                                            .filter(Boolean).join(' · ') }), _jsx(SterneAnzeige, { w: wertungVon(wertungen, r.id), groesse: 12, leerText: "" })] })] }, r.id));
                }) }), _jsx(Link, { to: "/rezepte/import", className: "fab zweit", "aria-label": "Rezept aus Link oder Foto holen", children: "\uD83D\uDCE5" }), _jsx(Link, { to: "/rezepte/neu", className: "fab", "aria-label": "Neues Rezept", children: "\uFF0B" })] }));
}
