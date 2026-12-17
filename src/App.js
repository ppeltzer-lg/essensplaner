import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useFrisch } from './lib/frisch';
import { stammdatenNeuLaden } from './lib/stammdaten';
import { AuthProvider, useAuth } from './lib/auth';
import { istEingerichtet } from './lib/supabase';
import Anmelden from './pages/Anmelden';
import HaushaltEinrichten from './pages/HaushaltEinrichten';
import Start from './pages/Start';
import Einstellungen from './pages/Einstellungen';
import Navigation from './components/Navigation';
import Rezepte from './pages/Rezepte';
import RezeptAnsicht from './pages/RezeptAnsicht';
import RezeptFormular from './pages/RezeptFormular';
import RezeptImport from './pages/RezeptImport';
import Katalog from './pages/Katalog';
import Plan from './pages/Plan';
import Kalender from './pages/Kalender';
import Einkauf from './pages/Einkauf';
import SalatMischung from './pages/SalatMischung';
function NochNichtEingerichtet() {
    return (_jsx("div", { className: "auth", children: _jsxs("div", { className: "card stack center", children: [_jsx("span", { style: { fontSize: 48 }, children: "\uD83D\uDD27" }), _jsx("h1", { children: "Fast geschafft" }), _jsxs("p", { className: "muted", children: ["Die Verbindung zur Datenbank fehlt noch. Trage ", _jsx("b", { children: "VITE_SUPABASE_URL" }), " und ", _jsx("b", { children: "VITE_SUPABASE_PUBLISHABLE_KEY" }), " ein (siehe README)."] })] }) }));
}
function Inhalt() {
    const { laedt, session, haushalt, neuLaden } = useAuth();
    const frisch = useFrisch();
    const letzterHaushalt = useRef(null);
    // Nach einer Pause: Haushalt neu prüfen (z. B. nach dem Zusammenführen)
    useEffect(() => { if (frisch)
        void neuLaden(); }, [frisch]); // eslint-disable-line react-hooks/exhaustive-deps
    // Zutaten & Kategorien neu holen, wenn die App zurückkommt oder der Haushalt wechselt
    useEffect(() => {
        const id = haushalt?.id ?? null;
        const gewechselt = letzterHaushalt.current !== null && letzterHaushalt.current !== id;
        letzterHaushalt.current = id;
        if (id && (frisch || gewechselt))
            stammdatenNeuLaden().catch(() => { });
    }, [frisch, haushalt?.id]);
    if (laedt)
        return _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" });
    if (!session)
        return _jsx(Anmelden, {});
    if (!haushalt)
        return _jsx(HaushaltEinrichten, {});
    return (_jsxs("div", { className: "shell", children: [_jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(Start, {}) }), _jsx(Route, { path: "/plan", element: _jsx(Plan, {}) }), _jsx(Route, { path: "/plan/kalender", element: _jsx(Kalender, {}) }), _jsx(Route, { path: "/rezepte", element: _jsx(Rezepte, {}) }), _jsx(Route, { path: "/rezepte/neu", element: _jsx(RezeptFormular, {}) }), _jsx(Route, { path: "/rezepte/import", element: _jsx(RezeptImport, {}) }), _jsx(Route, { path: "/rezepte/:id", element: _jsx(RezeptAnsicht, {}) }), _jsx(Route, { path: "/rezepte/:id/bearbeiten", element: _jsx(RezeptFormular, {}, "bearbeiten") }), _jsx(Route, { path: "/mehr/katalog", element: _jsx(Katalog, {}) }), _jsx(Route, { path: "/einkauf", element: _jsx(Einkauf, {}) }), _jsx(Route, { path: "/mehr/salat", element: _jsx(SalatMischung, {}) }), _jsx(Route, { path: "/mehr", element: _jsx(Einstellungen, {}) }), _jsx(Route, { path: "*", element: _jsx(Navigate, { to: "/", replace: true }) })] }), _jsx(Navigation, {})] }));
}
export default function App() {
    if (!istEingerichtet)
        return _jsx(NochNichtEingerichtet, {});
    return (_jsx(AuthProvider, { children: _jsx(BrowserRouter, { children: _jsx(Inhalt, {}) }) }));
}
