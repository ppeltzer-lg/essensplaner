import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
/** false, solange die Zugangsdaten zu Supabase noch nicht hinterlegt sind */
export const istEingerichtet = Boolean(url && key);
export const supabase = createClient(url ?? 'http://localhost', key ?? 'fehlt', {
    auth: {
        persistSession: true, // dauerhaft angemeldet bleiben
        autoRefreshToken: true,
        storageKey: 'essensplaner-anmeldung',
    },
});
/** Macht Fehlermeldungen von Supabase für Menschen lesbar */
export function fehlertext(e) {
    const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : String(e);
    if (/invalid login credentials/i.test(msg))
        return 'E-Mail oder Passwort stimmt nicht.';
    if (/email not confirmed/i.test(msg))
        return 'Diese E-Mail-Adresse ist noch nicht bestätigt.';
    if (/password should be at least/i.test(msg))
        return 'Das Passwort muss mindestens 8 Zeichen haben.';
    if (/same_password|should be different/i.test(msg))
        return 'Das neue Passwort muss sich vom alten unterscheiden.';
    if (/failed to fetch|network/i.test(msg))
        return 'Keine Verbindung. Bist du online?';
    return msg;
}
