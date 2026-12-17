import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BewertenKarte from '../components/BewertenKarte'
import { useFrisch } from '../lib/frisch'
import Wichtel from '../components/Wichtel'
import { useAuth } from '../lib/auth'
import { ladePlan, naechsteTage } from '../lib/plan'
import { supabase } from '../lib/supabase'

function gruss() {
  const h = new Date().getHours()
  if (h < 11) return 'Guten Morgen'
  if (h < 17) return 'Hallo'
  return 'Guten Abend'
}

const module = [
  { to: '/plan', ico: '📅', titel: 'Wochenplan', text: '5 Tage, passend zu euren Schichten', farbe: '', fertig: true },
  { to: '/rezepte', ico: '📖', titel: 'Rezepte', text: 'Eure Sammlung mit Aufwand und Portionen', farbe: 'herb', fertig: true },
  { to: '/einkauf', ico: '🛒', titel: 'Einkaufsliste', text: 'Entsteht automatisch aus dem Plan', farbe: 'saf', fertig: true },
]

export default function Start() {
  const { ich, haushalt, mitglieder } = useAuth()
  const heute = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
  const [essen, setEssen] = useState<{ name: string; id: string; reste: boolean } | null | undefined>(undefined)
  const [geplant, setGeplant] = useState(0)
  const frisch = useFrisch()

  useEffect(() => {
    const tage = naechsteTage(5)
    ladePlan(tage[0], tage[4]).then(async (p) => {
      setGeplant(p.filter((e) => e.rezept_id).length)
      const h = p.find((e) => e.datum === tage[0])
      if (!h?.rezept_id) { setEssen(null); return }
      const { data } = await supabase.from('rezepte').select('id, name').eq('id', h.rezept_id).maybeSingle()
      setEssen(data ? { ...data, reste: !!h.reste_von } : null)
    }).catch(() => setEssen(null))
  }, [frisch])

  return (
    <main className="page">
      <section className="hero">
        <Wichtel groesse={104} className="wichtel-hero" />
        <p className="kicker" style={{ color: '#fff', opacity: .85 }}>{heute}</p>
        <h1 style={{ marginTop: 6 }}>{gruss()}, {ich?.anzeigename ?? 'ihr'}!</h1>
        {essen ? (
          <p>Heute gibt’s <b>{essen.name}</b>{essen.reste ? ' (Reste, nur aufwärmen)' : ''}.</p>
        ) : (
          <p>Was essen wir als Nächstes? {haushalt ? `„${haushalt.name}“` : 'Ihr'} bekommt im Wochenplan jeden Tag drei passende Vorschläge.</p>
        )}
      </section>

      {haushalt && mitglieder.length === 1 && (
        <div className="card stack allein">
          <b>👋 Noch bist du allein in „{haushalt.name}“</b>
          <p className="muted">
            Damit ihr dieselben Rezepte, Pläne und Einkaufslisten seht, muss die zweite Person beim
            ersten Anmelden <b>„Mit Code beitreten“</b> wählen und diesen Code eingeben:
          </p>
          <div className="code">{haushalt.einladungscode}</div>
        </div>
      )}

      <BewertenKarte />

      {essen !== undefined && (
        <Link to="/plan" className="tile heute">
          <span className="ico" aria-hidden>{essen ? '🍽️' : '🤔'}</span>
          <span>
            <b>{essen ? 'Heute ist geplant' : 'Heute ist noch offen'}</b>
            <small>{geplant} von 5 Tagen geplant · {essen ? 'Plan ansehen' : 'Jetzt aussuchen'}</small>
          </span>
          <span className="badge">›</span>
        </Link>
      )}

      <h2>Eure Module</h2>
      <div className="tiles">
        {module.map((m) => (
          <Link key={m.to} to={m.to} className={`tile ${m.farbe}`}>
            <span className="ico" aria-hidden>{m.ico}</span>
            <span><b>{m.titel}</b><small>{m.text}</small></span>
            <span className={`badge ${'fertig' in m ? 'neu' : ''}`}>{'fertig' in m ? 'neu' : 'bald'}</span>
          </Link>
        ))}
      </div>

      <div className="ok">✓ Neu: Bewertungen. Nach dem Essen fragt die App „Wie war’s?“, und gut bewertete Gerichte kommen öfter in die Vorschläge.</div>
    </main>
  )
}
