import { supabase } from './supabase';
// ---------- Feste Listen ----------------------------------------------
export const EINHEITEN = ['g', 'kg', 'ml', 'l', 'Stück', 'EL', 'TL', 'Prise', 'Bund', 'Dose', 'Glas', 'Packung'];
export const MAHLZEITEN = [
    { id: 'hauptgericht', text: 'Hauptgericht', mehrzahl: 'Hauptgerichte', ico: '🍽️' },
    { id: 'fruehstueck', text: 'Frühstück', mehrzahl: 'Frühstück', ico: '🥣' },
    { id: 'snack', text: 'Snack', mehrzahl: 'Snacks', ico: '🍪' },
    { id: 'getraenk', text: 'Getränk', mehrzahl: 'Getränke', ico: '🥤' },
];
export const AUFWAND = {
    simpel: { text: 'Simpel', ico: '🟢' },
    mittel: { text: 'Mittel', ico: '🟡' },
    aufwaendig: { text: 'Aufwändig', ico: '🔴' },
};
export const UMFANG = { leicht: 'Leicht', vollwertig: 'Vollwertig' };
export const GRUPPEN = [
    { id: 'basis', text: 'Basis', ico: '🍚' },
    { id: 'eiweiss', text: 'Eiweißquelle', ico: '🍗' },
    { id: 'zubereitung', text: 'Zubereitung', ico: '🍳' },
    { id: 'gerichtsart', text: 'Gerichtsart', ico: '🍲' },
];
// ---------- Laden ------------------------------------------------------
export async function ladeKategorien() {
    const { data, error } = await supabase.from('kategorien').select('id, gruppe, name, reihenfolge')
        .order('reihenfolge').order('name');
    if (error)
        throw error;
    return data;
}
export async function ladeAbteilungen() {
    const { data, error } = await supabase.from('abteilungen').select('id, name, reihenfolge').order('reihenfolge');
    if (error)
        throw error;
    return data;
}
export async function ladeZutaten() {
    const { data, error } = await supabase.from('zutaten').select('id, name, einheit, abteilung_id, grundvorrat').order('name');
    if (error)
        throw error;
    return data;
}
export async function ladeRezepte() {
    const { data, error } = await supabase.from('rezepte')
        .select('id, name, foto_url, mahlzeit, aufwand, umfang, aufwaermbar, zeit_minuten, schlagworte, rezept_kategorien(kategorie_id), rezept_zutaten(zutaten(name))')
        .order('name');
    if (error)
        throw error;
    return data.map(({ rezept_kategorien, rezept_zutaten, ...r }) => ({
        ...r,
        kategorien: rezept_kategorien.map((k) => k.kategorie_id),
        zutaten_namen: rezept_zutaten.map((z) => z.zutaten?.name ?? '').filter(Boolean),
    }));
}
export async function ladeRezept(id) {
    const { data, error } = await supabase.from('rezepte')
        .select(`id, name, beschreibung, foto_url, mahlzeit, aufwand, umfang, aufwaermbar, zeit_minuten, ruhezeit_minuten,
      grundportionen, schritte, schlagworte, quelle, rezept_kategorien(kategorie_id),
      rezept_zutaten(menge, einheit, notiz, position, zutaten(id, name, grundvorrat))`)
        .eq('id', id).maybeSingle();
    if (error)
        throw error;
    if (!data)
        return null;
    const d = data;
    const { rezept_kategorien, rezept_zutaten, ...rest } = d;
    return {
        ...rest,
        kategorien: rezept_kategorien.map((k) => k.kategorie_id),
        zutaten: [...rezept_zutaten].sort((a, b) => a.position - b.position).map((z) => ({
            zutat_id: z.zutaten.id, name: z.zutaten.name, grundvorrat: z.zutaten.grundvorrat,
            menge: z.menge === null ? null : Number(z.menge), einheit: z.einheit, notiz: z.notiz,
        })),
    };
}
export async function speichereRezept(r) {
    const { data, error } = await supabase.rpc('rezept_speichern', { p: r });
    if (error)
        throw error;
    return data;
}
export async function loescheRezept(id, foto) {
    const { error } = await supabase.from('rezepte').delete().eq('id', id);
    if (error)
        throw error;
    if (foto)
        await supabase.storage.from('rezeptfotos').remove([foto]);
}
// ---------- Fotos ------------------------------------------------------
const urlCache = new Map();
/** Holt (zwischengespeicherte) Anzeige-Adressen für private Fotos */
export async function fotoAdressen(pfade) {
    const jetzt = Date.now();
    const fehlend = [...new Set(pfade)].filter((p) => ((urlCache.get(p)?.bis ?? 0) <= jetzt));
    if (fehlend.length) {
        const { data } = await supabase.storage.from('rezeptfotos').createSignedUrls(fehlend, 60 * 60 * 24);
        for (const d of data ?? []) {
            if (d.signedUrl && d.path)
                urlCache.set(d.path, { url: d.signedUrl, bis: jetzt + 1000 * 60 * 60 * 23 });
        }
    }
    const aus = {};
    for (const p of pfade) {
        const c = urlCache.get(p);
        if (c)
            aus[p] = c.url;
    }
    return aus;
}
/** Verkleinert ein Bild im Browser auf höchstens ~200 KB (JPEG) */
export async function verkleinereFoto(datei, maxKante = 1280, zielBytes = 200_000) {
    const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
    let kante = maxKante;
    for (let versuch = 0; versuch < 6; versuch++) {
        const f = Math.min(1, kante / Math.max(bild.width, bild.height));
        const c = document.createElement('canvas');
        c.width = Math.round(bild.width * f);
        c.height = Math.round(bild.height * f);
        c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
        for (const q of [0.82, 0.72, 0.62]) {
            const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q));
            if (blob && blob.size <= zielBytes)
                return blob;
        }
        kante = Math.round(kante * 0.8);
    }
    throw new Error('Das Foto ließ sich nicht verkleinern.');
}
export async function ladeFotoHoch(haushaltId, blob) {
    const pfad = `${haushaltId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from('rezeptfotos').upload(pfad, blob, { contentType: 'image/jpeg', upsert: false });
    if (error)
        throw error;
    return pfad;
}
export async function loescheFoto(pfad) {
    await supabase.storage.from('rezeptfotos').remove([pfad]);
}
// ---------- Hilfen -----------------------------------------------------
export function zeitText(min) {
    if (!min)
        return '';
    if (min < 60)
        return `${min} Min.`;
    const h = Math.floor(min / 60), m = min % 60;
    return m ? `${h} Std. ${m} Min.` : `${h} Std.`;
}
/** Menge hübsch darstellen: 0.5 → ½, 1.25 → 1¼, 333.33 → 333 */
export function mengeText(m) {
    if (m === null)
        return '';
    const brueche = [[0.25, '¼'], [0.333, '⅓'], [0.5, '½'], [0.667, '⅔'], [0.75, '¾']];
    if (m < 10) {
        const ganz = Math.floor(m), rest = m - ganz;
        if (rest < 0.05)
            return String(ganz);
        for (const [w, z] of brueche)
            if (Math.abs(rest - w) < 0.04)
                return (ganz ? String(ganz) : '') + z;
        return m.toLocaleString('de-DE', { maximumFractionDigits: 1 });
    }
    if (m < 100)
        return String(Math.round(m));
    return String(Math.round(m / 5) * 5);
}
export function normal(s) {
    return s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[̀-ͯ]/g, '');
}
