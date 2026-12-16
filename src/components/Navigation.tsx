import { NavLink } from 'react-router-dom'

const eintraege = [
  { to: '/', ico: '🏠', text: 'Start' },
  { to: '/plan', ico: '📅', text: 'Plan' },
  { to: '/rezepte', ico: '📖', text: 'Rezepte' },
  { to: '/einkauf', ico: '🛒', text: 'Einkauf' },
  { to: '/mehr', ico: '⚙️', text: 'Mehr' },
]

export default function Navigation() {
  return (
    <nav className="nav" aria-label="Hauptnavigation">
      <ul>
        {eintraege.map((e) => (
          <li key={e.to}>
            <NavLink to={e.to} end={e.to === '/'}><span aria-hidden>{e.ico}</span>{e.text}</NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
