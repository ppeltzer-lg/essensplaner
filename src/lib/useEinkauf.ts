import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase'
import { istNetzfehler, ladeEinkauf, uebertrage, wendeAn, type Aenderung, type EinkaufDaten } from './einkauf'
import { fehlertext } from './supabase'

// Letzter Stand und noch nicht übertragene Haken liegen im Gerät,
// damit die Liste auch im Funkloch im Supermarkt funktioniert.
const cacheKey = (h: string) => `essensplaner-einkauf-${h}`
const schlangeKey = (h: string) => `essensplaner-einkauf-warteschlange-${h}`

function lies<T>(key: string, sonst: T): T {
  try { const t = localStorage.getItem(key); return t ? (JSON.parse(t) as T) : sonst } catch { return sonst }
}
function schreibe(key: string, wert: unknown) {
  try { localStorage.setItem(key, JSON.stringify(wert)) } catch { /* Speicher voll – egal */ }
}

export type Verbindung = 'live' | 'online' | 'offline'

export function useEinkauf(haushaltId: string) {
  const [daten, setDaten] = useState<EinkaufDaten | null>(() => lies(cacheKey(haushaltId), null))
  const [schlange, setSchlange] = useState<Aenderung[]>(() => lies(schlangeKey(haushaltId), []))
  const [verbindung, setVerbindung] = useState<Verbindung>(navigator.onLine ? 'online' : 'offline')
  const [fehler, setFehler] = useState('')
  const schlangeRef = useRef(schlange)
  const sendet = useRef(false)
  const laedt = useRef(false)

  const setzeSchlange = useCallback((s: Aenderung[]) => {
    schlangeRef.current = s
    schreibe(schlangeKey(haushaltId), s)
    setSchlange(s)
  }, [haushaltId])

  const laden = useCallback(async () => {
    if (laedt.current) return
    laedt.current = true
    try {
      const d = await ladeEinkauf()
      setDaten(d); schreibe(cacheKey(haushaltId), d); setFehler('')
      setVerbindung((v) => (v === 'offline' ? 'online' : v))
    } catch (e) {
      if (istNetzfehler(e)) setVerbindung('offline')
      else setFehler(fehlertext(e))
    } finally { laedt.current = false }
  }, [haushaltId])

  /** Schickt alle wartenden Änderungen nacheinander los */
  const senden = useCallback(async () => {
    if (sendet.current) return
    sendet.current = true
    try {
      while (schlangeRef.current.length) {
        const [a, ...rest] = schlangeRef.current
        try {
          await uebertrage(a)
          setzeSchlange(rest)
        } catch (e) {
          if (istNetzfehler(e)) { setVerbindung('offline'); return }
          setFehler(fehlertext(e)); setzeSchlange(rest) // nicht übertragbar: verwerfen statt hängen
        }
      }
    } finally { sendet.current = false }
    await laden()
  }, [laden, setzeSchlange])

  const aendern = useCallback((a: Aenderung) => {
    setzeSchlange([...schlangeRef.current, a])
    void senden()
  }, [senden, setzeSchlange])

  // Start: wartende Änderungen senden (lädt danach frisch)
  useEffect(() => { void senden() }, [senden])

  // Wieder online, App wieder im Vordergrund
  useEffect(() => {
    const online = () => { setVerbindung('online'); void senden() }
    const offline = () => setVerbindung('offline')
    const sichtbar = () => { if (document.visibilityState === 'visible') void senden() }
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', sichtbar)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      document.removeEventListener('visibilitychange', sichtbar)
    }
  }, [senden])

  // Live: Haken vom anderen Handy erscheinen sofort
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const spaeter = () => { clearTimeout(t); t = setTimeout(() => { if (!schlangeRef.current.length) void laden() }, 250) }
    const kanal = supabase.channel(`einkauf-${haushaltId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'einkaufsposten' }, spaeter)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'plan_eintraege' }, spaeter)
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') { setVerbindung('live'); spaeter() }
        else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') setVerbindung(navigator.onLine ? 'online' : 'offline')
      })
    return () => { clearTimeout(t); void supabase.removeChannel(kanal) }
  }, [haushaltId, laden])

  const ansicht = useMemo(
    () => (daten ? { ...daten, posten: wendeAn(daten.posten, schlange, haushaltId) } : null),
    [daten, schlange, haushaltId],
  )

  return { daten: ansicht, wartend: schlange.length, verbindung, fehler, aendern, laden }
}
