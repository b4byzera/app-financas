import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Session } from '@supabase/supabase-js'
import { Aviso } from './Aviso'
import { avisar, dadosMudaram } from './avisos'
import { hoje, mesDe } from './datas'
import { formatarReais } from './dinheiro'
import { Icone, type NomeIcone } from './Icone'
import { Janela } from './Janela'
import { buscarOpcoes } from './lancamentos'
import { gerarRecorrencias } from './recorrencias'
import { DEMO, supabase } from './supabase'
import { useCarregar } from './useCarregar'
import { Ajustes } from './telas/Ajustes'
import { Emprestimos } from './telas/Emprestimos'
import { FormularioLancamento } from './telas/FormularioLancamento'
import { Inicio } from './telas/Inicio'
import { Lancamentos } from './telas/Lancamentos'
import { Entrar } from './telas/Entrar'
import { Contas } from './telas/Contas'
import { Categorias } from './telas/Categorias'
import { Cartoes } from './telas/Cartoes'
import { Dinheiro } from './telas/Dinheiro'
import { Orcamento } from './telas/Orcamento'
import { TodoMes } from './telas/TodoMes'
import { Perfil } from './telas/Perfil'

const menu: [NomeIcone, string][] = [
  ['inicio', 'Início'], ['lancamentos', 'Lançamentos'], ['emprestimos', 'Empréstimos'], ['ajustes', 'Mais'],
]
const principais = menu.map(([id]) => id as string)
const telas = [...principais, 'todo-mes', 'dinheiro', 'cartoes', 'orcamento', 'contas', 'categorias', 'perfil']

const telaDoEndereco = () => {
  const nome = location.hash.replace(/^#\/?/, '')
  return telas.includes(nome) ? nome : 'inicio'
}

export function App() {
  const [sessao, setSessao] = useState<Session | null>()
  const [tela, setTela] = useState(telaDoEndereco)
  const [mes, setMes] = useState(() => mesDe(hoje()))
  const [criando, setCriando] = useState(false)
  const noMenu = principais.includes(tela) ? tela : 'ajustes'

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, nova) => setSessao(nova))
    const aoNavegar = () => {
      const trocar = () => {
        flushSync(() => {
          setTela(telaDoEndereco())
          setCriando(false)
          // O Início sempre abre no mês atual
          if (telaDoEndereco() === 'inicio') setMes(mesDe(hoje()))
        })
        scrollTo(0, 0)
        document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
      }
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return trocar()
      // Trocar de tela de novo antes do fim cancela a transição anterior; isso não é um erro
      document.startViewTransition(trocar).ready.catch(() => {})
    }
    addEventListener('hashchange', aoNavegar)
    return () => {
      data.subscription.unsubscribe()
      removeEventListener('hashchange', aoNavegar)
    }
  }, [])

  // As contas que se repetem viram lançamentos quando o app abre ou volta para a frente
  const usuario = sessao?.user.id
  useEffect(() => {
    if (!usuario) return
    let feitoEm = ''
    const gerar = () => {
      if (document.visibilityState !== 'visible' || feitoEm === hoje()) return
      const dia = hoje()
      gerarRecorrencias().then((criados) => { feitoEm = dia; if (criados > 0) dadosMudaram() }, () => {
        // Sem internet, por exemplo: tenta de novo quando a pessoa voltar ao app
      })
    }
    gerar()
    document.addEventListener('visibilitychange', gerar)
    return () => document.removeEventListener('visibilitychange', gerar)
  }, [usuario])

  if (sessao === undefined) return <p className="carregando">Carregando…</p>
  if (!sessao) return <Entrar />

  const criar = () => setCriando(true)
  return (
    <div className="app">
      {/* A chave recria a tela se outra pessoa entrar, sem sobras da anterior */}
      <main key={sessao.user.id}>
        {DEMO && <p className="demo">Prévia com dados inventados. O que você mudar some ao recarregar.</p>}
        {tela === 'inicio' && <Inicio mes={mes} aoMudarMes={setMes} aoCriar={criar} />}
        {tela === 'lancamentos' && <Lancamentos mes={mes} aoMudarMes={setMes} aoCriar={criar} />}
        {tela === 'emprestimos' && <Emprestimos />}
        {tela === 'ajustes' && <Ajustes />}
        {tela === 'todo-mes' && <TodoMes />}
        {tela === 'dinheiro' && <Dinheiro />}
        {tela === 'cartoes' && <Cartoes />}
        {tela === 'orcamento' && <Orcamento mes={mes} aoMudarMes={setMes} />}
        {tela === 'contas' && <Contas />}
        {tela === 'categorias' && <Categorias />}
        {tela === 'perfil' && <Perfil email={sessao.user.email ?? ''} />}
      </main>
      <nav className="menu" aria-label="Telas">
        {menu.slice(0, 2).map(([id, nome]) => <Atalho key={id} id={id} nome={nome} atual={noMenu === id} />)}
        <button className="novo" onClick={criar}><Icone nome="mais" tamanho={30} /><span>Novo<span className="sr"> lançamento</span></span></button>
        {menu.slice(2).map(([id, nome]) => <Atalho key={id} id={id} nome={nome} atual={noMenu === id} />)}
      </nav>
      {criando && (
        <NovoLancamento
          aoFechar={() => setCriando(false)}
          aoSalvar={(data) => { setCriando(false); setMes(mesDe(data)); dadosMudaram() }}
        />
      )}
      <Aviso />
    </div>
  )
}

const Atalho = ({ id, nome, atual }: { id: NomeIcone; nome: string; atual: boolean }) => (
  <a href={`#${id}`} aria-current={atual ? 'page' : undefined}>
    <span className="marca-tela"><Icone nome={id} /></span>{nome}
  </a>
)

function NovoLancamento({ aoFechar, aoSalvar }: { aoFechar: () => void; aoSalvar: (data: string) => void }) {
  const { dados, erro, recarregar } = useCarregar(buscarOpcoes, 'novo')
  if (dados) {
    return (
      <FormularioLancamento item={null} opcoes={dados} aoFechar={aoFechar} aoSalvar={(salvo) => {
        avisar({ texto: `${salvo!.nome} de ${formatarReais(salvo!.valor)} registrada` })
        aoSalvar(salvo!.data)
      }} />
    )
  }
  return (
    <Janela titulo="Novo lançamento" aoFechar={aoFechar}>
      <div className="corpo">
        {erro ? <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>
          : <p className="carregando">Carregando…</p>}
      </div>
    </Janela>
  )
}
