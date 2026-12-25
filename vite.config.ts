import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Caminhos relativos: o site funciona em usuario.github.io/qualquer-repositorio/
export default defineConfig({ base: './', plugins: [react()] })
