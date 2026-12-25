// Gera previa/index.html: a versão de demonstração em um único arquivo, com dados inventados.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

process.env.VITE_DEMO = '1'
const { output } = await build({
  configFile: false, logLevel: 'warn', plugins: [react()],
  build: { write: false, assetsInlineLimit: 10_000_000, modulePreload: false },
})
const conteudo = (fim) => {
  const arquivo = output.find((o) => o.fileName.endsWith(fim))
  return String(arquivo.code ?? arquivo.source)
}
const js = conteudo('.js').replace(/<\/script/gi, '<\\/script')
mkdirSync('previa', { recursive: true })
writeFileSync('previa/index.html', `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Prévia do app de finanças</title>
<meta name="claude:search" content="Prévia navegável de um app de finanças pessoais, com dados inventados. Mostra saldo, resumo do mês, gastos por categoria, próximos vencimentos, lançamentos, transferências, contas e categorias. O que a pessoa muda some ao recarregar.">
<style>${conteudo('.css').replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
<div id="root"></div>
<script type="module">${js}</script>
</body>
</html>
`)
console.log('previa/index.html', Math.round(readFileSync('previa/index.html').length / 1024), 'KB')
