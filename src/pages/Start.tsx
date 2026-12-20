import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BewertenKarte from '../components/BewertenKarte'
import { AutoSymbol } from '../components/EinkaufsAuto'
import KopfBereich from '../components/KopfBereich'
import Wochenleiste from '../components/Wochenleiste'
import { useFrisch } from '../lib/frisch'
import { useAuth } from '../lib/auth'
import { gruss } from '../lib/stimmung'
import { ladeWoche, type WochenTag } from '../lib/woche'

const module = [
  { to: '/plan', ico: '📅', titel: 'Wochenplan', text: '5 Tage, passend zu euren Schichten', farbe: '', fertig: true },
  { to: '/rezepte', ico: '📖', titel: 'Rezepte', text: 'Eure Sammlung mit Aufwand und Portionen', farbe: 'herb', fertig: true },
  { to: '/einkauf', ico: <AutoSymbol />, titel: 'Einkaufsliste', text: 'Entsteht automatisch aus dem Plan', farbe: 'saf', fertig: true },
]

export default function Start() {
  const { ich, haushalt, mitglieder } = useAuth()
  const heute = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'short' })
  const [woche, setWoche] = useState<WochenTag[] | null>(null)
  const [offline, setOffline] = useState(false)
  const frisch = useFrisch()

  useEffect(() => { ladeWoche().then((w) => { setWoche(w); setOffline(false) }).catch(() => setOffline(true)) }, [frisch])

  const jetzt = new Date()
  const spaet = jetzt.getHours() >= 21 || jetzt.getHours() < 4
  const [h, m] = woche ?? []
  const was = (t?: WochenTag) => t?.rezept ? <b>{t.rezept.name}</b> : null

  return (
    <main className="page">
      <KopfBereich kicker={heute} titel={`${gruss(jetzt)}, ${ich?.anzeigename ?? 'ihr'}!`}>
        {spaet && m?.rezept
          ? <p>Morgen gibt’s {m.eintrag?.reste_von ? <>Reste vom {was(m)}, nur aufwärmen</> : was(m)}.</p>
          : h?.rezept
            ? <p>Heute gibt’s {was(h)}{h.eintrag?.reste_von ? ' (Reste, nur aufwärmen)' : ''}.</p>
            : <p>Lass uns schnell das Essen planen!</p>}
      </KopfBereich>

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

      <Wochenleiste tage={woche} offline={offline} />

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

      <div className="ok">✓ Neu: Eure Woche auf einen Blick. Mit „Teilen“ schickt ihr sie als Bild, z. B. per WhatsApp.</div>
    </main>
  )
}
