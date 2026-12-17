import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { supabase, fehlertext } from '../lib/supabase';
import { useAuth } from '../lib/auth';
export default function HaushaltEinrichten() {
    const { neuLaden } = useAuth();
    const [modus, setModus] = useState('neu');
    const [anzeigename, setAnzeigename] = useState('');
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [fehler, setFehler] = useState('');
    const [laeuft, setLaeuft] = useState(false);
    async function absenden(e) {
        e.preventDefault();
        setFehler('');
        setLaeuft(true);
        const { error } = modus === 'neu'
            ? await supabase.rpc('haushalt_anlegen', { p_name: name, p_anzeigename: anzeigename })
            : await supabase.rpc('haushalt_beitreten', { p_code: code, p_anzeigename: anzeigename });
        if (error) {
            setFehler(fehlertext(error));
            setLaeuft(false);
            return;
        }
        await neuLaden();
    }
    return (_jsx("div", { className: "auth", children: _jsxs("form", { className: "card stack", onSubmit: absenden, children: [_jsxs("div", { className: "center stack", style: { gap: 6 }, children: [_jsx("span", { style: { fontSize: 44 }, children: "\uD83C\uDFE1" }), _jsx("h1", { children: "Willkommen!" }), _jsx("p", { className: "muted", children: "Eure Rezepte und Pl\u00E4ne geh\u00F6ren zu einem gemeinsamen Haushalt." })] }), _jsxs("div", { className: "segmented", role: "group", "aria-label": "Haushalt", children: [_jsx("button", { type: "button", "aria-pressed": modus === 'neu', onClick: () => setModus('neu'), children: "Neu anlegen" }), _jsx("button", { type: "button", "aria-pressed": modus === 'beitreten', onClick: () => setModus('beitreten'), children: "Mit Code beitreten" })] }), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "an", children: "Wie sollen wir dich nennen?" }), _jsx("input", { id: "an", className: "input", maxLength: 40, value: anzeigename, onChange: (e) => setAnzeigename(e.target.value), placeholder: "z. B. Patrick", required: true })] }), modus === 'neu' && (_jsxs("p", { className: "hinweis-klein", children: ["Hat jemand von euch den Haushalt schon angelegt? Dann bitte ", _jsx("b", { children: "\u201EMit Code beitreten\u201C" }), " w\u00E4hlen \u2013 sonst habt ihr zwei getrennte Haushalte und seht nicht dieselben Daten."] })), modus === 'neu' ? (_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "hn", children: "Name eures Haushalts" }), _jsx("input", { id: "hn", className: "input", maxLength: 80, value: name, onChange: (e) => setName(e.target.value), placeholder: "z. B. Familie Muster", required: true })] })) : (_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "code", children: "Einladungscode" }), _jsx("input", { id: "code", className: "input", value: code, autoCapitalize: "characters", onChange: (e) => setCode(e.target.value.toUpperCase()), placeholder: "Steht in den Einstellungen", required: true, style: { letterSpacing: '.15em', fontWeight: 700 } })] })), fehler && _jsx("div", { className: "error", role: "alert", children: fehler }), _jsx("button", { className: "btn block", disabled: laeuft, children: laeuft ? 'Einen Moment …' : modus === 'neu' ? 'Haushalt anlegen' : 'Beitreten' })] }) }));
}
