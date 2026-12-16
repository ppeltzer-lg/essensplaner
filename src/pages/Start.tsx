import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'

function gruss() {
  const h = new Date().getHours()
  if (h < 11) return 'Guten Morgen'
  if (h < 17) return 'Hallo'
  return 'Guten Abend'
}

const module = [
  { to: '/plan', ico: '📅', titel: 'Wochenplan', text: '5 Tage, passend zu euren Schichten', farbe: '' },
  { to: '/rezepte', ico: '📖', titel: 'Rezepte', text: 'Eure Sammlung mit Aufwand und Portionen', farbe: 'herb', fertig: true },
  { to: '/einkauf', ico: '🛒', titel: 'Einkaufsliste', text: 'Entsteht automatisch aus dem Plan', farbe: 'saf' },
]

export default function Start() {
  const { ich, haushalt } = useAuth()
  const heute = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <main className="page">
      <section className="hero">
        <p className="kicker" style={{ color: '#fff', opacity: .85 }}>{heute}</p>
        <h1 style={{ marginTop: 6 }}>{gruss()}, {ich?.anzeigename ?? 'ihr'}!</h1>
        <p>Was essen wir als Nächstes? Bald bekommt {haushalt ? `„${haushalt.name}“` : 'ihr'} hier jeden Tag drei passende Vorschläge.</p>
      </section>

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

      <div className="ok">✓ Neu: Die Rezeptsammlung ist da – mit Foto, Kategorien und Portionen-Umrechner.</div>
    </main>
  )
}
