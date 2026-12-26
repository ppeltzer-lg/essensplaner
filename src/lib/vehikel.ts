import { useMemo } from 'react'
import { useAuth } from './auth'
import { supabase } from './supabase'
import { VEHIKEL, vehikelVon, type VehikelId } from './vehikelSvg'

/** Das gewählte Vehikel mit seiner Farbe */
export type Wahl = { id: VehikelId; farbe: string }
export type Farben = Partial<Record<VehikelId, string>>

export const farbeVon = (farben: Farben, id: VehikelId) => farben[id] ?? vehikelVon(id).farbe

/** Liest die Angaben vom Konto. Nur bekannte Vehikel und echte Farbwerte, denn sie landen im SVG. */
export function leseVehikel(meta: Record<string, unknown> | undefined): { id: VehikelId; farben: Farben } {
  const id = VEHIKEL.find((v) => v.id === meta?.vehikel)?.id ?? 'auto'
  const roh = (meta?.vehikel_farben ?? {}) as Record<string, unknown>
  const farben: Farben = {}
  for (const v of VEHIKEL) {
    const f = roh[v.id]
    if (typeof f === 'string' && /^#[0-9a-f]{6}$/i.test(f)) farben[v.id] = f
  }
  return { id, farben }
}

/** Einkaufs-Vehikel der angemeldeten Person. Steht am Konto, gilt also auf allen Geräten. */
export function useVehikel(): Wahl {
  const { session } = useAuth()
  const meta = session?.user.user_metadata
  return useMemo(() => {
    const { id, farben } = leseVehikel(meta)
    return { id, farbe: farbeVon(farben, id) }
  }, [meta])
}

export async function speichereVehikel(id: VehikelId, farben: Farben) {
  const { error } = await supabase.auth.updateUser({ data: { vehikel: id, vehikel_farben: farben } })
  if (error) throw error
}
