import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { URL_PADRAO } from './src/projeto'

/** Diz ao navegador para só rodar o código do próprio site e só falar com o Supabase deste projeto. */
const politicaDeConteudo = (urlDoBanco: string): Plugin => ({
  name: 'politica-de-conteudo',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: [
        "default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self' data:", "img-src 'self' data:",
        "manifest-src 'self'", `connect-src ${new URL(urlDoBanco).origin}`, "base-uri 'none'", "form-action 'none'",
      ].join('; '),
    },
  }],
})

// Caminhos relativos: o site funciona em usuario.github.io/qualquer-repositorio/
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), politicaDeConteudo(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL ?? URL_PADRAO)],
}))
