import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { Entrar } from './telas/Entrar'
import { Contas } from './telas/Contas'
import { Categorias } from './telas/Categorias'
import { Perfil } from './telas/Perfil'

const telas = { contas: 'Contas', categorias: 'Categorias', perfil: 'Perfil' }
type Tela = keyof typeof telas

const telaDoEndereco = (): Tela => {
  const nome = location.hash.replace('#/', '')
  return nome in telas ? (nome as Tela) : 'contas'
}

export function App() {
  const [sessao, setSessao] = useState<Session | null>()
  const [tela, setTela] = useState<Tela>(telaDoEndereco)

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
      <nav className="menu" aria-label="Telas">
        <span className="marca">Finanças</span>
        {Object.entries(telas).map(([id, nome]) => (
          <a key={id} href={`#/${id}`} aria-current={tela === id ? 'page' : undefined}>
            {nome}
          </a>
        ))}
      </nav>
      {/* A chave recria a tela se outra pessoa entrar, sem sobras da anterior */}
      <main key={sessao.user.id}>
        {tela === 'contas' && <Contas />}
        {tela === 'categorias' && <Categorias />}
        {tela === 'perfil' && <Perfil email={sessao.user.email ?? ''} />}
      </main>
    </div>
  )
}
