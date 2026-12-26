import { useEffect, useRef } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useFrisch } from './lib/frisch'
import { vergissStelle } from './lib/listenstelle'
import { stammdatenNeuLaden } from './lib/stammdaten'
import { AuthProvider, useAuth } from './lib/auth'
import { istEingerichtet } from './lib/supabase'
import { ladeseiteWeg } from './lib/ladeseite'
import Anmelden from './pages/Anmelden'
import HaushaltEinrichten from './pages/HaushaltEinrichten'
import Start from './pages/Start'
import Einstellungen from './pages/Einstellungen'
import Navigation from './components/Navigation'
import Rezepte from './pages/Rezepte'
import RezeptAnsicht from './pages/RezeptAnsicht'
import RezeptFormular from './pages/RezeptFormular'
import RezeptImport from './pages/RezeptImport'
import Katalog from './pages/Katalog'
import Plan from './pages/Plan'
import Kalender from './pages/Kalender'
import Einkauf from './pages/Einkauf'
import SalatMischung from './pages/SalatMischung'
import Vehikel from './pages/Vehikel'
import Werkstatt from './pages/Werkstatt'
import Entdecken from './pages/Entdecken'
import EntdeckenEinstellungen from './pages/EntdeckenEinstellungen'

function NochNichtEingerichtet() {
  useEffect(() => { ladeseiteWeg() }, [])
  return (
    <div className="auth">
      <div className="card stack center">
        <span style={{ fontSize: 48 }}>🔧</span>
        <h1>Fast geschafft</h1>
        <p className="muted">Die Verbindung zur Datenbank fehlt noch. Trage <b>VITE_SUPABASE_URL</b> und <b>VITE_SUPABASE_PUBLISHABLE_KEY</b> ein (siehe README).</p>
      </div>
    </div>
  )
}

function Inhalt() {
  const { laedt, session, haushalt, neuLaden } = useAuth()
  const frisch = useFrisch()
  const letzterHaushalt = useRef<string | null>(null)

  // Nach einer Pause: Haushalt neu prüfen (z. B. nach dem Zusammenführen)
  useEffect(() => { if (frisch) void neuLaden() }, [frisch])

  // Zutaten & Kategorien neu holen, wenn die App zurückkommt oder der Haushalt wechselt
  useEffect(() => {
    const id = haushalt?.id ?? null
    if (!id) return // abgemeldet: letzten Haushalt behalten, damit ein Kontowechsel auffällt
    const gewechselt = letzterHaushalt.current !== null && letzterHaushalt.current !== id
    letzterHaushalt.current = id
    if (frisch || gewechselt) stammdatenNeuLaden().catch(() => {})
  }, [frisch, haushalt?.id])

  // Wer die Rezepte verlässt, fängt in der Liste wieder oben an
  const { pathname } = useLocation()
  useEffect(() => { if (!pathname.startsWith('/rezepte')) vergissStelle() }, [pathname])

  // Ladeseite (in index.html) ausblenden, sobald klar ist, wer angemeldet ist
  useEffect(() => { if (!laedt) ladeseiteWeg() }, [laedt])

  if (laedt) return <div className="spinner" aria-label="Lädt" />
  if (!session) return <Anmelden />
  if (!haushalt) return <HaushaltEinrichten />

  return (
    <div className="shell">
      <Routes>
        <Route path="/" element={<Start />} />
        <Route path="/plan" element={<Plan />} />
        <Route path="/plan/kalender" element={<Kalender />} />
        <Route path="/rezepte" element={<Rezepte />} />
        <Route path="/rezepte/neu" element={<RezeptFormular />} />
        <Route path="/rezepte/import" element={<RezeptImport />} />
        <Route path="/rezepte/entdecken" element={<Entdecken />} />
        <Route path="/rezepte/:id" element={<RezeptAnsicht />} />
        <Route path="/rezepte/:id/bearbeiten" element={<RezeptFormular key="bearbeiten" />} />
        <Route path="/mehr/katalog" element={<Katalog />} />
        <Route path="/mehr/entdecken" element={<EntdeckenEinstellungen />} />
        <Route path="/einkauf" element={<Einkauf />} />
        <Route path="/mehr/salat" element={<SalatMischung />} />
        <Route path="/mehr/vehikel" element={<Vehikel />} />
        <Route path="/werkstatt" element={<Werkstatt />} />
        <Route path="/mehr" element={<Einstellungen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Navigation />
    </div>
  )
}

export default function App() {
  if (!istEingerichtet) return <NochNichtEingerichtet />
  return (
    <AuthProvider>
      <BrowserRouter>
        <Inhalt />
      </BrowserRouter>
    </AuthProvider>
  )
}
