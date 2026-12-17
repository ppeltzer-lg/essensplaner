import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { halbeSterne, sterneText } from '../lib/bewertungen';
const PFAD = 'M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.2l-5.8 3.2 1.2-6.5L2.6 9.4l6.5-.8z';
function Stern({ fuellung, groesse }) {
    return (_jsxs("svg", { width: groesse, height: groesse, viewBox: "0 0 24 24", "aria-hidden": true, className: "stern", children: [_jsx("path", { d: PFAD, className: "stern-leer" }), fuellung > 0 && (_jsx("path", { d: PFAD, className: "stern-voll", style: fuellung === 0.5 ? { clipPath: 'inset(0 50% 0 0)' } : undefined }))] }));
}
/** Nur anzeigen: zeitgewichteter Schnitt, auf halbe Sterne gerundet */
export function SterneAnzeige({ w, groesse = 14, mitZahl = true, leerText = 'noch nicht bewertet' }) {
    if (w.anzahl === 0)
        return leerText ? _jsxs("span", { className: "sterne leer", children: ["\u2606 ", leerText] }) : null;
    const h = halbeSterne(w.sterne);
    return (_jsxs("span", { className: "sterne", "aria-label": `${sterneText(w.sterne)} von 5 Sternen, ${w.anzahl} ${w.anzahl === 1 ? 'Bewertung' : 'Bewertungen'}`, children: [_jsx("span", { className: "sterne-reihe", children: [1, 2, 3, 4, 5].map((i) => _jsx(Stern, { groesse: groesse, fuellung: h >= i ? 1 : h >= i - 0.5 ? 0.5 : 0 }, i)) }), mitZahl && _jsxs("small", { children: [sterneText(w.sterne), " \u00B7 ", w.anzahl, "\u00D7"] })] }));
}
const WORTE = ['', 'Nicht nochmal', 'Na ja', 'Okay', 'Lecker', 'Großartig!'];
/** Antippen zum Bewerten */
export function SterneWahl({ wert, onWahl, groesse = 36, deaktiviert }) {
    const [zeige, setZeige] = useState(null);
    const aktiv = zeige ?? wert ?? 0;
    return (_jsxs("div", { className: "sternwahl", children: [_jsx("div", { role: "radiogroup", "aria-label": "Sterne vergeben", className: "sterne-reihe", onMouseLeave: () => setZeige(null), children: [1, 2, 3, 4, 5].map((i) => (_jsx("button", { type: "button", role: "radio", "aria-checked": wert === i, "aria-label": `${i} ${i === 1 ? 'Stern' : 'Sterne'}: ${WORTE[i]}`, disabled: deaktiviert, onMouseEnter: () => setZeige(i), onFocus: () => setZeige(i), onBlur: () => setZeige(null), onClick: () => onWahl(i), className: aktiv >= i ? 'an' : '', children: _jsx(Stern, { groesse: groesse, fuellung: aktiv >= i ? 1 : 0 }) }, i))) }), _jsx("span", { className: "sternwort", "aria-live": "polite", children: aktiv ? WORTE[aktiv] : 'Antippen zum Bewerten' })] }));
}
