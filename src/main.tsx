import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/bowlby-one/latin-400.css'
import '@fontsource-variable/figtree'
import './estilo.css'
import { App } from './App'
import { DEMO } from './supabase'

// Dentro de outro site, alguém poderia cobrir o app e enganar os toques. O GitHub Pages não deixa
// proibir isso por cabeçalho, então o app simplesmente não abre ali. A prévia roda embutida e não tem dados reais.
if (window.top !== window.self && !DEMO) {
  document.getElementById('root')!.textContent = 'Por segurança, abra o app direto no navegador.'
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
