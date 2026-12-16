import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import type { SalatZutat } from '../lib/einkauf'
import { EINHEITEN, normal } from '../lib/rezepte'
import { useStammdaten } from '../lib/stammdaten'
import { supabase, fehlertext } from '../lib/supabase'

/** Eure Beilagensalat-Grundmischung. Mengen gelten für 2 Personen. */
export default function SalatMischung() {
  const { haushalt } = useAuth()
  const { daten, neuLaden } = useStammdaten()
  const [salat, setSalat] = useState<SalatZutat[] | null>(null)
  const [neu, setNeu] = useState('')
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null)

  const laden = useCallback(async () => {
    const { data, error } = await supabase.from('salat_zutaten').select('id, zutat_id, menge, einheit, position').order('position')
    if (error) setMeldung({ ok: false, text: fehlertext(error) })
    else setSalat((data as SalatZutat[]).map((s) => ({ ...s, menge: s.menge === null ? null : Number(s.menge) })))
  }, [])
  useEffect(() => { void laden() }, [laden])

  if (!daten || !salat || !haushalt) return <div className="spinner" aria-label="Lädt" />
  const zutatVon = new Map(daten.zutaten.map((z) => [z.id, z]))

  async function aendern(s: SalatZutat, teil: Partial<SalatZutat>) {
    setSalat((l) => l!.map((x) => (x.id === s.id ? { ...x, ...teil } : x)))
    const { error } = await supabase.from('salat_zutaten').update(teil).eq('id', s.id)
    setMeldung(error ? { ok: false, text: fehlertext(error) } : null)
  }

  async function entfernen(s: SalatZutat) {
    setSalat((l) => l!.filter((x) => x.id !== s.id))
    const { error } = await supabase.from('salat_zutaten').delete().eq('id', s.id)
    if (error) { setMeldung({ ok: false, text: fehlertext(error) }); void laden() }
  }

  async function hinzu(ev: FormEvent) {
    ev.preventDefault()
    const name = neu.trim()
    if (!name) return
    setMeldung(null)
    let zutat = daten!.zutaten.find((z) => normal(z.name) === normal(name))
    if (!zutat) {
      const obst = daten!.abteilungen.find((a) => a.name === 'Obst & Gemüse')
      const { data, error } = await supabase.from('zutaten')
        .insert({ haushalt_id: haushalt!.id, name, einheit: 'Stück', abteilung_id: obst?.id ?? null })
        .select('id, name, einheit, abteilung_id, grundvorrat').single()
      if (error) { setMeldung({ ok: false, text: fehlertext(error) }); return }
      zutat = data
      await neuLaden()
    }
    if (salat!.some((s) => s.zutat_id === zutat!.id)) { setMeldung({ ok: false, text: 'Ist schon in der Mischung.' }); setNeu(''); return }
    const pos = Math.max(0, ...salat!.map((s) => s.position)) + 1
    const { error } = await supabase.from('salat_zutaten')
      .insert({ haushalt_id: haushalt!.id, zutat_id: zutat.id, menge: 1, einheit: zutat.einheit, position: pos })
    if (error) setMeldung({ ok: false, text: fehlertext(error) })
    setNeu('')
    void laden()
  }

  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">Einstellungen</p>
          <h1>🥬 Beilagensalat</h1>
        </div>
        <Link to="/mehr" className="rundknopf flach" aria-label="Zurück">←</Link>
      </div>

      <p className="muted">Ist an einem Tag der Chip <b>Beilagensalat</b> an, kommt diese Mischung automatisch auf die Einkaufsliste.
        Die Mengen gelten für <b>2 Personen</b> und werden umgerechnet. Dressing-Zutaten wie Öl und Essig gehören zum Vorrat.</p>

      {meldung && <div className={meldung.ok ? 'ok' : 'error'}>{meldung.text}</div>}

      <section className="card stack-s">
        {salat.length === 0 && <p className="muted center" style={{ padding: 12 }}>Noch keine Zutaten. Unten hinzufügen.</p>}
        <ul className="salatliste">
          {salat.map((s) => {
            const z = zutatVon.get(s.zutat_id)
            return (
              <li key={s.id}>
                <span className="kname">{z?.name ?? '?'}{z?.grundvorrat && <small className="muted"> · Vorrat</small>}</span>
                <input className="input klein menge" type="number" inputMode="decimal" min="0" step="any"
                  value={s.menge ?? ''} aria-label={`Menge ${z?.name}`} placeholder="–"
                  onChange={(e) => setSalat((l) => l!.map((x) => (x.id === s.id ? { ...x, menge: e.target.value === '' ? null : Number(e.target.value) } : x)))}
                  onBlur={(e) => aendern(s, { menge: e.target.value === '' || Number(e.target.value) <= 0 ? null : Number(e.target.value) })} />
                <select className="input klein" value={s.einheit ?? ''} aria-label={`Einheit ${z?.name}`}
                  onChange={(e) => aendern(s, { einheit: e.target.value || null })}>
                  {EINHEITEN.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
                <button type="button" className="mini" onClick={() => entfernen(s)} aria-label={`${z?.name} entfernen`}>✕</button>
              </li>
            )
          })}
        </ul>
      </section>

      <form className="card stack-s" onSubmit={hinzu}>
        <h2>Zutat hinzufügen</h2>
        <div className="row">
          <input className="input" value={neu} onChange={(e) => setNeu(e.target.value)} maxLength={80} list="salat-zutaten"
            placeholder="z. B. Radieschen, Paprika, Feta" aria-label="Zutat für den Salat" />
          <datalist id="salat-zutaten">{daten.zutaten.map((z) => <option key={z.id} value={z.name} />)}</datalist>
          <button className="btn" disabled={!neu.trim()}>＋</button>
        </div>
      </form>
    </main>
  )
}
