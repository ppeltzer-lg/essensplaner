import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/outfit'
import '@fontsource-variable/nunito-sans'
import './styles.css'
import { wendeDesignAn } from './lib/theme'
import './lib/install'
import App from './App'

wendeDesignAn()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
