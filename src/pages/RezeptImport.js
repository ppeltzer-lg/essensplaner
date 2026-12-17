import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { findeLink, importiereFotos, importiereLink, schonVorhanden } from '../lib/import';
import { useStammdaten } from '../lib/stammdaten';
import { fehlertext } from '../lib/supabase';
export default function RezeptImport() {
    const nav = useNavigate();
    const [params, setParams] = useSearchParams();
    const { daten } = useStammdaten();
    const [url, setUrl] = useState('');
    const [fotos, setFotos] = useState([]);
    const [arbeit, setArbeit] = useState(null);
    const [fehler, setFehler] = useState('');
    const [doppelt, setDoppelt] = useState(null);
    const kamera = useRef(null);
    const galerie = useRef(null);
    const geteilt = useRef(false);
    useEffect(() => () => fotos.forEach((f) => URL.revokeObjectURL(f.vorschau)), [fotos]);
    function weiter(entwurf) {
        nav('/rezepte/neu', { state: { entwurf } });
    }
    async function linkHolen(adresse = url) {
        const link = findeLink(adresse) ?? (adresse.trim() && !/\s/.test(adresse.trim()) ? `https://${adresse.trim()}` : null);
        if (!link || !daten) {
            setFehler('Bitte einen Link zu einer Rezeptseite einfügen.');
            return;
        }
        setUrl(link);
        setArbeit('link');
        setFehler('');
        setDoppelt(null);
        try {
            const entwurf = await importiereLink(link, daten);
            const da = await schonVorhanden(entwurf.quelle).catch(() => null);
            if (da) {
                setDoppelt({ ...da, entwurf });
                return;
            }
            weiter(entwurf);
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
        finally {
            setArbeit(null);
        }
    }
    // Über „Teilen“ auf dem Handy geöffnet: /rezepte/import?url=…&text=…
    useEffect(() => {
        if (!daten || geteilt.current)
            return;
        const link = findeLink(params.get('url'), params.get('text'), params.get('titel'));
        if (!params.has('url') && !params.has('text'))
            return;
        geteilt.current = true;
        setParams({}, { replace: true });
        if (link)
            linkHolen(link);
        else
            setFehler('In dem geteilten Inhalt war kein Link. Teile die Rezeptseite selbst oder füge den Link ein.');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [daten, params]);
    async function einfuegen() {
        try {
            const t = await navigator.clipboard.readText();
            const link = findeLink(t);
            if (link) {
                setUrl(link);
                linkHolen(link);
            }
            else
                setFehler('In der Zwischenablage ist kein Link.');
        }
        catch {
            setFehler('Einfügen ging nicht automatisch – bitte lange ins Feld tippen und „Einfügen“ wählen.');
        }
    }
    function fotosGewaehlt(liste) {
        if (!liste?.length)
            return;
        const neu = [...liste].filter((f) => f.type.startsWith('image/')).map((datei) => ({ datei, vorschau: URL.createObjectURL(datei) }));
        setFotos((alt) => [...alt, ...neu].slice(0, 4));
        setFehler('');
    }
    async function fotosAuslesen() {
        if (!fotos.length || !daten)
            return;
        setArbeit('foto');
        setFehler('');
        try {
            weiter(await importiereFotos(fotos.map((f) => f.datei), daten));
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
        finally {
            setArbeit(null);
        }
    }
    if (!daten)
        return _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" });
    if (arbeit) {
        return (_jsx("main", { className: "page", children: _jsxs("div", { className: "card center stack importlaedt", children: [_jsx("span", { className: "import-ico", "aria-hidden": true, children: arbeit === 'foto' ? '📸' : '🔗' }), _jsx("h2", { children: arbeit === 'foto' ? 'Claude liest das Rezept …' : 'Rezept wird geholt …' }), _jsx("p", { className: "muted", children: arbeit === 'foto'
                            ? 'Das dauert meist 20 bis 60 Sekunden. Gleich kannst du alles prüfen.'
                            : 'Einen Moment. Danach kannst du alles prüfen, bevor es gespeichert wird.' }), _jsx("div", { className: "spinner klein" })] }) }));
    }
    return (_jsxs("main", { className: "page", children: [_jsxs("div", { className: "kopf", children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: "Rezept holen" }), _jsx("h1", { children: "Woher kommt's?" })] }), _jsx(Link, { to: "/rezepte", className: "rundknopf flach", "aria-label": "Abbrechen", children: "\u2715" })] }), fehler && _jsx("div", { className: "error", children: fehler }), doppelt && (_jsxs("div", { className: "card stack warnung", children: [_jsxs("p", { children: [_jsx("b", { children: "Das habt ihr schon:" }), " \u201E", doppelt.name, "\u201C ist bereits in der Sammlung."] }), _jsxs("div", { className: "row", children: [_jsx(Link, { to: `/rezepte/${doppelt.id}`, className: "btn ghost", style: { flex: 1 }, children: "Ansehen" }), _jsx("button", { type: "button", className: "btn", style: { flex: 1 }, onClick: () => weiter(doppelt.entwurf), children: "Trotzdem neu" })] })] })), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "\uD83D\uDD17 Link einer Rezeptseite" }), _jsx("p", { className: "muted klein", children: "Chefkoch und die meisten Rezeptseiten klappen ohne KI." }), _jsxs("form", { className: "row", onSubmit: (e) => { e.preventDefault(); linkHolen(); }, children: [_jsx("input", { className: "input", type: "url", inputMode: "url", placeholder: "https://www.chefkoch.de/rezepte/\u2026", value: url, onChange: (e) => setUrl(e.target.value), "aria-label": "Link zum Rezept", style: { flex: 1, minWidth: 0 } }), _jsx("button", { className: "btn", disabled: !url.trim(), children: "Holen" })] }), 'clipboard' in navigator && 'readText' in navigator.clipboard && (_jsx("button", { type: "button", className: "btn ghost", onClick: einfuegen, children: "\uD83D\uDCCB Link aus Zwischenablage holen" }))] }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "\uD83D\uDCF7 Foto vom Kochbuch oder Zettel" }), _jsx("p", { className: "muted klein", children: "Claude liest Zutaten und Schritte aus \u2013 auch Handschrift. Bei zwei Seiten einfach zwei Fotos." }), fotos.length > 0 && (_jsx("div", { className: "importfotos", children: fotos.map((f, i) => (_jsxs("div", { className: "importfoto", children: [_jsx("img", { src: f.vorschau, alt: `Foto ${i + 1}` }), _jsx("button", { type: "button", className: "mini", "aria-label": "Foto entfernen", onClick: () => setFotos(fotos.filter((x) => x !== f)), children: "\u2715" })] }, f.vorschau))) })), fotos.length < 4 && (_jsxs("div", { className: "row", children: [_jsx("button", { type: "button", className: "btn ghost", style: { flex: 1 }, onClick: () => kamera.current?.click(), children: "\uD83D\uDCF7 Kamera" }), _jsx("button", { type: "button", className: "btn ghost", style: { flex: 1 }, onClick: () => galerie.current?.click(), children: "\uD83D\uDDBC\uFE0F Galerie" })] })), _jsx("input", { ref: kamera, type: "file", accept: "image/*", capture: "environment", hidden: true, onChange: (e) => { fotosGewaehlt(e.target.files); e.target.value = ''; } }), _jsx("input", { ref: galerie, type: "file", accept: "image/*", multiple: true, hidden: true, onChange: (e) => { fotosGewaehlt(e.target.files); e.target.value = ''; } }), fotos.length > 0 && (_jsxs("button", { type: "button", className: "btn block", onClick: fotosAuslesen, children: ["\u2728 ", fotos.length > 1 ? `${fotos.length} Fotos` : 'Foto', " auslesen"] }))] }), _jsxs("section", { className: "card stack-s tippkarte", children: [_jsx("b", { children: "\uD83D\uDCF2 Noch schneller vom Handy" }), _jsxs("p", { className: "muted klein", children: ["In der Chefkoch-App oder im Browser auf ", _jsx("b", { children: "Teilen" }), " tippen und den Essensplaner w\u00E4hlen. Das klappt, wenn die App auf dem Startbildschirm installiert ist."] })] })] }));
}
