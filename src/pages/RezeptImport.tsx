import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { findeLink, importiereFotos, importiereLink, schonVorhanden, speichereEntwurf, type Entwurf } from '../lib/import'
import { stammdatenNeuLaden, useStammdaten } from '../lib/stammdaten'
import { fehlertext } from '../lib/supabase'

type Arbeit = null | 'link' | 'foto' | 'speichern'

export default function RezeptImport() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { daten } = useStammdaten()
  const { haushalt } = useAuth()

  const [url, setUrl] = useState('')
  const [fotos, setFotos] = useState<{ datei: File; vorschau: string }[]>([])
  const [arbeit, setArbeit] = useState<Arbeit>(null)
  const [fehler, setFehler] = useState('')
  const [doppelt, setDoppelt] = useState<{ id: string; name: string; entwurf: Entwurf } | null>(null)
  const kamera = useRef<HTMLInputElement>(null)
  const galerie = useRef<HTMLInputElement>(null)
  const geteilt = useRef(false)

  useEffect(() => () => fotos.forEach((f) => URL.revokeObjectURL(f.vorschau)), [fotos])

  /** Import gleich als Entwurf speichern und in der normalen Ansicht zum Prüfen öffnen */
  async function weiter(entwurf: Entwurf) {
    if (!haushalt || !daten) return
    setArbeit('speichern'); setFehler(''); setDoppelt(null)
    try {
      const id = await speichereEntwurf(entwurf, haushalt.id, daten)
      stammdatenNeuLaden().catch(() => {})
      nav(`/rezepte/${id}`, { replace: true })
    } catch (e) {
      setFehler(fehlertext(e))
      setArbeit(null)
    }
  }

  async function linkHolen(adresse = url) {
    const link = findeLink(adresse) ?? (adresse.trim() && !/\s/.test(adresse.trim()) ? `https://${adresse.trim()}` : null)
    if (!link || !daten) { setFehler('Bitte einen Link zu einer Rezeptseite einfügen.'); return }
    setUrl(link); setArbeit('link'); setFehler(''); setDoppelt(null)
    try {
      const entwurf = await importiereLink(link, daten)
      const da = await schonVorhanden(entwurf.quelle).catch(() => null)
      if (da) { setDoppelt({ ...da, entwurf }); return }
      await weiter(entwurf)
      return
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setArbeit(null)
    }
  }

  // Über „Teilen“ auf dem Handy geöffnet: /rezepte/import?url=…&text=…
  useEffect(() => {
    if (!daten || geteilt.current) return
    const link = findeLink(params.get('url'), params.get('text'), params.get('titel'))
    if (!params.has('url') && !params.has('text')) return
    geteilt.current = true
    setParams({}, { replace: true })
    if (link) linkHolen(link)
    else setFehler('In dem geteilten Inhalt war kein Link. Teile die Rezeptseite selbst oder füge den Link ein.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daten, params])

  async function einfuegen() {
    try {
      const t = await navigator.clipboard.readText()
      const link = findeLink(t)
      if (link) { setUrl(link); linkHolen(link) } else setFehler('In der Zwischenablage ist kein Link.')
    } catch {
      setFehler('Einfügen ging nicht automatisch – bitte lange ins Feld tippen und „Einfügen“ wählen.')
    }
  }

  function fotosGewaehlt(liste: FileList | null) {
    if (!liste?.length) return
    const neu = [...liste].filter((f) => f.type.startsWith('image/')).map((datei) => ({ datei, vorschau: URL.createObjectURL(datei) }))
    setFotos((alt) => [...alt, ...neu].slice(0, 4)); setFehler('')
  }

  async function fotosAuslesen() {
    if (!fotos.length || !daten) return
    setArbeit('foto'); setFehler('')
    try {
      await weiter(await importiereFotos(fotos.map((f) => f.datei), daten))
      return
    } catch (e) {
      setFehler(fehlertext(e))
    } finally {
      setArbeit(null)
    }
  }

  if (!daten) return <div className="spinner" aria-label="Lädt" />

  if (arbeit) {
    return (
      <main className="page">
        <div className="card center stack importlaedt">
          <span className="import-ico" aria-hidden>{arbeit === 'foto' ? '📸' : arbeit === 'speichern' ? '📝' : '🔗'}</span>
          <h2>{arbeit === 'foto' ? 'Claude liest das Rezept …' : arbeit === 'speichern' ? 'Wird als Entwurf abgelegt …' : 'Rezept wird geholt …'}</h2>
          <p className="muted">{arbeit === 'foto'
            ? 'Das dauert meist 20 bis 60 Sekunden. Gleich kannst du alles prüfen.'
            : 'Einen Moment. Danach seht ihr das Rezept als Entwurf und könnt alles prüfen.'}</p>
          <div className="spinner klein" />
        </div>
      </main>
    )
  }

  return (
    <main className="page">
      <div className="kopf">
        <div>
          <p className="kicker">Rezept holen</p>
          <h1>Woher kommt's?</h1>
        </div>
        <Link to="/rezepte" className="rundknopf flach" aria-label="Abbrechen">✕</Link>
      </div>

      {fehler && <div className="error">{fehler}</div>}

      {doppelt && (
        <div className="card stack warnung">
          <p><b>Das habt ihr schon:</b> „{doppelt.name}“ ist bereits in der Sammlung.</p>
          <div className="row">
            <Link to={`/rezepte/${doppelt.id}`} className="btn ghost" style={{ flex: 1 }}>Ansehen</Link>
            <button type="button" className="btn" style={{ flex: 1 }} onClick={() => weiter(doppelt.entwurf)}>Trotzdem neu</button>
          </div>
        </div>
      )}

      <section className="card stack">
        <h2>🔗 Link einer Rezeptseite</h2>
        <p className="muted klein">Chefkoch und die meisten Rezeptseiten klappen ohne KI.</p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); linkHolen() }}>
          <input className="input" type="url" inputMode="url" placeholder="https://www.chefkoch.de/rezepte/…" value={url}
            onChange={(e) => setUrl(e.target.value)} aria-label="Link zum Rezept" style={{ flex: 1, minWidth: 0 }} />
          <button className="btn" disabled={!url.trim()}>Holen</button>
        </form>
        {'clipboard' in navigator && 'readText' in navigator.clipboard && (
          <button type="button" className="btn ghost" onClick={einfuegen}>📋 Link aus Zwischenablage holen</button>
        )}
      </section>

      <section className="card stack">
        <h2>📷 Foto vom Kochbuch oder Zettel</h2>
        <p className="muted klein">Claude liest Zutaten und Schritte aus – auch Handschrift. Bei zwei Seiten einfach zwei Fotos.</p>
        {fotos.length > 0 && (
          <div className="importfotos">
            {fotos.map((f, i) => (
              <div key={f.vorschau} className="importfoto">
                <img src={f.vorschau} alt={`Foto ${i + 1}`} />
                <button type="button" className="mini" aria-label="Foto entfernen"
                  onClick={() => setFotos(fotos.filter((x) => x !== f))}>✕</button>
              </div>
            ))}
          </div>
        )}
        {fotos.length < 4 && (
          <div className="row">
            <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => kamera.current?.click()}>📷 Kamera</button>
            <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => galerie.current?.click()}>🖼️ Galerie</button>
          </div>
        )}
        <input ref={kamera} type="file" accept="image/*" capture="environment" hidden
          onChange={(e) => { fotosGewaehlt(e.target.files); e.target.value = '' }} />
        <input ref={galerie} type="file" accept="image/*" multiple hidden
          onChange={(e) => { fotosGewaehlt(e.target.files); e.target.value = '' }} />
        {fotos.length > 0 && (
          <button type="button" className="btn block" onClick={fotosAuslesen}>
            ✨ {fotos.length > 1 ? `${fotos.length} Fotos` : 'Foto'} auslesen
          </button>
        )}
      </section>

      <section className="card stack-s tippkarte">
        <b>📲 Noch schneller vom Handy</b>
        <p className="muted klein">In der Chefkoch-App oder im Browser auf <b>Teilen</b> tippen und den Küchenwichtel wählen. Das klappt, wenn die App auf dem Startbildschirm installiert ist.</p>
      </section>
    </main>
  )
}
