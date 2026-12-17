import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ABTEILUNG_ICO, berechneListe, hakenFuer, } from '../lib/einkauf';
import { alsDatum, wochentag } from '../lib/plan';
import { normal } from '../lib/rezepte';
import { useEinkauf } from '../lib/useEinkauf';
// Wer aus der Liste ins Rezept springt, soll beim Zurückkommen an derselben Stelle landen.
const MERKER = 'essensplaner-einkauf-stelle';
function liesStelle() {
    try {
        const t = sessionStorage.getItem(MERKER);
        return t ? JSON.parse(t) : null;
    }
    catch {
        return null;
    }
}
function Haken() {
    return (_jsx("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: _jsx("path", { d: "M5 12.5l4.5 4.5L19 7" }) }));
}
const VERBINDUNG = {
    live: { text: 'Live', klasse: 'live' },
    online: { text: 'Online', klasse: 'online' },
    offline: { text: 'Offline', klasse: 'offline' },
};
export default function Einkauf() {
    const { haushalt } = useAuth();
    const { daten, wartend, verbindung, fehler, aendern } = useEinkauf(haushalt.id);
    const [neu, setNeu] = useState('');
    const [stelle] = useState(liesStelle);
    const [zeigeWagen, setZeigeWagen] = useState(stelle?.wagen ?? false);
    const [zeigeDa, setZeigeDa] = useState(stelle?.da ?? false);
    const liste = useMemo(() => (daten ? berechneListe(daten) : null), [daten]);
    // Zurück aus dem Rezept: wieder dorthin scrollen, wo ihr wart
    const bereit = !!liste;
    useEffect(() => {
        if (!bereit || !stelle)
            return;
        sessionStorage.removeItem(MERKER);
        requestAnimationFrame(() => window.scrollTo(0, stelle.y));
    }, [bereit, stelle]);
    function merkeStelle() {
        try {
            sessionStorage.setItem(MERKER, JSON.stringify({ y: window.scrollY, wagen: zeigeWagen, da: zeigeDa }));
        }
        catch { /* egal */ }
    }
    if (!liste || !daten) {
        return (_jsx("main", { className: "page", children: fehler ? _jsx("div", { className: "error", children: fehler }) : verbindung === 'offline'
                ? _jsxs("div", { className: "card center stack", children: [_jsx("span", { style: { fontSize: 48 }, children: "\uD83D\uDCE1" }), _jsx("p", { className: "muted", children: "Gerade kein Netz und noch keine Liste auf diesem Ger\u00E4t. Sobald ihr wieder online seid, ist sie da." })] })
                : _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" }) }));
    }
    const offen = liste.zeilen.filter((z) => z.status === 'offen');
    const wagen = liste.zeilen.filter((z) => z.status === 'gekauft');
    const da = liste.zeilen.filter((z) => z.status === 'vorhanden');
    const gesamt = liste.zeilen.length;
    const fertig = gesamt - offen.length;
    // Nach Abteilung gruppieren, eigene Zusätze ohne Abteilung ganz unten
    const abteilungen = [...daten.abteilungen.map((a) => ({ id: a.id, name: a.name, ico: ABTEILUNG_ICO[a.name] ?? '🛍️' })),
        { id: null, name: 'Eigene Zusätze', ico: '✍️' }];
    const bekannt = new Set(daten.abteilungen.map((a) => a.id));
    const gruppen = abteilungen.map((a) => ({
        ...a,
        zeilen: offen.filter((z) => (a.id === null ? !z.abteilung_id || !bekannt.has(z.abteilung_id) : z.abteilung_id === a.id))
            .sort((x, y) => name(x).localeCompare(name(y), 'de')),
    })).filter((g) => g.zeilen.length);
    const salatTage = daten.plan.filter((e) => e.beilagensalat && liste.tage.includes(e.datum));
    const eigeneVorrat = new Map(daten.posten.filter((p) => !p.plan_eintrag_id && p.zutat_id).map((p) => [p.zutat_id, p]));
    // ---------- Aktionen ----------
    function setze(z, status) {
        if (navigator.vibrate)
            navigator.vibrate(12);
        if (z.art === 'plan')
            aendern({ typ: 'markieren', eintraege: hakenFuer(z, status) });
        else
            aendern({ typ: 'eigen', posten: { ...z.posten, abgehakt: status !== null, vorhanden: status === 'vorhanden' } });
    }
    function entfernen(p) { aendern({ typ: 'eigen_loeschen', ids: [p.id] }); }
    function hinzufuegen(ev) {
        ev.preventDefault();
        const text = neu.trim();
        if (!text)
            return;
        const zutat = daten.zutaten.find((z) => normal(z.name) === normal(text));
        const doppelt = daten.posten.some((p) => !p.plan_eintrag_id && !p.abgehakt &&
            (zutat ? p.zutat_id === zutat.id : normal(p.freitext ?? '') === normal(text)));
        if (!doppelt) {
            aendern({ typ: 'eigen', posten: {
                    id: crypto.randomUUID(), haushalt_id: haushalt.id, zutat_id: zutat?.id ?? null, freitext: zutat ? null : text,
                    plan_eintrag_id: null, quelle: null, rezept_id: null, mengen: {}, abgehakt: false, vorhanden: false,
                } });
        }
        setNeu('');
    }
    function vorratLeer(zutatId) {
        const p = eigeneVorrat.get(zutatId);
        if (p)
            entfernen(p);
        else
            aendern({ typ: 'eigen', posten: {
                    id: crypto.randomUUID(), haushalt_id: haushalt.id, zutat_id: zutatId, freitext: null,
                    plan_eintrag_id: null, quelle: null, rezept_id: null, mengen: {}, abgehakt: false, vorhanden: false,
                } });
    }
    function aufraeumen() {
        const ids = [...wagen, ...da].filter((z) => z.art === 'eigen').map((z) => z.posten.id);
        if (ids.length)
            aendern({ typ: 'eigen_loeschen', ids });
    }
    const v = VERBINDUNG[verbindung];
    const von = liste.tage[0], bis = liste.tage[liste.tage.length - 1];
    const eigeneErledigt = [...wagen, ...da].some((z) => z.art === 'eigen');
    return (_jsxs("main", { className: "page einkaufseite", children: [_jsxs("header", { className: "kopf", style: { alignItems: 'flex-start' }, children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: "Einkaufsliste" }), _jsx("h1", { children: "Was brauchen wir?" }), _jsxs("p", { className: "muted klein", style: { marginTop: 4 }, children: ["F\u00FCr ", wochentag(von), " ", alsDatum(von).getDate(), ". bis ", wochentag(bis), " ", alsDatum(bis).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }), ' · ', liste.gerichte === 1 ? '1 Gericht' : `${liste.gerichte} Gerichte`] })] }), _jsxs("span", { className: `netz ${v.klasse}`, title: verbindung === 'live' ? 'Haken erscheinen sofort auf dem anderen Handy' : undefined, children: [_jsx("i", {}), v.text] })] }), (verbindung === 'offline' || wartend > 0) && (_jsxs("div", { className: "offlineband", children: [_jsx("span", { "aria-hidden": true, children: "\uD83D\uDCE1" }), _jsxs("p", { children: [verbindung === 'offline' ? 'Kein Netz – ihr könnt trotzdem weiter abhaken.' : 'Wird übertragen …', wartend > 0 && ` ${wartend === 1 ? '1 Änderung wartet' : `${wartend} Änderungen warten`} und wird automatisch nachgetragen.`] })] })), fehler && _jsx("div", { className: "error", children: fehler }), gesamt > 0 && (_jsxs("div", { className: "fortschritt", "aria-label": `${fertig} von ${gesamt} erledigt`, children: [_jsx("span", { children: offen.length === 0 ? 'Alles erledigt 🎉' : `${fertig} von ${gesamt} erledigt` }), _jsx("div", { className: "balken", children: _jsx("b", { style: { width: `${(fertig / gesamt) * 100}%` } }) })] })), _jsxs("form", { className: "hinzu", onSubmit: hinzufuegen, children: [_jsx("input", { className: "input", value: neu, onChange: (e) => setNeu(e.target.value), maxLength: 80, placeholder: "Noch etwas? z. B. Klopapier", "aria-label": "Eigenen Eintrag hinzuf\u00FCgen", list: "einkauf-zutaten" }), _jsx("datalist", { id: "einkauf-zutaten", children: daten.zutaten.map((z) => _jsx("option", { value: z.name }, z.id)) }), _jsx("button", { className: "btn", disabled: !neu.trim(), "aria-label": "Hinzuf\u00FCgen", children: "\uFF0B" })] }), gesamt === 0 && (_jsxs("div", { className: "card center stack leer", children: [_jsx("span", { style: { fontSize: 56 }, "aria-hidden": true, children: "\uD83D\uDED2" }), _jsx("h2", { children: "Noch nichts zu kaufen" }), _jsx("p", { className: "muted", children: "Sobald ihr im Wochenplan Gerichte ausw\u00E4hlt, landen die Zutaten hier, passend zur Personenzahl und nach Abteilung sortiert." }), _jsx(Link, { to: "/plan", className: "btn", children: "\uD83D\uDCC5 Zum Wochenplan" })] })), gruppen.map((g) => (_jsxs("section", { className: "card abteilung", children: [_jsxs("h2", { children: [_jsx("span", { "aria-hidden": true, children: g.ico }), g.name, _jsx("small", { children: g.zeilen.length })] }), _jsx("ul", { children: g.zeilen.map((z) => _jsx(ListenZeile, { z: z, setze: setze, entfernen: entfernen, merke: merkeStelle }, z.key)) })] }, g.id ?? 'eigen'))), offen.length === 0 && gesamt > 0 && (_jsxs("div", { className: "card center stack fertigkarte", children: [_jsx("span", { style: { fontSize: 56 }, "aria-hidden": true, children: "\uD83C\uDF89" }), _jsx("h2", { children: "Alles im Wagen!" }), _jsx("p", { className: "muted", children: "Gut gemacht. Neue Gerichte im Plan erscheinen hier automatisch." })] })), liste.vorrat.length > 0 && (_jsxs("details", { className: "card vorratcheck", children: [_jsxs("summary", { children: [_jsx("span", { className: "vc-ico", "aria-hidden": true, children: "\uD83E\uDDC2" }), _jsxs("span", { children: [_jsx("b", { children: "Vorrat pr\u00FCfen" }), _jsxs("small", { children: ["F\u00FCr den Plan braucht ihr auch ", liste.vorrat.length, " Dinge aus dem Vorrat"] })] }), _jsx("span", { className: "vc-pfeil", "aria-hidden": true, children: "\u203A" })] }), _jsx("p", { className: "muted klein", children: "Ist etwas leer? Antippen, dann kommt es auf die Liste." }), _jsx("div", { className: "chips", children: liste.vorrat.map((v) => {
                            const an = eigeneVorrat.has(v.zutat.id);
                            return (_jsxs("button", { type: "button", className: `chip vorratchip${an ? ' an' : ''}`, "aria-pressed": an, title: `für ${v.wofuer.join(', ')}`, onClick: () => vorratLeer(v.zutat.id), children: [an ? '✓ ' : '', v.zutat.name] }, v.zutat.id));
                        }) })] })), salatTage.length > 0 && (_jsxs(Link, { to: "/mehr/salat", className: "salatband", children: [_jsx("span", { "aria-hidden": true, children: "\uD83E\uDD6C" }), _jsxs("span", { children: ["Beilagensalat an ", salatTage.length === 1 ? '1 Tag' : `${salatTage.length} Tagen`, " ist mit drauf.", _jsx("b", { children: " Mischung anpassen \u203A" })] })] })), wagen.length > 0 && (_jsxs("section", { className: "erledigt", children: [_jsxs("button", { type: "button", className: "erl-kopf", "aria-expanded": zeigeWagen, onClick: () => setZeigeWagen(!zeigeWagen), children: [_jsx("span", { "aria-hidden": true, children: "\uD83D\uDED2" }), " Im Wagen ", _jsx("small", { children: wagen.length }), _jsx("span", { className: `vc-pfeil${zeigeWagen ? ' auf' : ''}`, "aria-hidden": true, children: "\u203A" })] }), zeigeWagen && _jsx("ul", { className: "card", children: wagen.map((z) => _jsx(ListenZeile, { z: z, setze: setze, entfernen: entfernen, merke: merkeStelle }, z.key)) })] })), da.length > 0 && (_jsxs("section", { className: "erledigt", children: [_jsxs("button", { type: "button", className: "erl-kopf", "aria-expanded": zeigeDa, onClick: () => setZeigeDa(!zeigeDa), children: [_jsx("span", { "aria-hidden": true, children: "\uD83C\uDFE0" }), " Haben wir schon ", _jsx("small", { children: da.length }), _jsx("span", { className: `vc-pfeil${zeigeDa ? ' auf' : ''}`, "aria-hidden": true, children: "\u203A" })] }), zeigeDa && _jsx("ul", { className: "card", children: da.map((z) => _jsx(ListenZeile, { z: z, setze: setze, entfernen: entfernen, merke: merkeStelle }, z.key)) })] })), eigeneErledigt && (_jsx("button", { type: "button", className: "btn ghost block", onClick: aufraeumen, children: "\uD83E\uDDF9 Erledigte eigene Eintr\u00E4ge entfernen" })), gesamt > 0 && _jsx("p", { className: "muted klein center tipp", children: "Tippen = im Wagen \u00B7 nach links wischen oder \uD83C\uDFE0 = haben wir schon" })] }));
}
const name = (z) => (z.art === 'plan' ? z.zutat.name : z.name);
function ListenZeile({ z, setze, entfernen, merke }) {
    const [dx, setDx] = useState(0);
    const start = useRef(null);
    const erledigt = z.status !== 'offen';
    const kannDa = z.art === 'plan' || !!z.zutat;
    const touchStart = (e) => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
    const touchMove = (e) => {
        if (!start.current || erledigt || !kannDa)
            return;
        const x = e.touches[0].clientX - start.current.x, y = e.touches[0].clientY - start.current.y;
        if (Math.abs(y) > Math.abs(x))
            return;
        setDx(Math.max(-110, Math.min(0, x)));
    };
    const touchEnd = () => {
        if (dx < -70)
            setze(z, 'vorhanden');
        setDx(0);
        start.current = null;
    };
    return (_jsxs("li", { className: `ezeile ${z.status}`, children: [_jsx("div", { className: "ez-hinten", "aria-hidden": true, children: _jsx("span", { children: "\uD83C\uDFE0 Haben wir" }) }), _jsxs("div", { className: "ez-vorne", style: { transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? 'none' : undefined }, onTouchStart: touchStart, onTouchMove: touchMove, onTouchEnd: touchEnd, children: [_jsxs("div", { className: "ez-haupt", children: [_jsx("button", { type: "button", className: "ez-tipp", "aria-pressed": erledigt, "aria-label": name(z), onClick: () => setze(z, erledigt ? null : 'gekauft') }), _jsx("span", { className: "ez-kreis", children: z.status === 'gekauft' ? _jsx(Haken, {}) : z.status === 'vorhanden' ? '🏠' : null }), _jsxs("span", { className: "ez-text", children: [_jsx("b", { children: name(z) }), z.art === 'plan'
                                        ? _jsxs("small", { className: z.herkunft.some((h) => h.rezept_id) ? 'mit-rezept' : undefined, children: [z.herkunft.map((h, i) => (_jsxs(Fragment, { children: [i > 0 && ' · ', _jsx("span", { children: h.rezept_id
                                                                ? _jsx(Link, { className: "ez-rezept", onClick: merke, to: `/rezepte/${h.rezept_id}?personen=${h.personen}&zutat=${z.zutat.id}&von=einkauf`, "aria-label": `Rezept ${h.text} öffnen`, children: h.text })
                                                                : h.text })] }, h.text))), z.teilweise ? ' · Rest' : ''] })
                                        : _jsx("small", { children: z.zutat?.grundvorrat ? 'Vorrat auffüllen' : 'Eigener Eintrag' })] }), z.art === 'plan' && z.anzeige && _jsxs("span", { className: "ez-menge", children: [z.teilweise ? 'noch ' : '', z.anzeige] })] }), !erledigt && z.art === 'plan' && (_jsx("button", { type: "button", className: "ez-da", onClick: () => setze(z, 'vorhanden'), "aria-label": `${name(z)}: haben wir schon`, children: "\uD83C\uDFE0" })), z.art === 'eigen' && !erledigt && (_jsx("button", { type: "button", className: "ez-da", onClick: () => entfernen(z.posten), "aria-label": `${name(z)} entfernen`, children: "\u2715" }))] })] }));
}
