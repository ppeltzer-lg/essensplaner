import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { istEingerichtet } from './lib/supabase'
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

function NochNichtEingerichtet() {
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
  const { laedt, session, haushalt } = useAuth()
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
        <Route path="/rezepte/:id" element={<RezeptAnsicht />} />
        <Route path="/rezepte/:id/bearbeiten" element={<RezeptFormular key="bearbeiten" />} />
        <Route path="/mehr/katalog" element={<Katalog />} />
        <Route path="/einkauf" element={<Einkauf />} />
        <Route path="/mehr/salat" element={<SalatMischung />} />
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
