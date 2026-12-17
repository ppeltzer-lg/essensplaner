import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Link } from 'react-router-dom';
export default function Bald({ ico, titel, text }) {
    return (_jsxs("main", { className: "page", children: [_jsx("p", { className: "kicker", children: "In Arbeit" }), _jsx("h1", { children: titel }), _jsxs("div", { className: "card center stack", style: { padding: '36px 22px' }, children: [_jsx("span", { style: { fontSize: 64 }, "aria-hidden": true, children: ico }), _jsx("p", { className: "muted", children: text }), _jsx(Link, { to: "/", className: "btn ghost", children: "Zur Startseite" })] })] }));
}
