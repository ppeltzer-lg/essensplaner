import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { NavLink } from 'react-router-dom';
const eintraege = [
    { to: '/', ico: '🏠', text: 'Start' },
    { to: '/plan', ico: '📅', text: 'Plan' },
    { to: '/rezepte', ico: '📖', text: 'Rezepte' },
    { to: '/einkauf', ico: '🛒', text: 'Einkauf' },
    { to: '/mehr', ico: '⚙️', text: 'Mehr' },
];
export default function Navigation() {
    return (_jsx("nav", { className: "nav", "aria-label": "Hauptnavigation", children: _jsx("ul", { children: eintraege.map((e) => (_jsx("li", { children: _jsxs(NavLink, { to: e.to, end: e.to === '/', children: [_jsx("span", { "aria-hidden": true, children: e.ico }), e.text] }) }, e.to))) }) }));
}
