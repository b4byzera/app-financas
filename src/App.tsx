import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { hoje, mesDe } from './datas'
import { DEMO, supabase } from './supabase'
import { Ajustes } from './telas/Ajustes'
import { Emprestimos } from './telas/Emprestimos'
import { Inicio } from './telas/Inicio'
import { Lancamentos } from './telas/Lancamentos'
import { Entrar } from './telas/Entrar'
import { Contas } from './telas/Contas'
import { Categorias } from './telas/Categorias'
import { Perfil } from './telas/Perfil'

const menu = { inicio: 'Início', lancamentos: 'Lançamentos', emprestimos: 'Empréstimos', ajustes: 'Ajustes' }
const telas = [...Object.keys(menu), 'contas', 'categorias', 'perfil']

const telaDoEndereco = () => {
  const nome = location.hash.replace(/^#\/?/, '')
  return telas.includes(nome) ? nome : 'inicio'
}

export function App() {
  const [sessao, setSessao] = useState<Session | null>()
  const [tela, setTela] = useState(telaDoEndereco)
  const [mes, setMes] = useState(() => mesDe(hoje()))
  const noMenu = tela in menu ? tela : 'ajustes'

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, nova) => setSessao(nova))
    const aoNavegar = () => setTela(telaDoEndereco())
    addEventListener('hashchange', aoNavegar)
    return () => {
      data.subscription.unsubscribe()
      removeEventListener('hashchange', aoNavegar)
    }
  }, [])

  if (sessao === undefined) return <p className="carregando">Carregando…</p>
  if (!sessao) return <Entrar />

  return (
    <div className="app">
      {DEMO && <p className="aviso">Prévia com dados inventados. O que você mudar some ao recarregar.</p>}
      <nav className="menu" aria-label="Telas">
        <span className="marca">Finanças</span>
        {Object.entries(menu).map(([id, nome]) => (
          <a key={id} href={`#${id}`} aria-current={noMenu === id ? 'page' : undefined}>
            {nome}
          </a>
        ))}
      </nav>
      {/* A chave recria a tela se outra pessoa entrar, sem sobras da anterior */}
      <main key={sessao.user.id}>
        {tela === 'inicio' && <Inicio mes={mes} aoMudarMes={setMes} />}
        {tela === 'lancamentos' && <Lancamentos mes={mes} aoMudarMes={setMes} />}
        {tela === 'emprestimos' && <Emprestimos />}
        {tela === 'ajustes' && <Ajustes />}
        {tela === 'contas' && <Contas />}
        {tela === 'categorias' && <Categorias />}
        {tela === 'perfil' && <Perfil email={sessao.user.email ?? ''} />}
      </main>
    </div>
  )
}
