import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, fehlertext } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { ladeDesign, speichereDesign } from '../lib/theme';
import { beobachteInstallation, installieren, kannInstallieren, laeuftAlsApp } from '../lib/install';
export default function Einstellungen() {
    const { session, haushalt, mitglieder, ich, neuLaden } = useAuth();
    const [design, setDesign] = useState(ladeDesign());
    const [name, setName] = useState(ich?.anzeigename ?? '');
    const [nameOk, setNameOk] = useState('');
    const [pw, setPw] = useState('');
    const [pwMeldung, setPwMeldung] = useState(null);
    const [kopiert, setKopiert] = useState(false);
    const [, neuZeichnen] = useState(0);
    useEffect(() => beobachteInstallation(() => neuZeichnen((n) => n + 1)), []);
    function waehleDesign(d) { setDesign(d); speichereDesign(d); }
    async function nameSpeichern(e) {
        e.preventDefault();
        if (!session || !haushalt)
            return;
        const { error } = await supabase.from('mitglieder').update({ anzeigename: name.trim() })
            .eq('user_id', session.user.id);
        setNameOk(error ? fehlertext(error) : 'Gespeichert ✓');
        if (!error)
            neuLaden();
    }
    async function passwortAendern(e) {
        e.preventDefault();
        if (pw.length < 8) {
            setPwMeldung({ ok: false, text: 'Bitte mindestens 8 Zeichen.' });
            return;
        }
        const { error } = await supabase.auth.updateUser({ password: pw });
        setPwMeldung(error ? { ok: false, text: fehlertext(error) } : { ok: true, text: 'Neues Passwort gespeichert ✓' });
        if (!error)
            setPw('');
    }
    async function codeKopieren() {
        if (!haushalt)
            return;
        await navigator.clipboard?.writeText(haushalt.einladungscode);
        setKopiert(true);
        setTimeout(() => setKopiert(false), 2000);
    }
    return (_jsxs("main", { className: "page", children: [_jsx("p", { className: "kicker", children: "Einstellungen" }), _jsx("h1", { children: "Mehr" }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Aussehen" }), _jsx("div", { className: "segmented", role: "group", "aria-label": "Design", children: ['auto', 'hell', 'dunkel'].map((d) => (_jsx("button", { type: "button", "aria-pressed": design === d, onClick: () => waehleDesign(d), children: d === 'auto' ? '🌓 Automatisch' : d === 'hell' ? '☀️ Hell' : '🌙 Dunkel' }, d))) })] }), _jsxs(Link, { to: "/mehr/katalog", className: "tile herb", children: [_jsx("span", { className: "ico", "aria-hidden": true, children: "\uD83C\uDFF7\uFE0F" }), _jsxs("span", { children: [_jsx("b", { children: "Kategorien & Zutaten" }), _jsx("small", { children: "Kategorien erweitern, Abteilungen und Vorrat festlegen" })] }), _jsx("span", { className: "badge", children: "\u203A" })] }), _jsxs(Link, { to: "/mehr/salat", className: "tile herb", children: [_jsx("span", { className: "ico", "aria-hidden": true, children: "\uD83E\uDD6C" }), _jsxs("span", { children: [_jsx("b", { children: "Beilagensalat" }), _jsx("small", { children: "Eure Salat-Mischung f\u00FCr die Einkaufsliste" })] }), _jsx("span", { className: "badge", children: "\u203A" })] }), !laeuftAlsApp() && (_jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Als App installieren" }), kannInstallieren() ? (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted", children: "Dann liegt der Essensplaner wie eine normale App auf dem Startbildschirm." }), _jsx("button", { className: "btn", onClick: installieren, children: "\uD83D\uDCF2 Jetzt installieren" })] })) : (_jsxs("p", { className: "muted", children: ["Im Browser-Men\u00FC (\u22EE) auf ", _jsx("b", { children: "\u201EApp installieren\u201C" }), " bzw. ", _jsx("b", { children: "\u201EZum Startbildschirm hinzuf\u00FCgen\u201C" }), " tippen."] }))] })), haushalt && (_jsxs("section", { className: "card stack", children: [_jsxs("h2", { children: ["Haushalt \u201E", haushalt.name, "\u201C"] }), _jsxs("p", { className: "muted", children: ["Mitglieder: ", mitglieder.map((m) => m.anzeigename).join(', ')] }), _jsx("p", { children: "Mit diesem Code tritt jemand eurem Haushalt bei:" }), _jsx("div", { className: "code", children: haushalt.einladungscode }), _jsx("button", { className: "btn ghost", onClick: codeKopieren, children: kopiert ? 'Kopiert ✓' : 'Code kopieren' })] })), _jsxs("form", { className: "card stack", onSubmit: nameSpeichern, children: [_jsx("h2", { children: "Dein Name" }), _jsxs("div", { className: "row", children: [_jsx("input", { className: "input", maxLength: 40, value: name, onChange: (e) => { setName(e.target.value); setNameOk(''); }, required: true, "aria-label": "Anzeigename" }), _jsx("button", { className: "btn", children: "Speichern" })] }), nameOk && _jsx("p", { className: "muted", children: nameOk })] }), _jsxs("form", { className: "card stack", onSubmit: passwortAendern, children: [_jsx("h2", { children: "Passwort \u00E4ndern" }), _jsxs("p", { className: "muted", children: ["Angemeldet als ", session?.user.email] }), _jsx("input", { type: "email", autoComplete: "username", value: session?.user.email ?? '', readOnly: true, hidden: true }), _jsx("input", { className: "input", type: "password", autoComplete: "new-password", placeholder: "Neues Passwort (mind. 8 Zeichen)", value: pw, onChange: (e) => { setPw(e.target.value); setPwMeldung(null); }, "aria-label": "Neues Passwort" }), pwMeldung && _jsx("div", { className: pwMeldung.ok ? 'ok' : 'error', children: pwMeldung.text }), _jsx("button", { className: "btn ghost", disabled: !pw, children: "Passwort speichern" })] }), _jsx("button", { className: "btn ghost block", onClick: () => supabase.auth.signOut(), children: "Abmelden" })] }));
}
