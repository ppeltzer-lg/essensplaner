import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BewertenKarte from '../components/BewertenKarte';
import { useFrisch } from '../lib/frisch';
import { useAuth } from '../lib/auth';
import { ladePlan, naechsteTage } from '../lib/plan';
import { supabase } from '../lib/supabase';
function gruss() {
    const h = new Date().getHours();
    if (h < 11)
        return 'Guten Morgen';
    if (h < 17)
        return 'Hallo';
    return 'Guten Abend';
}
const module = [
    { to: '/plan', ico: '📅', titel: 'Wochenplan', text: '5 Tage, passend zu euren Schichten', farbe: '', fertig: true },
    { to: '/rezepte', ico: '📖', titel: 'Rezepte', text: 'Eure Sammlung mit Aufwand und Portionen', farbe: 'herb', fertig: true },
    { to: '/einkauf', ico: '🛒', titel: 'Einkaufsliste', text: 'Entsteht automatisch aus dem Plan', farbe: 'saf', fertig: true },
];
export default function Start() {
    const { ich, haushalt, mitglieder } = useAuth();
    const heute = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    const [essen, setEssen] = useState(undefined);
    const [geplant, setGeplant] = useState(0);
    const frisch = useFrisch();
    useEffect(() => {
        const tage = naechsteTage(5);
        ladePlan(tage[0], tage[4]).then(async (p) => {
            setGeplant(p.filter((e) => e.rezept_id).length);
            const h = p.find((e) => e.datum === tage[0]);
            if (!h?.rezept_id) {
                setEssen(null);
                return;
            }
            const { data } = await supabase.from('rezepte').select('id, name').eq('id', h.rezept_id).maybeSingle();
            setEssen(data ? { ...data, reste: !!h.reste_von } : null);
        }).catch(() => setEssen(null));
    }, [frisch]);
    return (_jsxs("main", { className: "page", children: [_jsxs("section", { className: "hero", children: [_jsx("p", { className: "kicker", style: { color: '#fff', opacity: .85 }, children: heute }), _jsxs("h1", { style: { marginTop: 6 }, children: [gruss(), ", ", ich?.anzeigename ?? 'ihr', "!"] }), essen ? (_jsxs("p", { children: ["Heute gibt\u2019s ", _jsx("b", { children: essen.name }), essen.reste ? ' (Reste, nur aufwärmen)' : '', "."] })) : (_jsxs("p", { children: ["Was essen wir als N\u00E4chstes? ", haushalt ? `„${haushalt.name}“` : 'Ihr', " bekommt im Wochenplan jeden Tag drei passende Vorschl\u00E4ge."] }))] }), haushalt && mitglieder.length === 1 && (_jsxs("div", { className: "card stack allein", children: [_jsxs("b", { children: ["\uD83D\uDC4B Noch bist du allein in \u201E", haushalt.name, "\u201C"] }), _jsxs("p", { className: "muted", children: ["Damit ihr dieselben Rezepte, Pl\u00E4ne und Einkaufslisten seht, muss die zweite Person beim ersten Anmelden ", _jsx("b", { children: "\u201EMit Code beitreten\u201C" }), " w\u00E4hlen und diesen Code eingeben:"] }), _jsx("div", { className: "code", children: haushalt.einladungscode })] })), _jsx(BewertenKarte, {}), essen !== undefined && (_jsxs(Link, { to: "/plan", className: "tile heute", children: [_jsx("span", { className: "ico", "aria-hidden": true, children: essen ? '🍽️' : '🤔' }), _jsxs("span", { children: [_jsx("b", { children: essen ? 'Heute ist geplant' : 'Heute ist noch offen' }), _jsxs("small", { children: [geplant, " von 5 Tagen geplant \u00B7 ", essen ? 'Plan ansehen' : 'Jetzt aussuchen'] })] }), _jsx("span", { className: "badge", children: "\u203A" })] })), _jsx("h2", { children: "Eure Module" }), _jsx("div", { className: "tiles", children: module.map((m) => (_jsxs(Link, { to: m.to, className: `tile ${m.farbe}`, children: [_jsx("span", { className: "ico", "aria-hidden": true, children: m.ico }), _jsxs("span", { children: [_jsx("b", { children: m.titel }), _jsx("small", { children: m.text })] }), _jsx("span", { className: `badge ${'fertig' in m ? 'neu' : ''}`, children: 'fertig' in m ? 'neu' : 'bald' })] }, m.to))) }), _jsx("div", { className: "ok", children: "\u2713 Neu: Bewertungen. Nach dem Essen fragt die App \u201EWie war\u2019s?\u201C, und gut bewertete Gerichte kommen \u00F6fter in die Vorschl\u00E4ge." })] }));
}
