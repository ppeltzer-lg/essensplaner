import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { EINHEITEN, normal } from '../lib/rezepte';
import { useStammdaten } from '../lib/stammdaten';
import { supabase, fehlertext } from '../lib/supabase';
/** Eure Beilagensalat-Grundmischung. Mengen gelten für 2 Personen. */
export default function SalatMischung() {
    const { haushalt } = useAuth();
    const { daten, neuLaden } = useStammdaten();
    const [salat, setSalat] = useState(null);
    const [neu, setNeu] = useState('');
    const [meldung, setMeldung] = useState(null);
    const laden = useCallback(async () => {
        const { data, error } = await supabase.from('salat_zutaten').select('id, zutat_id, menge, einheit, position').order('position');
        if (error)
            setMeldung({ ok: false, text: fehlertext(error) });
        else
            setSalat(data.map((s) => ({ ...s, menge: s.menge === null ? null : Number(s.menge) })));
    }, []);
    useEffect(() => { void laden(); }, [laden]);
    if (!daten || !salat || !haushalt)
        return _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" });
    const zutatVon = new Map(daten.zutaten.map((z) => [z.id, z]));
    async function aendern(s, teil) {
        setSalat((l) => l.map((x) => (x.id === s.id ? { ...x, ...teil } : x)));
        const { error } = await supabase.from('salat_zutaten').update(teil).eq('id', s.id);
        setMeldung(error ? { ok: false, text: fehlertext(error) } : null);
    }
    async function entfernen(s) {
        setSalat((l) => l.filter((x) => x.id !== s.id));
        const { error } = await supabase.from('salat_zutaten').delete().eq('id', s.id);
        if (error) {
            setMeldung({ ok: false, text: fehlertext(error) });
            void laden();
        }
    }
    async function hinzu(ev) {
        ev.preventDefault();
        const name = neu.trim();
        if (!name)
            return;
        setMeldung(null);
        let zutat = daten.zutaten.find((z) => normal(z.name) === normal(name));
        if (!zutat) {
            const obst = daten.abteilungen.find((a) => a.name === 'Obst & Gemüse');
            const { data, error } = await supabase.from('zutaten')
                .insert({ haushalt_id: haushalt.id, name, einheit: 'Stück', abteilung_id: obst?.id ?? null })
                .select('id, name, einheit, abteilung_id, grundvorrat').single();
            if (error) {
                setMeldung({ ok: false, text: fehlertext(error) });
                return;
            }
            zutat = data;
            await neuLaden();
        }
        if (salat.some((s) => s.zutat_id === zutat.id)) {
            setMeldung({ ok: false, text: 'Ist schon in der Mischung.' });
            setNeu('');
            return;
        }
        const pos = Math.max(0, ...salat.map((s) => s.position)) + 1;
        const { error } = await supabase.from('salat_zutaten')
            .insert({ haushalt_id: haushalt.id, zutat_id: zutat.id, menge: 1, einheit: zutat.einheit, position: pos });
        if (error)
            setMeldung({ ok: false, text: fehlertext(error) });
        setNeu('');
        void laden();
    }
    return (_jsxs("main", { className: "page", children: [_jsxs("div", { className: "kopf", children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: "Einstellungen" }), _jsx("h1", { children: "\uD83E\uDD6C Beilagensalat" })] }), _jsx(Link, { to: "/mehr", className: "rundknopf flach", "aria-label": "Zur\u00FCck", children: "\u2190" })] }), _jsxs("p", { className: "muted", children: ["Ist an einem Tag der Chip ", _jsx("b", { children: "Beilagensalat" }), " an, kommt diese Mischung automatisch auf die Einkaufsliste. Die Mengen gelten f\u00FCr ", _jsx("b", { children: "2 Personen" }), " und werden umgerechnet. Dressing-Zutaten wie \u00D6l und Essig geh\u00F6ren zum Vorrat."] }), meldung && _jsx("div", { className: meldung.ok ? 'ok' : 'error', children: meldung.text }), _jsxs("section", { className: "card stack-s", children: [salat.length === 0 && _jsx("p", { className: "muted center", style: { padding: 12 }, children: "Noch keine Zutaten. Unten hinzuf\u00FCgen." }), _jsx("ul", { className: "salatliste", children: salat.map((s) => {
                            const z = zutatVon.get(s.zutat_id);
                            return (_jsxs("li", { children: [_jsxs("span", { className: "kname", children: [z?.name ?? '?', z?.grundvorrat && _jsx("small", { className: "muted", children: " \u00B7 Vorrat" })] }), _jsx("input", { className: "input klein menge", type: "number", inputMode: "decimal", min: "0", step: "any", value: s.menge ?? '', "aria-label": `Menge ${z?.name}`, placeholder: "\u2013", onChange: (e) => setSalat((l) => l.map((x) => (x.id === s.id ? { ...x, menge: e.target.value === '' ? null : Number(e.target.value) } : x))), onBlur: (e) => aendern(s, { menge: e.target.value === '' || Number(e.target.value) <= 0 ? null : Number(e.target.value) }) }), _jsx("select", { className: "input klein", value: s.einheit ?? '', "aria-label": `Einheit ${z?.name}`, onChange: (e) => aendern(s, { einheit: e.target.value || null }), children: EINHEITEN.map((e) => _jsx("option", { value: e, children: e }, e)) }), _jsx("button", { type: "button", className: "mini", onClick: () => entfernen(s), "aria-label": `${z?.name} entfernen`, children: "\u2715" })] }, s.id));
                        }) })] }), _jsxs("form", { className: "card stack-s", onSubmit: hinzu, children: [_jsx("h2", { children: "Zutat hinzuf\u00FCgen" }), _jsxs("div", { className: "row", children: [_jsx("input", { className: "input", value: neu, onChange: (e) => setNeu(e.target.value), maxLength: 80, list: "salat-zutaten", placeholder: "z. B. Radieschen, Paprika, Feta", "aria-label": "Zutat f\u00FCr den Salat" }), _jsx("datalist", { id: "salat-zutaten", children: daten.zutaten.map((z) => _jsx("option", { value: z.name }, z.id)) }), _jsx("button", { className: "btn", disabled: !neu.trim(), children: "\uFF0B" })] })] })] }));
}
