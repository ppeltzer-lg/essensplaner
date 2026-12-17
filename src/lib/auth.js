import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
const Ctx = createContext(null);
export function AuthProvider({ children }) {
    const [session, setSession] = useState(null);
    const [haushalt, setHaushalt] = useState(null);
    const [mitglieder, setMitglieder] = useState([]);
    const [laedt, setLaedt] = useState(true);
    const letzterNutzer = useRef(undefined);
    const ladeHaushalt = useCallback(async (s) => {
        if (!s) {
            setHaushalt(null);
            setMitglieder([]);
            return;
        }
        const merk = `essensplaner-haushalt-${s.user.id}`;
        const { data: h, error } = await supabase.from('haushalte').select('id, name, einladungscode').maybeSingle();
        if (error) {
            // Kein Netz (z. B. im Supermarkt): mit dem zuletzt bekannten Haushalt weiterarbeiten
            try {
                const alt = JSON.parse(localStorage.getItem(merk) ?? 'null');
                if (alt) {
                    setHaushalt(alt.haushalt);
                    setMitglieder(alt.mitglieder);
                    return;
                }
            }
            catch { /* nichts gemerkt */ }
        }
        setHaushalt(h);
        if (h) {
            const { data: m } = await supabase.from('mitglieder').select('user_id, anzeigename').order('beigetreten_am');
            setMitglieder(m ?? []);
            try {
                localStorage.setItem(merk, JSON.stringify({ haushalt: h, mitglieder: m ?? [] }));
            }
            catch { /* egal */ }
        }
        else
            setMitglieder([]);
    }, []);
    useEffect(() => {
        const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
            setSession(s);
            const nutzer = s?.user.id ?? null;
            if (nutzer === letzterNutzer.current)
                return; // nur Token erneuert o. Ä.
            letzterNutzer.current = nutzer;
            setLaedt(true);
            // außerhalb des Callbacks laden (Empfehlung von Supabase)
            setTimeout(() => { ladeHaushalt(s).finally(() => setLaedt(false)); }, 0);
        });
        return () => sub.subscription.unsubscribe();
    }, [ladeHaushalt]);
    const neuLaden = useCallback(() => ladeHaushalt(session), [ladeHaushalt, session]);
    const ich = mitglieder.find((m) => m.user_id === session?.user.id) ?? null;
    return _jsx(Ctx.Provider, { value: { laedt, session, haushalt, mitglieder, ich, neuLaden }, children: children });
}
export function useAuth() {
    const c = useContext(Ctx);
    if (!c)
        throw new Error('useAuth außerhalb von AuthProvider');
    return c;
}
