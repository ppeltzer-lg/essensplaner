import { NavLink, useLocation } from 'react-router-dom'
import { AutoSymbol } from './EinkaufsAuto'

const eintraege = [
  { to: '/', ico: '🏠', text: 'Start' },
  { to: '/plan', ico: '📅', text: 'Plan' },
  { to: '/rezepte', ico: '📖', text: 'Rezepte' },
  { to: '/einkauf', ico: <AutoSymbol />, text: 'Einkauf' },
  { to: '/mehr', ico: '⚙️', text: 'Mehr' },
]

export default function Navigation() {
  // Die Werkstatt am PC braucht die ganze Breite und hat einen eigenen Rückweg
  if (useLocation().pathname.startsWith('/werkstatt')) return null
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
