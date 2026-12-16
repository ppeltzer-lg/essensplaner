import { Link } from 'react-router-dom'

export default function Bald({ ico, titel, text }: { ico: string; titel: string; text: string }) {
  return (
    <main className="page">
      <p className="kicker">In Arbeit</p>
      <h1>{titel}</h1>
      <div className="card center stack" style={{ padding: '36px 22px' }}>
        <span style={{ fontSize: 64 }} aria-hidden>{ico}</span>
        <p className="muted">{text}</p>
        <Link to="/" className="btn ghost">Zur Startseite</Link>
      </div>
    </main>
  )
}
