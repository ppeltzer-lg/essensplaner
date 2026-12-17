import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { supabase, fehlertext } from '../lib/supabase';
export default function Anmelden() {
    const [email, setEmail] = useState('');
    const [passwort, setPasswort] = useState('');
    const [fehler, setFehler] = useState('');
    const [laeuft, setLaeuft] = useState(false);
    async function absenden(e) {
        e.preventDefault();
        setFehler('');
        setLaeuft(true);
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: passwort });
        setLaeuft(false);
        if (error)
            setFehler(fehlertext(error));
    }
    return (_jsx("div", { className: "auth", children: _jsxs("form", { className: "card stack", onSubmit: absenden, children: [_jsx("img", { src: "/pwa-192.png", alt: "", className: "logo" }), _jsxs("div", { className: "center stack", style: { gap: 6 }, children: [_jsx("h1", { children: "Unser Essensplaner" }), _jsx("p", { className: "muted", children: "Was essen wir als N\u00E4chstes?" })] }), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "email", children: "E-Mail" }), _jsx("input", { id: "email", className: "input", type: "email", autoComplete: "username", inputMode: "email", value: email, onChange: (e) => setEmail(e.target.value), required: true })] }), _jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "pw", children: "Passwort" }), _jsx("input", { id: "pw", className: "input", type: "password", autoComplete: "current-password", value: passwort, onChange: (e) => setPasswort(e.target.value), required: true })] }), fehler && _jsx("div", { className: "error", role: "alert", children: fehler }), _jsx("button", { className: "btn block", disabled: laeuft, children: laeuft ? 'Einen Moment …' : 'Anmelden' }), _jsx("p", { className: "muted center", style: { fontSize: 14 }, children: "Du bleibst auf diesem Ger\u00E4t angemeldet." })] }) }));
}
