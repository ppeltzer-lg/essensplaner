import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { GRUPPEN, normal } from '../lib/rezepte';
import { useStammdaten } from '../lib/stammdaten';
import { supabase, fehlertext } from '../lib/supabase';
export default function Katalog() {
    const { haushalt } = useAuth();
    const { daten, neuLaden } = useStammdaten();
    const [reiter, setReiter] = useState('kategorien');
    const [neu, setNeu] = useState({});
    const [suche, setSuche] = useState('');
    const [meldung, setMeldung] = useState(null);
    if (!daten || !haushalt)
        return _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" });
    async function ausfuehren(f, ok) {
        setMeldung(null);
        const { error } = await f();
        if (error) {
            const t = fehlertext(error);
            setMeldung({ ok: false, text: /foreign key|violates/i.test(t) ? 'Diese Zutat steckt noch in einem Rezept und kann nicht gelöscht werden.' : /duplicate|unique/i.test(t) ? 'Gibt es schon.' : t });
        }
        else {
            if (ok)
                setMeldung({ ok: true, text: ok });
            await neuLaden();
        }
    }
    function kategorieHinzu(g) {
        const name = (neu[g] ?? '').trim();
        if (!name)
            return;
        const max = Math.max(0, ...daten.kategorien.filter((k) => k.gruppe === g).map((k) => k.reihenfolge));
        ausfuehren(() => supabase.from('kategorien').insert({ haushalt_id: haushalt.id, gruppe: g, name, reihenfolge: max + 1 }));
        setNeu({ ...neu, [g]: '' });
    }
    const zutatAendern = (z, teil) => ausfuehren(() => supabase.from('zutaten').update(teil).eq('id', z.id));
    const gefiltert = daten.zutaten.filter((z) => !suche || normal(z.name).includes(normal(suche)));
    const abteilungsName = new Map(daten.abteilungen.map((a) => [a.id, a.name]));
    const gruppen = [...daten.abteilungen.map((a) => ({ id: a.id, name: a.name })), { id: null, name: 'Ohne Abteilung' }]
        .map((a) => ({ ...a, zutaten: gefiltert.filter((z) => z.abteilung_id === a.id || (a.id === null && !abteilungsName.has(z.abteilung_id ?? ''))) }))
        .filter((a) => a.zutaten.length);
    return (_jsxs("main", { className: "page", children: [_jsxs("div", { className: "kopf", children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: "Einstellungen" }), _jsx("h1", { children: "Kategorien & Zutaten" })] }), _jsx(Link, { to: "/mehr", className: "rundknopf flach", "aria-label": "Zur\u00FCck", children: "\u2190" })] }), _jsxs("div", { className: "segmented", role: "group", "aria-label": "Bereich", children: [_jsx("button", { type: "button", "aria-pressed": reiter === 'kategorien', onClick: () => setReiter('kategorien'), children: "\uD83C\uDFF7\uFE0F Kategorien" }), _jsxs("button", { type: "button", "aria-pressed": reiter === 'zutaten', onClick: () => setReiter('zutaten'), children: ["\uD83E\uDD55 Zutaten (", daten.zutaten.length, ")"] })] }), meldung && _jsx("div", { className: meldung.ok ? 'ok' : 'error', children: meldung.text }), reiter === 'kategorien' && GRUPPEN.map((g) => (_jsxs("section", { className: "card stack", children: [_jsxs("h2", { children: [g.ico, " ", g.text] }), _jsx("div", { className: "chips", children: daten.kategorien.filter((k) => k.gruppe === g.id).map((k) => (_jsxs("span", { className: "chip fest mitknopf", children: [k.name, _jsx("button", { type: "button", "aria-label": `${k.name} löschen`, onClick: () => ausfuehren(() => supabase.from('kategorien').delete().eq('id', k.id)), children: "\u2715" })] }, k.id))) }), _jsxs("div", { className: "row", children: [_jsx("input", { className: "input", placeholder: "Neue Kategorie", value: neu[g.id] ?? '', maxLength: 40, onChange: (e) => setNeu({ ...neu, [g.id]: e.target.value }), onKeyDown: (e) => { if (e.key === 'Enter')
                                    kategorieHinzu(g.id); }, "aria-label": `Neue Kategorie in ${g.text}` }), _jsx("button", { type: "button", className: "btn ghost", onClick: () => kategorieHinzu(g.id), disabled: !(neu[g.id] ?? '').trim(), children: "\uFF0B" })] })] }, g.id))), reiter === 'zutaten' && (_jsxs(_Fragment, { children: [_jsxs("p", { className: "muted", children: ["Neue Zutaten entstehen automatisch beim Anlegen von Rezepten. Hier legt ihr fest, in welcher Abteilung sie liegen und ob sie zum ", _jsx("b", { children: "Vorrat" }), " geh\u00F6ren (kommt nicht auf die Einkaufsliste)."] }), _jsxs("div", { className: "suche", children: [_jsx("span", { "aria-hidden": true, children: "\uD83D\uDD0E" }), _jsx("input", { type: "search", placeholder: "Zutat suchen", value: suche, onChange: (e) => setSuche(e.target.value), "aria-label": "Zutat suchen" })] }), gruppen.length === 0 && _jsx("div", { className: "card center muted", children: "Noch keine Zutaten." }), gruppen.map((a) => (_jsxs("section", { className: "card stack-s", children: [_jsx("h3", { children: a.name }), _jsx("ul", { className: "katalogliste", children: a.zutaten.map((z) => (_jsxs("li", { children: [_jsx("span", { className: "kname", children: z.name }), _jsxs("select", { className: "input klein", value: z.abteilung_id ?? '', "aria-label": `Abteilung für ${z.name}`, onChange: (e) => zutatAendern(z, { abteilung_id: e.target.value || null }), children: [_jsx("option", { value: "", children: "\u2013" }), daten.abteilungen.map((ab) => _jsx("option", { value: ab.id, children: ab.name }, ab.id))] }), _jsx("button", { type: "button", className: `vorratknopf ${z.grundvorrat ? 'an' : ''}`, "aria-pressed": z.grundvorrat, onClick: () => zutatAendern(z, { grundvorrat: !z.grundvorrat }), children: z.grundvorrat ? '✓ Vorrat' : 'Vorrat' }), _jsx("button", { type: "button", className: "mini", "aria-label": `${z.name} löschen`, onClick: () => ausfuehren(() => supabase.from('zutaten').delete().eq('id', z.id), `„${z.name}“ gelöscht.`), children: "\u2715" })] }, z.id))) })] }, a.id ?? 'ohne')))] }))] }));
}
