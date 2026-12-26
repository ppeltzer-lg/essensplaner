import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useFrisch } from './frisch'
import { supabase } from './supabase'

export type Haushalt = { id: string; name: string; einladungscode: string }
export type Mitglied = { user_id: string; anzeigename: string }

type AuthState = {
  laedt: boolean
  session: Session | null
  haushalt: Haushalt | null
  mitglieder: Mitglied[]
  ich: Mitglied | null
  neuLaden: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [haushalt, setHaushalt] = useState<Haushalt | null>(null)
  const [mitglieder, setMitglieder] = useState<Mitglied[]>([])
  const [laedt, setLaedt] = useState(true)
  const letzterNutzer = useRef<string | null | undefined>(undefined)

  const ladeHaushalt = useCallback(async (s: Session | null) => {
    if (!s) { setHaushalt(null); setMitglieder([]); return }
    const merk = `essensplaner-haushalt-${s.user.id}`
    const { data: h, error } = await supabase.from('haushalte').select('id, name, einladungscode').maybeSingle()
    if (error) {
      // Kein Netz (z. B. im Supermarkt): mit dem zuletzt bekannten Haushalt weiterarbeiten
      try {
        const alt = JSON.parse(localStorage.getItem(merk) ?? 'null') as { haushalt: Haushalt; mitglieder: Mitglied[] } | null
        if (alt) { setHaushalt(alt.haushalt); setMitglieder(alt.mitglieder); return }
      } catch { /* nichts gemerkt */ }
    }
    setHaushalt(h)
    if (h) {
      const { data: m } = await supabase.from('mitglieder').select('user_id, anzeigename').order('beigetreten_am')
      setMitglieder(m ?? [])
      try { localStorage.setItem(merk, JSON.stringify({ haushalt: h, mitglieder: m ?? [] })) } catch { /* egal */ }
    } else setMitglieder([])
  }, [])

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      const nutzer = s?.user.id ?? null
      if (nutzer === letzterNutzer.current) return // nur Token erneuert o. Ä.
      letzterNutzer.current = nutzer
      setLaedt(true)
      // außerhalb des Callbacks laden (Empfehlung von Supabase)
      setTimeout(() => { ladeHaushalt(s).finally(() => setLaedt(false)) }, 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [ladeHaushalt])

  // Persönliches (z. B. das Einkaufs-Vehikel) steht am Konto: beim Start und nach einer Pause
  // frisch holen, damit eine Änderung vom anderen Gerät ankommt
  const frisch = useFrisch()
  const nutzerId = session?.user.id
  useEffect(() => {
    if (!nutzerId) return
    supabase.auth.getUser().then(({ data }) => {
      const neu = data.user
      if (!neu) return // offline: gemerkter Stand gilt weiter
      setSession((s) => (s && s.user.id === neu.id && (neu.updated_at ?? '') > (s.user.updated_at ?? '') ? { ...s, user: neu } : s))
    }).catch(() => {})
  }, [nutzerId, frisch])

  const neuLaden = useCallback(() => ladeHaushalt(session), [ladeHaushalt, session])
  const ich = mitglieder.find((m) => m.user_id === session?.user.id) ?? null

  return <Ctx.Provider value={{ laedt, session, haushalt, mitglieder, ich, neuLaden }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth außerhalb von AuthProvider')
  return c
}
