import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import RezeptBild, { gerichtEmoji } from '../components/RezeptBild';
import { useAuth } from '../lib/auth';
import { holeBild } from '../lib/import';
import { AUFWAND, EINHEITEN, GRUPPEN, MAHLZEITEN, UMFANG, ladeFotoHoch, ladeRezept, loescheFoto, normal, speichereRezept, verkleinereFoto, } from '../lib/rezepte';
import { stammdatenNeuLaden, useStammdaten } from '../lib/stammdaten';
import { supabase, fehlertext } from '../lib/supabase';
const neueZeile = () => ({
    key: crypto.randomUUID(), zutat_id: null, name: '', menge: '', einheit: '', notiz: '', abteilung: '', grundvorrat: false, original: '',
});
function zahl(s) {
    const t = s.trim().replace(',', '.');
    if (!t)
        return null;
    if (/^\d+\/\d+$/.test(t)) {
        const [a, b] = t.split('/').map(Number);
        return b ? a / b : null;
    }
    const n = Number(t);
    return Number.isFinite(n) && n > 0 ? n : null;
}
const mengeEingabe = (m) => m === null ? '' : String(Math.round(m * 100) / 100).replace('.', ',');
function hostname(u) {
    try {
        return new URL(u).hostname.replace(/^www\./, '');
    }
    catch {
        return 'der Webseite';
    }
}
export default function RezeptFormular() {
    const { id } = useParams();
    const nav = useNavigate();
    const { haushalt } = useAuth();
    const { daten } = useStammdaten();
    const ort = useLocation();
    // Entwurf aus dem Import (Link/Foto) – das Formular ist dann die Prüfansicht
    const [entwurf] = useState(() => id ? undefined : ort.state?.entwurf);
    const e0 = entwurf;
    const [laedt, setLaedt] = useState(Boolean(id));
    const [name, setName] = useState(e0?.name ?? '');
    const [beschreibung, setBeschreibung] = useState(e0?.beschreibung ?? '');
    const [mahlzeit, setMahlzeit] = useState(e0?.mahlzeit ?? 'hauptgericht');
    const [aufwand, setAufwand] = useState(e0?.aufwand ?? 'mittel');
    const [umfang, setUmfang] = useState(e0?.umfang ?? 'vollwertig');
    const [aufwaermbar, setAufwaermbar] = useState(e0?.aufwaermbar ?? false);
    const [zeit, setZeit] = useState(e0?.zeit_minuten ? String(e0.zeit_minuten) : '');
    const [ruhe, setRuhe] = useState(e0?.ruhezeit_minuten ? String(e0.ruhezeit_minuten) : '');
    const [portionen, setPortionen] = useState(e0?.grundportionen ?? 2);
    const [quelle, setQuelle] = useState(e0?.quelle ?? '');
    const [zeilen, setZeilen] = useState(() => e0?.zutaten.length ? e0.zutaten.map((z) => ({
        key: crypto.randomUUID(), zutat_id: z.zutat_id, name: z.name, menge: mengeEingabe(z.menge), einheit: z.einheit ?? '',
        notiz: z.notiz, abteilung: z.abteilung, grundvorrat: z.grundvorrat, original: z.original,
    })) : [neueZeile()]);
    const [schritte, setSchritte] = useState(e0?.schritte.length ? e0.schritte : ['']);
    const [kategorien, setKategorien] = useState(e0?.kategorien ?? []);
    const [schlagworte, setSchlagworte] = useState(e0?.schlagworte ?? []);
    const [neuesWort, setNeuesWort] = useState('');
    const [alleWorte, setAlleWorte] = useState([]);
    const [fotoPfad, setFotoPfad] = useState(null); // gespeichertes Foto
    const [neuesFoto, setNeuesFoto] = useState(null);
    const [vorschau, setVorschau] = useState(null);
    const [fotoWeg, setFotoWeg] = useState(false);
    const [fotoArbeit, setFotoArbeit] = useState(false);
    const kamera = useRef(null);
    const galerie = useRef(null);
    const [speichert, setSpeichert] = useState(false);
    const [fehler, setFehler] = useState('');
    // Vorhandenes Rezept laden
    useEffect(() => {
        if (!id)
            return;
        ladeRezept(id).then((r) => {
            if (!r) {
                setFehler('Rezept nicht gefunden.');
                return;
            }
            setName(r.name);
            setBeschreibung(r.beschreibung ?? '');
            setMahlzeit(r.mahlzeit);
            setAufwand(r.aufwand);
            setUmfang(r.umfang);
            setAufwaermbar(r.aufwaermbar);
            setZeit(r.zeit_minuten ? String(r.zeit_minuten) : '');
            setRuhe(r.ruhezeit_minuten ? String(r.ruhezeit_minuten) : '');
            setPortionen(r.grundportionen);
            setQuelle(r.quelle ?? '');
            setKategorien(r.kategorien);
            setSchlagworte(r.schlagworte);
            setFotoPfad(r.foto_url);
            setSchritte(r.schritte.length ? r.schritte : ['']);
            setZeilen(r.zutaten.length ? r.zutaten.map((z) => ({
                key: crypto.randomUUID(), zutat_id: z.zutat_id, name: z.name, menge: mengeEingabe(z.menge),
                einheit: z.einheit ?? '', notiz: z.notiz ?? '', abteilung: '', grundvorrat: z.grundvorrat, original: '',
            })) : [neueZeile()]);
        }).catch((e) => setFehler(fehlertext(e))).finally(() => setLaedt(false));
    }, [id]);
    // Bisher benutzte Schlagworte als Vorschläge
    useEffect(() => {
        supabase.from('rezepte').select('schlagworte').then(({ data }) => {
            const s = new Set();
            data?.forEach((r) => r.schlagworte.forEach((w) => s.add(w)));
            setAlleWorte([...s].sort((a, b) => a.localeCompare(b, 'de')));
        });
    }, []);
    useEffect(() => () => { if (vorschau)
        URL.revokeObjectURL(vorschau); }, [vorschau]);
    // Beim Import: Bild der Rezeptseite als Foto übernehmen
    useEffect(() => {
        if (!entwurf?.bild_url)
            return;
        let aktiv = true;
        holeBild(entwurf.bild_url).then((datei) => { if (aktiv && datei)
            fotoGewaehlt(datei); });
        return () => { aktiv = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [entwurf]);
    const katalog = useMemo(() => new Map(daten?.zutaten.map((z) => [normal(z.name), z]) ?? []), [daten]);
    const standardAbteilung = daten?.abteilungen[0]?.name ?? '';
    function zeileAendern(key, teil) {
        setZeilen((zs) => zs.map((z) => {
            if (z.key !== key)
                return z;
            const n = { ...z, ...teil };
            if ('name' in teil) {
                const treffer = katalog.get(normal(n.name.trim()));
                n.zutat_id = treffer?.id ?? null;
                if (treffer) {
                    n.grundvorrat = treffer.grundvorrat;
                    if (!n.einheit && !treffer.grundvorrat)
                        n.einheit = treffer.einheit;
                }
            }
            return n;
        }));
    }
    async function fotoGewaehlt(datei) {
        if (!datei)
            return;
        setFotoArbeit(true);
        setFehler('');
        try {
            const blob = await verkleinereFoto(datei);
            setNeuesFoto(blob);
            setFotoWeg(false);
            setVorschau(URL.createObjectURL(blob));
        }
        catch (e) {
            setFehler(fehlertext(e));
        }
        finally {
            setFotoArbeit(false);
        }
    }
    function fotoEntfernen() {
        setNeuesFoto(null);
        setVorschau(null);
        setFotoWeg(true);
    }
    function wortHinzu(w) {
        const t = w.trim().replace(/^#/, '');
        if (t && !schlagworte.some((s) => normal(s) === normal(t)))
            setSchlagworte([...schlagworte, t]);
        setNeuesWort('');
    }
    async function speichern(e) {
        e.preventDefault();
        if (!haushalt)
            return;
        if (!name.trim()) {
            setFehler('Bitte gib dem Rezept einen Namen.');
            return;
        }
        setSpeichert(true);
        setFehler('');
        let hochgeladen = null;
        try {
            if (neuesFoto)
                hochgeladen = await ladeFotoHoch(haushalt.id, neuesFoto);
            const foto = hochgeladen ?? (fotoWeg ? null : fotoPfad);
            const eingabe = {
                id: id ?? null, name: name.trim(), beschreibung, foto_url: foto, mahlzeit, aufwand, umfang, aufwaermbar,
                zeit_minuten: zahl(zeit) ? Math.round(zahl(zeit)) : null,
                ruhezeit_minuten: zahl(ruhe) ? Math.round(zahl(ruhe)) : null,
                grundportionen: portionen, quelle, kategorien,
                schritte: schritte.map((s) => s.trim()).filter(Boolean),
                schlagworte: neuesWort.trim() ? [...schlagworte, neuesWort.trim()] : schlagworte,
                zutaten: zeilen.filter((z) => z.name.trim()).map((z) => ({
                    zutat_id: z.zutat_id, name: z.name.trim(), menge: zahl(z.menge), einheit: z.einheit || null, notiz: z.notiz,
                    abteilung: z.abteilung || standardAbteilung, grundvorrat: z.grundvorrat,
                })),
            };
            const neueId = await speichereRezept(eingabe);
            if (fotoPfad && fotoPfad !== foto)
                await loescheFoto(fotoPfad);
            stammdatenNeuLaden().catch(() => { });
            nav(`/rezepte/${neueId}`, { replace: true });
        }
        catch (err) {
            if (hochgeladen)
                loescheFoto(hochgeladen);
            setFehler(fehlertext(err));
            setSpeichert(false);
        }
    }
    if (laedt || !daten)
        return _jsx("div", { className: "spinner", "aria-label": "L\u00E4dt" });
    const neuAnzahl = zeilen.filter((z) => z.name.trim() && !z.zutat_id).length;
    const kategorieNamen = daten.kategorien.filter((k) => kategorien.includes(k.id)).map((k) => k.name);
    const zeigeFoto = vorschau || (fotoPfad && !fotoWeg);
    const wortVorschlaege = alleWorte.filter((w) => !schlagworte.includes(w) &&
        (!neuesWort || normal(w).includes(normal(neuesWort)))).slice(0, 8);
    return (_jsxs("main", { className: "page", children: [_jsxs("div", { className: "kopf", children: [_jsxs("div", { children: [_jsx("p", { className: "kicker", children: id ? 'Bearbeiten' : entwurf ? 'Importiert – bitte prüfen' : 'Neues Rezept' }), _jsx("h1", { children: name.trim() || (id ? 'Rezept' : 'Was kochen wir?') })] }), _jsx(Link, { to: id ? `/rezepte/${id}` : '/rezepte', className: "rundknopf flach", "aria-label": "Abbrechen", children: "\u2715" })] }), entwurf && (_jsxs("section", { className: "card stack-s importband", children: [_jsxs("b", { children: ["\uD83D\uDCE5 ", entwurf.herkunft === 'foto' ? 'Von Claude vom Foto gelesen' : `Übernommen von ${hostname(entwurf.quelle)}`, entwurf.herkunft === 'link-ki' ? ' (mit Claude)' : ''] }), _jsxs("p", { className: "klein", children: ["Bitte kurz durchsehen und korrigieren \u2013 gespeichert wird erst unten mit \u201ERezept speichern\u201C.", neuAnzahl > 0 && _jsxs(_Fragment, { children: [" ", neuAnzahl === 1 ? '1 Zutat ist' : `${neuAnzahl} Zutaten sind`, " ", _jsx("span", { className: "badge neu", children: "neu" }), " und ", neuAnzahl === 1 ? 'kommt' : 'kommen', " in euren Katalog."] })] }), entwurf.hinweis && _jsxs("p", { className: "klein importhinweis", children: ["\u26A0\uFE0F ", entwurf.hinweis] })] })), _jsxs("form", { className: "stack", onSubmit: speichern, noValidate: true, children: [_jsxs("section", { className: "card stack fotokarte", children: [_jsxs("div", { className: "fotobuehne", children: [_jsx(RezeptBild, { pfad: fotoWeg ? null : fotoPfad, vorschau: vorschau, name: name || 'Rezept', emoji: gerichtEmoji(name, kategorieNamen, mahlzeit), gross: true }), fotoArbeit && _jsx("div", { className: "fotolaedt", children: _jsx("div", { className: "spinner klein" }) })] }), _jsxs("div", { className: "row", children: [_jsx("button", { type: "button", className: "btn ghost", style: { flex: 1 }, onClick: () => kamera.current?.click(), children: "\uD83D\uDCF7 Kamera" }), _jsx("button", { type: "button", className: "btn ghost", style: { flex: 1 }, onClick: () => galerie.current?.click(), children: "\uD83D\uDDBC\uFE0F Galerie" }), zeigeFoto && _jsx("button", { type: "button", className: "btn ghost", onClick: fotoEntfernen, "aria-label": "Foto entfernen", children: "\uD83D\uDDD1\uFE0F" })] }), _jsx("input", { ref: kamera, type: "file", accept: "image/*", capture: "environment", hidden: true, onChange: (e) => { fotoGewaehlt(e.target.files?.[0]); e.target.value = ''; } }), _jsx("input", { ref: galerie, type: "file", accept: "image/*", hidden: true, onChange: (e) => { fotoGewaehlt(e.target.files?.[0]); e.target.value = ''; } }), _jsx("p", { className: "muted klein center", children: "Foto ist freiwillig \u2013 ohne Foto zeigen wir einen gezeichneten Teller." })] }), _jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "name", children: "Name des Gerichts" }), _jsx("input", { id: "name", className: "input", maxLength: 120, value: name, onChange: (e) => setName(e.target.value), placeholder: "z. B. H\u00E4hnchen-Ananas-Curry", required: true })] }), _jsxs("div", { className: "field", children: [_jsxs("label", { htmlFor: "beschr", children: ["Kurzbeschreibung ", _jsx("span", { className: "muted", children: "(optional)" })] }), _jsx("input", { id: "beschr", className: "input", value: beschreibung, onChange: (e) => setBeschreibung(e.target.value), placeholder: "z. B. fruchtig, mild, Kinder lieben es" })] }), _jsxs("div", { className: "field", children: [_jsx("label", { children: "Mahlzeit" }), _jsx("div", { className: "segmented vier", role: "group", "aria-label": "Mahlzeit", children: MAHLZEITEN.map((m) => (_jsxs("button", { type: "button", "aria-pressed": mahlzeit === m.id, onClick: () => setMahlzeit(m.id), children: [_jsx("span", { "aria-hidden": true, children: m.ico }), " ", m.text] }, m.id))) })] }), _jsxs("div", { className: "field", children: [_jsx("label", { children: "Aufwand" }), _jsx("div", { className: "segmented", role: "group", "aria-label": "Aufwand", children: Object.keys(AUFWAND).map((a) => (_jsxs("button", { type: "button", "aria-pressed": aufwand === a, onClick: () => setAufwand(a), children: [AUFWAND[a].ico, " ", AUFWAND[a].text] }, a))) })] }), _jsxs("div", { className: "field", children: [_jsx("label", { children: "Umfang" }), _jsx("div", { className: "segmented", role: "group", "aria-label": "Umfang", children: Object.keys(UMFANG).map((u) => (_jsxs("button", { type: "button", "aria-pressed": umfang === u, onClick: () => setUmfang(u), children: [u === 'leicht' ? '🥗' : '🍛', " ", UMFANG[u]] }, u))) })] }), _jsxs("label", { className: "schalter", children: [_jsx("input", { type: "checkbox", checked: aufwaermbar, onChange: (e) => setAufwaermbar(e.target.checked) }), _jsx("span", { className: "spur", "aria-hidden": true }), _jsxs("span", { children: [_jsx("b", { children: "Gut aufw\u00E4rmbar" }), _jsx("small", { className: "muted", children: "Schmeckt auch am n\u00E4chsten Tag (Schichtdienst!)" })] })] }), _jsxs("div", { className: "zweispaltig", children: [_jsxs("div", { className: "field", children: [_jsx("label", { htmlFor: "zeit", children: "Zeit gesamt" }), _jsxs("div", { className: "einheitfeld", children: [_jsx("input", { id: "zeit", className: "input", inputMode: "numeric", value: zeit, onChange: (e) => setZeit(e.target.value.replace(/\D/g, '')), placeholder: "30" }), _jsx("span", { children: "Min." })] })] }), _jsxs("div", { className: "field", children: [_jsxs("label", { htmlFor: "ruhe", children: ["Ruhezeit ", _jsx("span", { className: "muted", children: "(opt.)" })] }), _jsxs("div", { className: "einheitfeld", children: [_jsx("input", { id: "ruhe", className: "input", inputMode: "numeric", value: ruhe, onChange: (e) => setRuhe(e.target.value.replace(/\D/g, '')), placeholder: "\u2013" }), _jsx("span", { children: "Min." })] })] })] })] }), _jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "kopf", children: [_jsx("h2", { children: "Zutaten" }), _jsxs("div", { className: "stepper", role: "group", "aria-label": "Grundportionen", children: [_jsx("button", { type: "button", onClick: () => setPortionen(Math.max(1, portionen - 1)), "aria-label": "Weniger", children: "\u2212" }), _jsxs("span", { children: ["f\u00FCr ", _jsx("b", { children: portionen })] }), _jsx("button", { type: "button", onClick: () => setPortionen(Math.min(20, portionen + 1)), "aria-label": "Mehr", children: "\uFF0B" })] })] }), _jsx("datalist", { id: "zutatenkatalog", children: daten.zutaten.map((z) => _jsx("option", { value: z.name }, z.id)) }), _jsx("div", { className: "zutateneingabe", children: zeilen.map((z) => {
                                    const neu = z.name.trim() !== '' && !z.zutat_id;
                                    return (_jsxs("div", { className: "zutatzeile", children: [_jsxs("div", { className: "zz-oben", children: [_jsx("input", { className: "input menge", inputMode: "decimal", placeholder: "Menge", value: z.menge, onChange: (e) => zeileAendern(z.key, { menge: e.target.value }), "aria-label": "Menge" }), _jsxs("select", { className: "input einheit", value: z.einheit, onChange: (e) => zeileAendern(z.key, { einheit: e.target.value }), "aria-label": "Einheit", children: [_jsx("option", { value: "", children: "\u2013" }), EINHEITEN.map((e) => _jsx("option", { children: e }, e))] }), _jsx("input", { className: "input", list: "zutatenkatalog", placeholder: "Zutat", value: z.name, onChange: (e) => zeileAendern(z.key, { name: e.target.value }), "aria-label": "Zutat" }), _jsx("button", { type: "button", className: "mini", "aria-label": "Zutat entfernen", onClick: () => setZeilen(zeilen.length > 1 ? zeilen.filter((x) => x.key !== z.key) : [neueZeile()]), children: "\u2715" })] }), _jsx("input", { className: "input notiz", placeholder: "Notiz, z. B. gew\u00FCrfelt (optional)", value: z.notiz, onChange: (e) => zeileAendern(z.key, { notiz: e.target.value }), "aria-label": "Notiz" }), z.original && _jsxs("small", { className: "original", title: "So stand es in der Vorlage", children: ["\u201E", z.original, "\u201C"] }), neu && (_jsxs("div", { className: "neuezutat", children: [_jsx("span", { className: "badge neu", children: "neu" }), _jsx("select", { className: "input", value: z.abteilung || standardAbteilung, "aria-label": "Abteilung im Supermarkt", onChange: (e) => zeileAendern(z.key, { abteilung: e.target.value }), children: daten.abteilungen.map((a) => _jsx("option", { children: a.name }, a.id)) }), _jsxs("label", { className: "haken", children: [_jsx("input", { type: "checkbox", checked: z.grundvorrat, onChange: (e) => zeileAendern(z.key, { grundvorrat: e.target.checked }) }), "Vorrat"] })] }))] }, z.key));
                                }) }), _jsx("button", { type: "button", className: "btn ghost", onClick: () => setZeilen([...zeilen, neueZeile()]), children: "\uFF0B Zutat" }), _jsx("p", { className: "muted klein", children: "\u201EVorrat\u201C = haben wir immer da (Salz, \u00D6l \u2026), kommt nicht auf die Einkaufsliste." })] }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Zubereitung" }), _jsx("ol", { className: "schritteingabe", children: schritte.map((s, i) => (_jsxs("li", { children: [_jsx("span", { className: "nr", children: i + 1 }), _jsx("textarea", { className: "input", rows: 3, value: s, placeholder: i === 0 ? 'Erster Schritt …' : 'Nächster Schritt …', onChange: (e) => setSchritte(schritte.map((x, j) => j === i ? e.target.value : x)), onPaste: (e) => {
                                                const t = e.clipboardData.getData('text');
                                                const teile = t.split(/\n\s*\n|\n(?=\s*\d+[.)]\s)/).map((x) => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
                                                if (teile.length > 1 && !s.trim()) {
                                                    e.preventDefault();
                                                    setSchritte([...schritte.slice(0, i), ...teile, ...schritte.slice(i + 1)]);
                                                }
                                            }, "aria-label": `Schritt ${i + 1}` }), _jsx("button", { type: "button", className: "mini", "aria-label": "Schritt entfernen", onClick: () => setSchritte(schritte.length > 1 ? schritte.filter((_, j) => j !== i) : ['']), children: "\u2715" })] }, i))) }), _jsx("button", { type: "button", className: "btn ghost", onClick: () => setSchritte([...schritte, '']), children: "\uFF0B Schritt" }), _jsx("p", { className: "muted klein", children: "Tipp: L\u00E4ngeren Text mit Leerzeilen einf\u00FCgen \u2013 wird automatisch in Schritte aufgeteilt." })] }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Kategorien" }), GRUPPEN.map((g) => (_jsxs("div", { className: "stack-s", children: [_jsxs("h3", { children: [g.ico, " ", g.text] }), _jsx("div", { className: "chips", children: daten.kategorien.filter((k) => k.gruppe === g.id).map((k) => (_jsx("button", { type: "button", className: "chip", "aria-pressed": kategorien.includes(k.id), onClick: () => setKategorien(kategorien.includes(k.id) ? kategorien.filter((x) => x !== k.id) : [...kategorien, k.id]), children: k.name }, k.id))) })] }, g.id)))] }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Schlagworte" }), _jsx("p", { className: "muted klein", children: "Frei w\u00E4hlbar: K\u00FCche, Anlass, Saison, Pers\u00F6nliches, Gesundheit \u2026" }), schlagworte.length > 0 && (_jsx("div", { className: "chips", children: schlagworte.map((w) => (_jsxs("button", { type: "button", className: "chip frei", "aria-pressed": true, onClick: () => setSchlagworte(schlagworte.filter((x) => x !== w)), children: ["#", w, " \u2715"] }, w))) })), _jsxs("div", { className: "row", children: [_jsx("input", { className: "input", value: neuesWort, placeholder: "z. B. italienisch, Sommer, Lieblingsessen", onChange: (e) => setNeuesWort(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ',') {
                                            e.preventDefault();
                                            wortHinzu(neuesWort);
                                        } }, "aria-label": "Neues Schlagwort" }), _jsx("button", { type: "button", className: "btn ghost", onClick: () => wortHinzu(neuesWort), disabled: !neuesWort.trim(), children: "\uFF0B" })] }), wortVorschlaege.length > 0 && (_jsx("div", { className: "chips", children: wortVorschlaege.map((w) => _jsxs("button", { type: "button", className: "chip leise", onClick: () => wortHinzu(w), children: ["\uFF0B ", w] }, w)) }))] }), _jsx("section", { className: "card stack", children: _jsxs("div", { className: "field", children: [_jsxs("label", { htmlFor: "quelle", children: ["Quelle ", _jsx("span", { className: "muted", children: "(optional)" })] }), _jsx("input", { id: "quelle", className: "input", value: quelle, onChange: (e) => setQuelle(e.target.value), placeholder: "Link oder z. B. \u201EOmas Kochbuch, S. 42\u201C" })] }) }), fehler && _jsx("div", { className: "error", children: fehler }), _jsx("div", { className: "speicherleiste", children: _jsx("button", { className: "btn block", disabled: speichert || fotoArbeit, children: speichert ? 'Speichert …' : id ? '✓ Änderungen speichern' : '✓ Rezept speichern' }) })] })] }));
}
