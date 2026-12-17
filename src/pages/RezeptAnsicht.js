import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild';
import RezeptBewertung from '../components/RezeptBewertung';
import { useFrisch } from '../lib/frisch';
import { AUFWAND, GRUPPEN, MAHLZEITEN, UMFANG, ladeRezept, loescheRezept, mengeText, zeitText } from '../lib/rezepte';
import { useStammdaten } from '../lib/stammdaten';
import { fehlertext } from '../lib/supabase';
function quelleText(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    }
    catch {
        return url;
    }
}
function ZutatZeile({ z, faktor, markiert }) {
    const menge = z.menge === null ? '' : mengeText(z.menge * faktor);
    return (_jsxs("li", { className: markiert ? 'markiert' : undefined, "data-zutat": z.zutat_id, children: [_jsx("span", { className: "menge", children: menge ? `${menge}${z.einheit ? ` ${z.einheit}` : ''}` : _jsx("small", { className: "muted", children: "n. B." }) }), _jsxs("span", { children: [z.name, z.notiz && _jsxs("small", { className: "muted", children: [" \u00B7 ", z.notiz] })] })] }));
}
export default function RezeptAnsicht() {
    const { id } = useParams();
    const nav = useNavigate();
    // Aus der Einkaufsliste: ?personen=4&zutat=<id>&von=einkauf
    const [suche] = useSearchParams();
    const ausEinkauf = suche.get('von') === 'einkauf';
    const planPersonen = Number(suche.get('personen')) || 0;
    const markZutat = suche.get('zutat');
    const { daten } = useStammdaten();
    const [r, setR] = useState(undefined);
    const [fehler, setFehler] = useState('');
    const [portionen, setPortionen] = useState(2);
    const [loeschen, setLoeschen] = useState(false);
    const [erledigt, setErledigt] = useState(new Set());
    const frisch = useFrisch();
    useEffect(() => {
        if (!id)
            return;
        ladeRezept(id).then((x) => {
            setR(x);
            if (x)
                setPortionen(planPersonen >= 1 && planPersonen <= 20 ? planPersonen : x.grundportionen);
        }).catch((e) => setFehler(fehlertext(e)));
    }, [id, planPersonen, frisch]);
    // Hervorgehobene Zutat in den Blick holen
    useEffect(() => {
        if (!r || !markZutat)
            return;
        const el = document.querySelector(`[data-zutat="${CSS.escape(markZutat)}"]`);
        if (el)
            setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    }, [r, markZutat]);
    const kats = useMemo(() => {
        const m = new Map(daten?.kategorien.map((k) => [k.id, k]) ?? []);
        return r?.kategorien.map((k) => m.get(k)).filter((k) => !!k) ?? [];
    }, [r, daten]);
    if (fehler)
        return _jsx("main", { className: "page", children: _jsx("div", { className: "error", children: fehler }) });
    if (r === undefined)
        return _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" });
    if (r === null)
        return (_jsx("main", { className: "page", children: _jsxs("div", { className: "card center stack", children: [_jsx("p", { children: "Dieses Rezept gibt es nicht (mehr)." }), _jsx(Link, { to: "/rezepte", className: "btn ghost", children: "Zur Sammlung" })] }) }));
    const faktor = portionen / r.grundportionen;
    const einkauf = r.zutaten.filter((z) => !z.grundvorrat);
    const vorrat = r.zutaten.filter((z) => z.grundvorrat);
    async function wegDamit() {
        try {
            await loescheRezept(r.id, r.foto_url);
            nav('/rezepte', { replace: true });
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
    }
    return (_jsxs("main", { className: "page rezeptseite", children: [_jsxs("div", { className: "titelbild", children: [_jsx(RezeptBild, { pfad: r.foto_url, name: r.name, emoji: gerichtEmoji(r.name, kats.map((k) => k.name), r.mahlzeit), gross: true }), ausEinkauf
                        ? _jsx("button", { type: "button", className: "rundknopf zurueck", "aria-label": "Zur\u00FCck zur Einkaufsliste", onClick: () => (window.history.length > 1 ? nav(-1) : nav('/einkauf')), children: "\u2190" })
                        : _jsx(Link, { to: "/rezepte", className: "rundknopf zurueck", "aria-label": "Zur\u00FCck zur Sammlung", children: "\u2190" }), _jsx(Link, { to: `/rezepte/${r.id}/bearbeiten`, className: "rundknopf bearbeiten", "aria-label": "Bearbeiten", children: "\u270E" })] }), _jsxs("div", { className: "stack-s", children: [(() => { const m = MAHLZEITEN.find((x) => x.id === r.mahlzeit); return _jsxs("p", { className: "kicker", children: [m.ico, " ", m.text] }); })(), _jsx("h1", { children: r.name }), r.beschreibung && _jsx("p", { className: "muted", children: r.beschreibung })] }), _jsxs("div", { className: "fakten", children: [_jsxs("div", { children: [_jsx("span", { children: AUFWAND[r.aufwand].ico }), _jsx("b", { children: AUFWAND[r.aufwand].text }), _jsx("small", { children: "Aufwand" })] }), _jsxs("div", { children: [_jsx("span", { children: "\u23F1\uFE0F" }), _jsx("b", { children: zeitText(r.zeit_minuten) || '–' }), _jsx("small", { children: r.ruhezeit_minuten ? `+ ${zeitText(r.ruhezeit_minuten)} Ruhe` : 'Zeit' })] }), _jsxs("div", { children: [_jsx("span", { children: r.umfang === 'leicht' ? '🥗' : '🍛' }), _jsx("b", { children: UMFANG[r.umfang] }), _jsx("small", { children: "Umfang" })] }), _jsxs("div", { children: [_jsx("span", { children: r.aufwaermbar ? '♨️' : '🍽️' }), _jsx("b", { children: r.aufwaermbar ? 'Ja' : 'Frisch' }), _jsx("small", { children: "Aufw\u00E4rmbar" })] })] }), _jsx(RezeptBewertung, { rezeptId: r.id }), (kats.length > 0 || r.schlagworte.length > 0) && (_jsxs("div", { className: "chips", children: [GRUPPEN.flatMap((g) => kats.filter((k) => k.gruppe === g.id).map((k) => (_jsxs("span", { className: "chip fest", children: [g.ico, " ", k.name] }, k.id)))), r.schlagworte.map((s) => _jsxs("span", { className: "chip frei", children: ["#", s] }, s))] })), _jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "kopf", children: [_jsx("h2", { children: "Zutaten" }), _jsxs("div", { className: "stepper", role: "group", "aria-label": "Portionen", children: [_jsx("button", { type: "button", onClick: () => setPortionen(Math.max(1, portionen - 1)), "aria-label": "Weniger Portionen", children: "\u2212" }), _jsxs("span", { children: [_jsx("b", { children: portionen }), " ", portionen === 1 ? 'Portion' : 'Portionen'] }), _jsx("button", { type: "button", onClick: () => setPortionen(Math.min(20, portionen + 1)), "aria-label": "Mehr Portionen", children: "\uFF0B" })] })] }), ausEinkauf && planPersonen > 0 && (_jsxs("p", { className: "ausliste", children: ["\uD83D\uDED2 ", portionen === planPersonen
                                ? _jsxs(_Fragment, { children: ["Umgerechnet auf ", _jsxs("b", { children: [planPersonen, " ", planPersonen === 1 ? 'Portion' : 'Portionen'] }), " wie im Plan."] })
                                : _jsxs(_Fragment, { children: ["Im Plan sind ", _jsxs("b", { children: [planPersonen, " ", planPersonen === 1 ? 'Portion' : 'Portionen'] }), " eingetragen."] })] })), _jsx("ul", { className: "zutatenliste", children: einkauf.map((z, i) => _jsx(ZutatZeile, { z: z, faktor: faktor, markiert: z.zutat_id === markZutat }, i)) }), vorrat.length > 0 && (_jsxs(_Fragment, { children: [_jsx("h3", { className: "vorrat-titel", children: "Aus dem Vorrat" }), _jsx("ul", { className: "zutatenliste vorrat", children: vorrat.map((z, i) => _jsx(ZutatZeile, { z: z, faktor: faktor }, i)) })] }))] }), r.schritte.length > 0 && (_jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Zubereitung" }), _jsx("ol", { className: "schritte", children: r.schritte.map((s, i) => (_jsxs("li", { className: erledigt.has(i) ? 'erledigt' : '', onClick: () => {
                                const n = new Set(erledigt);
                                if (n.has(i))
                                    n.delete(i);
                                else
                                    n.add(i);
                                setErledigt(n);
                            }, children: [_jsx("span", { className: "nr", children: erledigt.has(i) ? '✓' : i + 1 }), _jsx("p", { children: s })] }, i))) }), _jsx("p", { className: "muted klein", children: "Tipp: Schritt antippen, um ihn abzuhaken." })] })), r.quelle && (/^https?:\/\//.test(r.quelle)
                ? _jsxs("a", { className: "quelle", href: r.quelle, target: "_blank", rel: "noreferrer", children: ["\uD83D\uDD17 Original auf ", quelleText(r.quelle)] })
                : _jsxs("p", { className: "quelle", children: ["\uD83D\uDCDA ", r.quelle] })), !loeschen ? (_jsx("button", { className: "btn ghost block", onClick: () => setLoeschen(true), children: "\uD83D\uDDD1\uFE0F Rezept l\u00F6schen" })) : (_jsxs("div", { className: "card stack warnung", children: [_jsxs("p", { children: [_jsxs("b", { children: ["\u201E", r.name, "\u201C wirklich l\u00F6schen?"] }), " Das l\u00E4sst sich nicht r\u00FCckg\u00E4ngig machen."] }), _jsxs("div", { className: "row", children: [_jsx("button", { className: "btn ghost", style: { flex: 1 }, onClick: () => setLoeschen(false), children: "Behalten" }), _jsx("button", { className: "btn", style: { flex: 1 }, onClick: wegDamit, children: "L\u00F6schen" })] })] }))] }));
}
