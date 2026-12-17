import { supabase } from './supabase';
import { heuteIso, plusTage, tageZwischen } from './plan';
// ---------- Gewichtung -------------------------------------------------
/** Jedes Rezept startet bei 3,5 Sternen – als hätte es schon 3 solche Wertungen */
export const START_WERT = 3.5;
export const START_GEWICHT = 3;
/** Nach einem halben Jahr zählt eine Wertung nur noch halb */
export const HALBWERTSZEIT_TAGE = 182;
/** Unter 3 Wertungen gilt ein Rezept als Neuling */
export const NEULING_BIS = 3;
export const OHNE_WERTUNG = { anzahl: 0, sterne: 0, rang: START_WERT };
export function berechneWertungen(liste, heute = heuteIso()) {
    const summen = new Map();
    for (const b of liste) {
        if (b.sterne === null)
            continue;
        const alter = Math.max(0, tageZwischen(b.datum, heute));
        const g = Math.pow(0.5, alter / HALBWERTSZEIT_TAGE);
        const s = summen.get(b.rezept_id) ?? { n: 0, g: 0, gs: 0 };
        s.n += 1;
        s.g += g;
        s.gs += g * b.sterne;
        summen.set(b.rezept_id, s);
    }
    const m = new Map();
    for (const [id, s] of summen) {
        m.set(id, {
            anzahl: s.n,
            sterne: s.gs / s.g,
            rang: (START_WERT * START_GEWICHT + s.gs) / (START_GEWICHT + s.g),
        });
    }
    return m;
}
export const wertungVon = (m, id) => m.get(id) ?? OHNE_WERTUNG;
// ---------- Laden & Speichern ------------------------------------------
export async function ladeBewertungen(rezeptId) {
    let q = supabase.from('bewertungen').select('id, rezept_id, plan_eintrag_id, sterne, datum');
    if (rezeptId)
        q = q.eq('rezept_id', rezeptId);
    const { data, error } = await q.order('datum', { ascending: false }).order('erstellt_am', { ascending: false }).limit(5000);
    if (error)
        throw error;
    return data;
}
export async function ladeWertungen() {
    return berechneWertungen(await ladeBewertungen());
}
/** Bewertet einen gekochten Tag (oder markiert ihn mit sterne = null als „nicht gekocht“) */
export async function bewerteTag(haushaltId, e, sterne) {
    const { data, error } = await supabase.from('bewertungen')
        .upsert({ haushalt_id: haushaltId, rezept_id: e.rezept_id, plan_eintrag_id: e.id, sterne, datum: e.datum }, { onConflict: 'plan_eintrag_id' })
        .select('id, rezept_id, plan_eintrag_id, sterne, datum').single();
    if (error)
        throw error;
    return data;
}
/** Bewertung direkt im Rezept, ohne Plan-Tag */
export async function bewerteRezept(haushaltId, rezeptId, sterne) {
    const { data, error } = await supabase.from('bewertungen')
        .insert({ haushalt_id: haushaltId, rezept_id: rezeptId, sterne, datum: heuteIso() })
        .select('id, rezept_id, plan_eintrag_id, sterne, datum').single();
    if (error)
        throw error;
    return data;
}
export async function loescheBewertung(id) {
    const { error } = await supabase.from('bewertungen').delete().eq('id', id);
    if (error)
        throw error;
}
// ---------- Offene Bewertungen -----------------------------------------
/** Wie weit zurück die App nachfragt */
export const NACHFRAGEN_TAGE = 7;
/** Ab dieser Uhrzeit wird auch das heutige Essen abgefragt */
export const HEUTE_AB_UHR = 18;
/**
 * Gekochte Tage der letzten 7 Tage ohne Bewertung – Reste-Tage zählen nicht,
 * die gehören zum Kochtag. Heute erst ab dem Abend. Neueste zuerst.
 */
export async function ladeOffene(jetzt = new Date()) {
    const heute = heuteIso();
    const bis = jetzt.getHours() >= HEUTE_AB_UHR ? heute : plusTage(heute, -1);
    const { data, error } = await supabase.from('plan_eintraege')
        .select('*, rezepte(id, name, foto_url), bewertungen(id)')
        .not('rezept_id', 'is', null).is('reste_von', null)
        .gte('datum', plusTage(heute, -NACHFRAGEN_TAGE)).lte('datum', bis)
        .order('datum', { ascending: false });
    if (error)
        throw error;
    // plan_eintrag_id ist eindeutig, deshalb liefert die Datenbank ein Objekt (oder null) statt einer Liste
    const hatWertung = (b) => Array.isArray(b) ? b.length > 0 : !!b;
    return data
        .filter((x) => x.rezepte && !hatWertung(x.bewertungen))
        .map(({ rezepte, bewertungen: _, ...eintrag }) => ({ eintrag, rezept: rezepte }));
}
// ---------- Anzeige ----------------------------------------------------
/** Auf halbe Sterne gerundet, z. B. 4,5 */
export const halbeSterne = (s) => Math.round(s * 2) / 2;
export const sterneText = (s) => halbeSterne(s).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
