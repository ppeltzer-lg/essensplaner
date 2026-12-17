import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import BewertenKarte from '../components/BewertenKarte';
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild';
import { SterneAnzeige } from '../components/Sterne';
import { useFrisch } from '../lib/frisch';
import { ladeWertungen, wertungVon } from '../lib/bewertungen';
import { useAuth } from '../lib/auth';
import { SCHICHTEN, STANDARD_PERSONEN, VORAUSWAHL, alsDatum, ladePlan, ladeZuletzt, naechsteTage, plusTage, setzeTag, tagName, vorschlaege, wirksam, wochentag, zuletztText, } from '../lib/plan';
import { AUFWAND, UMFANG, ladeRezepte, normal, zeitText } from '../lib/rezepte';
import { useStammdaten } from '../lib/stammdaten';
import { fehlertext } from '../lib/supabase';
const PERSONEN = [2, 3, 4];
const SCHICHT_KLASSE = { frei: 'fe', frueh: 'fr', spaet: 'sp' };
function Haken({ groesse = 12 }) {
    return (_jsx("svg", { width: groesse, height: groesse, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "4", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: _jsx("path", { d: "M5 12.5l4.5 4.5L19 7" }) }));
}
export default function Plan() {
    const { haushalt } = useAuth();
    const { daten } = useStammdaten();
    const tage = useMemo(() => naechsteTage(5), []);
    const [params, setParams] = useSearchParams();
    const aktiv = Math.min(4, Math.max(0, Number(params.get('tag') ?? 0) || 0));
    const datum = tage[aktiv];
    const [plan, setPlan] = useState(null);
    const [rezepte, setRezepte] = useState(null);
    const [zuletzt, setZuletzt] = useState(new Map());
    const [wertungen, setWertungen] = useState(new Map());
    const [fehler, setFehler] = useState('');
    const [seeds, setSeeds] = useState({});
    const [richtung, setRichtung] = useState(1);
    const [auswahl, setAuswahl] = useState(false);
    const [frage, setFrage] = useState(null);
    const version = useRef({});
    const wisch = useRef(null);
    const frisch = useFrisch();
    useEffect(() => {
        Promise.all([ladePlan(plusTage(tage[0], -14), plusTage(tage[4], 15)), ladeRezepte(), ladeZuletzt(), ladeWertungen().catch(() => new Map())])
            .then(([p, r, z, w]) => { setPlan(new Map(p.map((e) => [e.datum, e]))); setRezepte(r); setZuletzt(z); setWertungen(w); })
            .catch((e) => setFehler(fehlertext(e)));
    }, [tage, frisch]);
    const katMap = useMemo(() => new Map(daten?.kategorien.map((k) => [k.id, k]) ?? []), [daten]);
    const rezeptVon = useMemo(() => new Map(rezepte?.map((r) => [r.id, r]) ?? []), [rezepte]);
    /** Ändert einen Tag sofort sichtbar und speichert im Hintergrund */
    const aendern = useCallback(async (d, felder) => {
        if (!haushalt)
            return null;
        const v = (version.current[d] = (version.current[d] ?? 0) + 1);
        setPlan((p) => {
            const m = new Map(p);
            const alt = m.get(d) ?? {
                id: '', haushalt_id: haushalt.id, datum: d, rezept_id: null, personen: STANDARD_PERSONEN, schicht: null,
                aufwand: null, umfang: null, beilagensalat: false, cheat_day: false, doppelt: false, reste_von: null,
            };
            m.set(d, { ...alt, ...felder });
            return m;
        });
        try {
            const neu = await setzeTag(haushalt.id, d, felder);
            if (version.current[d] === v)
                setPlan((p) => new Map(p).set(d, neu));
            setFehler('');
            return neu;
        }
        catch (e) {
            setFehler(fehlertext(e));
            return null;
        }
    }, [haushalt]);
    function geheZu(i) {
        if (i < 0 || i > 4 || i === aktiv)
            return;
        setRichtung(i > aktiv ? 1 : -1);
        setParams(i ? { tag: String(i) } : {}, { replace: true });
    }
    const e = plan?.get(datum);
    const w = wirksam(e);
    const vor = VORAUSWAHL[e?.schicht ?? 'keine'];
    const liste = useMemo(() => {
        if (!plan || !rezepte || !daten)
            return [];
        return vorschlaege({ datum, eintrag: e, rezepte, plan, fenster: tage, zuletzt, kategorien: katMap, wertungen, seed: seeds[datum] ?? 0 });
        // Nur bei geänderten Tageseinstellungen neu berechnen, nicht bei jeder Auswahl
    }, [datum, e?.schicht, e?.aufwand, e?.umfang, e?.cheat_day, rezepte, daten, seeds[datum], zuletzt, katMap, wertungen, plan === null]);
    const gewaehlt = e?.rezept_id ? rezeptVon.get(e.rezept_id) : undefined;
    const resteQuelle = e?.reste_von ? [...(plan?.values() ?? [])].find((x) => x.id === e.reste_von) : undefined;
    const geplant = tage.filter((d) => plan?.get(d)?.rezept_id).length;
    // ---------- Aktionen ----------
    async function waehle(rezeptId) {
        if (!e && !rezeptId)
            return;
        const neu = e?.rezept_id === rezeptId ? null : rezeptId;
        const felder = { rezept_id: neu };
        if (!neu && e?.doppelt)
            felder.doppelt = false;
        const eintrag = await aendern(datum, felder);
        // Doppelportion: der Folgetag bekommt das neue Gericht mit
        const morgen = plusTage(datum, 1), n = plan?.get(morgen);
        if (eintrag && n?.reste_von === eintrag.id) {
            await aendern(morgen, neu && eintrag.doppelt ? { rezept_id: neu } : { rezept_id: null, reste_von: null });
        }
    }
    async function doppeltKochen(an) {
        if (!e?.rezept_id)
            return;
        const morgen = plusTage(datum, 1), n = plan?.get(morgen);
        if (!an) {
            await aendern(datum, { doppelt: false });
            if (n?.reste_von && n.reste_von === e.id)
                await aendern(morgen, { rezept_id: null, reste_von: null });
            return;
        }
        const los = async () => {
            setFrage(null);
            const quelle = await aendern(datum, { doppelt: true });
            if (quelle)
                await aendern(morgen, { rezept_id: quelle.rezept_id, reste_von: quelle.id, cheat_day: false });
        };
        const belegt = n?.rezept_id && n.reste_von !== e.id ? rezeptVon.get(n.rezept_id) : undefined;
        if (belegt)
            setFrage({ text: `${tagName(morgen)} ist schon „${belegt.name}“ geplant. Durch die Reste ersetzen?`, ja: los });
        else
            await los();
    }
    async function resteAufloesen() {
        if (!e)
            return;
        await aendern(datum, { rezept_id: null, reste_von: null });
        if (resteQuelle)
            await aendern(resteQuelle.datum, { doppelt: false });
    }
    // ---------- Darstellung ----------
    if (fehler && !plan)
        return _jsx("main", { className: "page", children: _jsx("div", { className: "error", children: fehler }) });
    if (!plan || !rezepte || !daten)
        return _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" });
    const hinweis = e?.cheat_day
        ? 'Cheat-Day: Heute zählt nur, worauf ihr Lust habt. Aufwand und Umfang ruhen.'
        : w.angepasst
            ? `Von euch angepasst. Die Vorauswahl${e?.schicht ? ` für ${SCHICHTEN.find((s) => s.id === e.schicht).text}` : ''} wäre ${AUFWAND[vor.aufwand].text.toLowerCase()} und ${UMFANG[vor.umfang].toLowerCase()}.`
            : vor.text;
    const chip = (an, extra = '') => `pchip${an ? ' an' : ''}${extra ? ` ${extra}` : ''}`;
    const angezeigt = gewaehlt && !liste.some((v) => v.rezept.id === gewaehlt.id)
        ? [{ rezept: gewaehlt, art: 'eigen', gruende: [], hinweise: [], zuletzt: zuletztText(zuletzt.get(gewaehlt.id), datum), sammlung: true }, ...liste]
        : liste;
    return (_jsxs("main", { className: "page planseite", children: [_jsxs("header", { className: "kopf", style: { alignItems: 'flex-start' }, children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: "Wochenplan" }), _jsx("h1", { children: "Was essen wir?" }), _jsxs("p", { className: "muted klein", style: { marginTop: 4 }, children: ["Die n\u00E4chsten 5 Tage \u00B7 ", wochentag(tage[0]), " ", alsDatum(tage[0]).getDate(), ". bis ", wochentag(tage[4]), " ", alsDatum(tage[4]).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })] })] }), _jsxs(Link, { to: "/plan/kalender", className: "kalenderknopf", "aria-label": "Dienstplan-Kalender \u00F6ffnen", children: [_jsx("span", { "aria-hidden": true, children: "\uD83D\uDDD3\uFE0F" }), "Dienstplan"] })] }), _jsx(BewertenKarte, { onBewertet: () => ladeWertungen().then(setWertungen).catch(() => { }) }), _jsx("nav", { className: "tagesleiste", "aria-label": "Tage", children: tage.map((d, i) => {
                    const x = plan.get(d);
                    const pille = x?.cheat_day ? 'Cheat' : x?.schicht ? SCHICHTEN.find((s) => s.id === x.schicht).kurz : '–';
                    return (_jsxs("button", { type: "button", className: `tag${i === aktiv ? ' an' : ''}`, onClick: () => geheZu(i), "aria-current": i === aktiv ? 'date' : undefined, "aria-label": `${tagName(d)}, ${pille}${x?.rezept_id ? `, geplant: ${rezeptVon.get(x.rezept_id)?.name ?? ''}` : ', noch offen'}`, children: [_jsx("span", { className: "tg-wt", children: i === 0 ? 'Heute' : wochentag(d) }), _jsx("span", { className: "tg-nr", children: alsDatum(d).getDate() }), _jsx("span", { className: `pille ${x?.cheat_day ? 'ch' : x?.schicht ? SCHICHT_KLASSE[x.schicht] : 'leer'}`, children: pille }), x?.rezept_id && _jsx("span", { className: `tg-haken${x.reste_von ? ' reste' : ''}`, children: x.reste_von ? '♨' : _jsx(Haken, {}) })] }, d));
                }) }), _jsxs("div", { className: "fortschritt", "aria-label": `${geplant} von 5 Tagen geplant`, children: [_jsx("span", { children: geplant === 5 ? 'Alle 5 Tage geplant 🎉' : `${geplant} von 5 Tagen geplant` }), _jsx("div", { children: tage.map((d) => _jsx("i", { className: plan.get(d)?.rezept_id ? 'voll' : '' }, d)) })] }), fehler && _jsx("div", { className: "error", children: fehler }), _jsxs("section", { className: `tageskarte card rein-${richtung > 0 ? 'r' : 'l'}`, onTouchStart: (ev) => { wisch.current = ev.touches[0].clientX; }, onTouchEnd: (ev) => {
                    if (wisch.current === null)
                        return;
                    const dx = ev.changedTouches[0].clientX - wisch.current;
                    wisch.current = null;
                    if (Math.abs(dx) > 60)
                        geheZu(aktiv + (dx < 0 ? 1 : -1));
                }, children: [_jsxs("div", { className: "tk-kopf", children: [_jsx("button", { type: "button", className: "pfeil", onClick: () => geheZu(aktiv - 1), disabled: aktiv === 0, "aria-label": "Vorheriger Tag", children: "\u2039" }), _jsxs("div", { children: [_jsxs("h2", { children: [tagName(datum), aktiv > 1 ? '' : `, ${wochentag(datum, true)}`] }), _jsxs("p", { className: "muted klein", children: [alsDatum(datum).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }), " \u00B7 wischen zum Bl\u00E4ttern"] })] }), _jsx("button", { type: "button", className: "pfeil", onClick: () => geheZu(aktiv + 1), disabled: aktiv === 4, "aria-label": "N\u00E4chster Tag", children: "\u203A" })] }), _jsxs("div", { className: "pgruppen", children: [_jsxs("div", { className: "pgruppe breit", children: [_jsx("span", { className: "plabel", children: "Schicht" }), _jsx("div", { role: "group", "aria-label": "Schicht", className: "pchips", children: SCHICHTEN.map((s) => (_jsx("button", { type: "button", className: chip(e?.schicht === s.id, SCHICHT_KLASSE[s.id]), "aria-pressed": e?.schicht === s.id, onClick: () => aendern(datum, e?.schicht === s.id ? { schicht: null, aufwand: null, umfang: null } : { schicht: s.id, aufwand: null, umfang: null }), children: s.text }, s.id))) })] }), _jsxs("div", { className: "pgruppe breit", children: [_jsx("span", { className: "plabel", children: "Aufwand" }), _jsx("div", { role: "group", "aria-label": "Aufwand", className: "pchips", children: Object.keys(AUFWAND).map((a) => (_jsx("button", { type: "button", className: chip(!e?.cheat_day && w.aufwand === a), "aria-pressed": w.aufwand === a, disabled: e?.cheat_day, onClick: () => aendern(datum, { aufwand: a === vor.aufwand ? null : a }), children: AUFWAND[a].text }, a))) })] }), _jsxs("div", { className: "pgruppe", style: { flex: '1.6 1 0' }, children: [_jsx("span", { className: "plabel", children: "Umfang" }), _jsx("div", { role: "group", "aria-label": "Umfang", className: "pchips", children: Object.keys(UMFANG).map((u) => (_jsx("button", { type: "button", className: chip(!e?.cheat_day && w.umfang === u), "aria-pressed": w.umfang === u, disabled: e?.cheat_day, onClick: () => aendern(datum, { umfang: u === vor.umfang ? null : u }), children: UMFANG[u] }, u))) })] }), _jsxs("div", { className: "pgruppe", style: { flex: '1.4 1 0' }, children: [_jsx("span", { className: "plabel", children: "Personen" }), _jsx("div", { role: "group", "aria-label": "Personen", className: "pchips", children: PERSONEN.map((p) => (_jsx("button", { type: "button", className: chip((e?.personen ?? STANDARD_PERSONEN) === p), "aria-pressed": (e?.personen ?? STANDARD_PERSONEN) === p, onClick: () => aendern(datum, { personen: p }), children: p }, p))) })] })] }), _jsxs("div", { className: "phinweis", children: [_jsx("span", { "aria-hidden": true, children: "\u24D8" }), _jsx("p", { children: hinweis }), w.angepasst && !e?.cheat_day && (_jsx("button", { type: "button", onClick: () => aendern(datum, { aufwand: null, umfang: null }), children: "Zur\u00FCcksetzen" }))] }), _jsxs("div", { className: "pchips", children: [_jsx("button", { type: "button", className: `ptog${e?.beilagensalat ? ' an' : ''}`, "aria-pressed": !!e?.beilagensalat, onClick: () => aendern(datum, { beilagensalat: !e?.beilagensalat }), children: "\uD83E\uDD6C Beilagensalat" }), _jsx("button", { type: "button", className: `ptog${e?.cheat_day ? ' an' : ''}`, "aria-pressed": !!e?.cheat_day, onClick: () => aendern(datum, { cheat_day: !e?.cheat_day }), children: "\u2B50 Cheat-Day" })] })] }, datum), resteQuelle && gewaehlt ? (_jsxs("section", { className: "restekarte card", children: [_jsx("div", { className: "rk-bild", children: _jsx(RezeptBild, { pfad: gewaehlt.foto_url, name: gewaehlt.name, emoji: gerichtEmoji(gewaehlt.name) }) }), _jsxs("div", { className: "stack-s", style: { flex: 1, minWidth: 0 }, children: [_jsxs("span", { className: "resteband", children: ["\u2668\uFE0E Reste vom ", wochentag(resteQuelle.datum, true)] }), _jsx("h3", { className: "vname", children: gewaehlt.name }), _jsx("p", { className: "muted klein", children: "Heute nur aufw\u00E4rmen. Die Zutaten werden am Kochtag gleich doppelt eingekauft." }), _jsxs("div", { className: "row", style: { flexWrap: 'wrap', marginTop: 4 }, children: [_jsx(Link, { to: `/rezepte/${gewaehlt.id}`, className: "btn ghost klein", children: "Rezept" }), _jsx("button", { type: "button", className: "btn ghost klein", onClick: resteAufloesen, children: "Doch frisch kochen" })] })] })] })) : (_jsxs("section", { className: "stack-s", "aria-label": "Vorschl\u00E4ge", children: [_jsxs("div", { className: "kopf", children: [_jsx("h2", { children: e?.rezept_id ? `${tagName(datum)} steht` : `Drei Ideen für ${aktiv < 2 ? tagName(datum).toLowerCase() : tagName(datum)}` }), _jsx("button", { type: "button", className: "mischen", onClick: () => setSeeds({ ...seeds, [datum]: (seeds[datum] ?? 0) + 1 }), children: "\u27F3 Neu mischen" })] }), gewaehlt && e && (_jsxs("div", { className: "fertigband", children: [_jsxs("div", { className: "fb-oben", children: [_jsx("span", { className: "fb-ico", children: _jsx(Haken, { groesse: 16 }) }), _jsxs("p", { children: [_jsx("b", { children: gewaehlt.name }), " f\u00FCr ", e.personen, " ", e.personen === 1 ? 'Person' : 'Personen', e.beilagensalat ? ' + Beilagensalat' : ''] }), aktiv < 4 && _jsxs("button", { type: "button", className: "fb-weiter", onClick: () => geheZu(aktiv + 1), children: [wochentag(tage[aktiv + 1]), " \u203A"] })] }), _jsxs("label", { className: "schalter", children: [_jsx("input", { type: "checkbox", checked: e.doppelt, onChange: (ev) => doppeltKochen(ev.target.checked) }), _jsx("span", { className: "spur" }), _jsxs("span", { children: [_jsx("b", { children: "Doppelt kochen" }), _jsx("small", { className: "muted", children: e.doppelt ? `${tagName(plusTage(datum, 1))} gibt es die Reste.` : gewaehlt.aufwaermbar ? 'Lässt sich gut aufwärmen. Morgen dann Reste essen.' : 'Morgen die Reste essen.' })] })] }), _jsx(Link, { to: `/rezepte/${gewaehlt.id}`, className: "fb-link", children: "Rezept ansehen \u2192" })] })), angezeigt.length === 0 && (_jsxs("div", { className: "card center stack", children: [_jsx("p", { className: "muted", children: "Noch keine Hauptgerichte in der Sammlung." }), _jsx(Link, { to: "/rezepte/neu", className: "btn", children: "\uFF0B Rezept anlegen" })] })), angezeigt.map((v, i) => {
                        const r = v.rezept, an = e?.rezept_id === r.id;
                        const katNamen = r.kategorien.map((k) => katMap.get(k)?.name ?? '');
                        return (_jsxs("button", { type: "button", className: `vorschlag${an ? ' an' : ''}`, "aria-pressed": an, style: { animationDelay: `${i * 60}ms` }, onClick: () => waehle(r.id), children: [_jsxs("div", { className: "v-bild", children: [_jsx(RezeptBild, { pfad: r.foto_url, name: r.name, emoji: gerichtEmoji(r.name, katNamen, r.mahlzeit) }), an && _jsx("span", { className: "v-haken", children: _jsx(Haken, { groesse: 14 }) })] }), _jsxs("div", { className: "v-text", children: ['sammlung' in v ? _jsx("span", { className: "v-eigen", children: "\uD83D\uDCCC Eure Wahl" })
                                            : v.art === 'neu'
                                                ? _jsxs("span", { className: "v-lange", children: ["\u2728 ", v.zuletzt === 'noch nie geplant' ? 'Mal was Neues probieren' : 'Braucht noch Sterne'] })
                                                : v.art === 'lange'
                                                    ? _jsx("span", { className: "v-lange", children: "\u2728 Lange nicht gegessen" })
                                                    : _jsx("span", { className: "v-eigen", children: "\u2605 Aus eurer Sammlung" }), _jsx("h3", { className: "vname", children: r.name }), _jsx(SterneAnzeige, { w: wertungVon(wertungen, r.id), groesse: 13, leerText: "" }), _jsxs("p", { className: "v-warum", children: [v.gruende.length ? `Passt: ${v.gruende.join(' · ')}` : e?.cheat_day ? 'Genuss ohne schlechtes Gewissen' : 'Von euch ausgesucht', ` · ${v.zuletzt}`] }), v.hinweise.length > 0 && _jsxs("p", { className: "v-hinweis", children: ["\u26A0\uFE0E ", v.hinweise.join(' · ')] }), _jsxs("div", { className: "v-tags", children: [r.zeit_minuten && _jsx("span", { children: zeitText(r.zeit_minuten) }), _jsx("span", { children: AUFWAND[r.aufwand].text }), _jsx("span", { children: UMFANG[r.umfang] }), r.aufwaermbar && _jsx("span", { children: "\u2668\uFE0E aufw\u00E4rmbar" })] })] })] }, r.id));
                    }), _jsx("button", { type: "button", className: "sammlungknopf", onClick: () => setAuswahl(true), children: "\uD83D\uDCD6 Anderes Gericht aus der Sammlung \u2026" })] })), frage && createPortal(_jsxs("div", { className: "frage card", role: "alertdialog", "aria-label": "R\u00FCckfrage", children: [_jsx("p", { children: frage.text }), _jsxs("div", { className: "row", children: [_jsx("button", { type: "button", className: "btn ghost", style: { flex: 1 }, onClick: () => setFrage(null), children: "Abbrechen" }), _jsx("button", { type: "button", className: "btn", style: { flex: 1 }, onClick: frage.ja, children: "Ersetzen" })] })] }), document.body), auswahl && (_jsx(SammlungAuswahl, { rezepte: rezepte, zuletzt: zuletzt, wertungen: wertungen, datum: datum, gewaehlt: e?.rezept_id ?? null, onWahl: (id) => { setAuswahl(false); if (id !== e?.rezept_id)
                    waehle(id); }, onZu: () => setAuswahl(false) }))] }));
}
function SammlungAuswahl({ rezepte, zuletzt, wertungen, datum, gewaehlt, onWahl, onZu }) {
    const [q, setQ] = useState('');
    const treffer = useMemo(() => {
        const w = normal(q.trim()).split(/\s+/).filter(Boolean);
        return rezepte.filter((r) => r.mahlzeit === 'hauptgericht')
            .filter((r) => { const t = normal([r.name, ...r.schlagworte, ...r.zutaten_namen].join(' ')); return w.every((x) => t.includes(x)); });
    }, [q, rezepte]);
    useEffect(() => {
        const esc = (ev) => { if (ev.key === 'Escape')
            onZu(); };
        window.addEventListener('keydown', esc);
        return () => window.removeEventListener('keydown', esc);
    }, [onZu]);
    return createPortal(_jsxs(_Fragment, { children: [_jsx("div", { className: "scrim", onClick: onZu }), _jsxs("section", { className: "sheet", role: "dialog", "aria-label": "Gericht aus der Sammlung w\u00E4hlen", children: [_jsx("div", { className: "griff" }), _jsxs("div", { className: "kopf", children: [_jsx("h2", { children: "Aus der Sammlung" }), _jsx("button", { type: "button", className: "rundknopf flach", onClick: onZu, "aria-label": "Schlie\u00DFen", children: "\u2715" })] }), _jsxs("div", { className: "suche", children: [_jsx("span", { "aria-hidden": true, children: "\uD83D\uDD0E" }), _jsx("input", { autoFocus: true, type: "search", placeholder: "Gericht oder Zutat \u2026", value: q, onChange: (ev) => setQ(ev.target.value), "aria-label": "Suchen" })] }), _jsxs("ul", { className: "auswahlliste", children: [treffer.map((r) => (_jsx("li", { children: _jsxs("button", { type: "button", className: r.id === gewaehlt ? 'an' : '', onClick: () => onWahl(r.id), children: [_jsx("span", { className: "al-bild", children: _jsx(RezeptBild, { pfad: r.foto_url, name: r.name, emoji: gerichtEmoji(r.name) }) }), _jsxs("span", { className: "al-text", children: [_jsx("b", { children: r.name }), _jsxs("small", { children: [AUFWAND[r.aufwand].text, " \u00B7 ", UMFANG[r.umfang], r.aufwaermbar ? ' · ♨︎' : '', " \u00B7 ", zuletztText(zuletzt.get(r.id), datum)] }), _jsx(SterneAnzeige, { w: wertungVon(wertungen, r.id), groesse: 12, leerText: "" })] }), r.id === gewaehlt && _jsx("span", { className: "al-haken", children: _jsx(Haken, {}) })] }) }, r.id))), treffer.length === 0 && _jsx("li", { className: "muted center", style: { padding: 20 }, children: "Nichts gefunden." })] })] })] }), document.body);
}
