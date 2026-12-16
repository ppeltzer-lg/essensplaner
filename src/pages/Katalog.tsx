import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { GRUPPEN, normal, type Gruppe, type Zutat } from '../lib/rezepte'
import { useStammdaten } from '../lib/stammdaten'
import { supabase, fehlertext } from '../lib/supabase'

export default function Katalog() {
  const { haushalt } = useAuth()
  const { daten, neuLaden } = useStammdaten()
  const [reiter, setReiter] = useState<'kategorien' | 'zutaten'>('kategorien')
  const [neu, setNeu] = useState<Record<string, string>>({})
  const [suche, setSuche] = useState('')
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null)

  if (!daten || !haushalt) return <div className="spinner" aria-label="Lädt" />

  async function ausfuehren(f: () => PromiseLike<{ error: unknown }>, ok?: string) {
    setMeldung(null)
    const { error } = await f()
    if (error) {
      const t = fehlertext(error)
      setMeldung({ ok: false, text: /foreign key|violates/i.test(t) ? 'Diese Zutat steckt noch in einem Rezept und kann nicht gelöscht werden.' : /duplicate|unique/i.test(t) ? 'Gibt es schon.' : t })
    } else {
      if (ok) setMeldung({ ok: true, text: ok })
      await neuLaden()
    }
  }

  function kategorieHinzu(g: Gruppe) {
    const name = (neu[g] ?? '').trim()
    if (!name) return
    const max = Math.max(0, ...daten!.kategorien.filter((k) => k.gruppe === g).map((k) => k.reihenfolge))
    ausfuehren(() => supabase.from('kategorien').insert({ haushalt_id: haushalt!.id, gruppe: g, name, reihenfolge: max + 1 }))
    setNeu({ ...neu, [g]: '' })
  }

  const zutatAendern = (z: Zutat, teil: Partial<Zutat>) =>
    ausfuehren(() => supabase.from('zutaten').update(teil).eq('id', z.id))

  const gefiltert = daten.zutaten.filter((z) => !suche || normal(z.name).includes(normal(suche)))
  const abteilungsName = new Map(daten.abteilungen.map((a) => [a.id, a.name]))
  const gruppen = [...daten.abteilungen.map((a) => ({ id: a.id as string | null, name: a.name })), { id: null, name: 'Ohne Abteilung' }]
    .map((a) => ({ ...a, zutaten: gefiltert.filter((z) => z.abteilung_id === a.id || (a.id === null && !abteilungsName.has(z.abteilung_id ?? ''))) }))
    .filter((a) => a.zutaten.length)

  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">Einstellungen</p>
          <h1>Kategorien & Zutaten</h1>
        </div>
        <Link to="/mehr" className="rundknopf flach" aria-label="Zurück">←</Link>
      </div>

      <div className="segmented" role="group" aria-label="Bereich">
        <button type="button" aria-pressed={reiter === 'kategorien'} onClick={() => setReiter('kategorien')}>🏷️ Kategorien</button>
        <button type="button" aria-pressed={reiter === 'zutaten'} onClick={() => setReiter('zutaten')}>🥕 Zutaten ({daten.zutaten.length})</button>
      </div>

      {meldung && <div className={meldung.ok ? 'ok' : 'error'}>{meldung.text}</div>}

      {reiter === 'kategorien' && GRUPPEN.map((g) => (
        <section key={g.id} className="card stack">
          <h2>{g.ico} {g.text}</h2>
          <div className="chips">
            {daten.kategorien.filter((k) => k.gruppe === g.id).map((k) => (
              <span key={k.id} className="chip fest mitknopf">
                {k.name}
                <button type="button" aria-label={`${k.name} löschen`}
                  onClick={() => ausfuehren(() => supabase.from('kategorien').delete().eq('id', k.id))}>✕</button>
              </span>
            ))}
          </div>
          <div className="row">
            <input className="input" placeholder="Neue Kategorie" value={neu[g.id] ?? ''} maxLength={40}
              onChange={(e) => setNeu({ ...neu, [g.id]: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') kategorieHinzu(g.id) }} aria-label={`Neue Kategorie in ${g.text}`} />
            <button type="button" className="btn ghost" onClick={() => kategorieHinzu(g.id)} disabled={!(neu[g.id] ?? '').trim()}>＋</button>
          </div>
        </section>
      ))}

      {reiter === 'zutaten' && (
        <>
          <p className="muted">Neue Zutaten entstehen automatisch beim Anlegen von Rezepten. Hier legt ihr fest, in welcher
            Abteilung sie liegen und ob sie zum <b>Vorrat</b> gehören (kommt nicht auf die Einkaufsliste).</p>
          <div className="suche"><span aria-hidden>🔎</span>
            <input type="search" placeholder="Zutat suchen" value={suche} onChange={(e) => setSuche(e.target.value)} aria-label="Zutat suchen" /></div>
          {gruppen.length === 0 && <div className="card center muted">Noch keine Zutaten.</div>}
          {gruppen.map((a) => (
            <section key={a.id ?? 'ohne'} className="card stack-s">
              <h3>{a.name}</h3>
              <ul className="katalogliste">
                {a.zutaten.map((z) => (
                  <li key={z.id}>
                    <span className="kname">{z.name}</span>
                    <select className="input klein" value={z.abteilung_id ?? ''} aria-label={`Abteilung für ${z.name}`}
                      onChange={(e) => zutatAendern(z, { abteilung_id: e.target.value || null })}>
                      <option value="">–</option>
                      {daten.abteilungen.map((ab) => <option key={ab.id} value={ab.id}>{ab.name}</option>)}
                    </select>
                    <button type="button" className={`vorratknopf ${z.grundvorrat ? 'an' : ''}`} aria-pressed={z.grundvorrat}
                      onClick={() => zutatAendern(z, { grundvorrat: !z.grundvorrat })}>{z.grundvorrat ? '✓ Vorrat' : 'Vorrat'}</button>
                    <button type="button" className="mini" aria-label={`${z.name} löschen`}
                      onClick={() => ausfuehren(() => supabase.from('zutaten').delete().eq('id', z.id), `„${z.name}“ gelöscht.`)}>✕</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </main>
  )
}
