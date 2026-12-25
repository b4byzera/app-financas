import { useState } from 'react'
import { hoje, mesDe, nomeDoDia } from '../datas'
import { agruparPorDia, buscarMes, buscarOpcoes, filtrar, marcarPago, resumir, SEM_CATEGORIA, type Item } from '../lancamentos'
import { explicarErro } from '../supabase'
import { useCarregar } from '../useCarregar'
import { FormularioLancamento } from './FormularioLancamento'
import { Linha, Mes, Resumo } from './partes'

const semFiltro = { busca: '', conta: '', categoria: '' }

export function Lancamentos({ mes, aoMudarMes }: { mes: string; aoMudarMes: (mes: string) => void }) {
  const opcoes = useCarregar(buscarOpcoes, 'opcoes')
  const { dados: itens, erro: erroDaLista, recarregar } = useCarregar(() => buscarMes(mes), mes)
  const [filtro, setFiltro] = useState(semFiltro)
  const [editando, setEditando] = useState<Item | 'novo' | null>(null)
  const [erroAoPagar, setErroAoPagar] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const erro = opcoes.erro || erroDaLista
  const filtrando = Object.values(filtro).some(Boolean)

  async function pagar(id: string) {
    setOcupado(true)
    try { await marcarPago(id); setErroAoPagar(''); recarregar() }
    catch (falha) { setErroAoPagar(explicarErro(falha as Error)) }
    setOcupado(false)
  }

  const visiveis = itens && opcoes.dados ? filtrar(itens, filtro, opcoes.dados) : undefined
  return (
    <>
      <header className="topo">
        <h1>Lançamentos</h1>
        <button className="principal novo" disabled={!opcoes.dados} onClick={() => setEditando('novo')}>Novo lançamento</button>
      </header>
      <Mes mes={mes} aoMudar={aoMudarMes} />
      {erro && <p className="erro" role="alert">{erro} <button onClick={() => { opcoes.recarregar(); recarregar() }}>Tentar de novo</button></p>}
      {erroAoPagar && <p className="erro" role="alert">{erroAoPagar}</p>}
      {opcoes.dados && (
        <div className="filtros">
          <input type="search" aria-label="Buscar" placeholder="Buscar" value={filtro.busca} onChange={(e) => setFiltro({ ...filtro, busca: e.target.value })} />
          <select aria-label="Filtrar por conta" value={filtro.conta} onChange={(e) => setFiltro({ ...filtro, conta: e.target.value })}>
            <option value="">Todas as contas</option>
            {opcoes.dados.contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <select aria-label="Filtrar por categoria" value={filtro.categoria} onChange={(e) => setFiltro({ ...filtro, categoria: e.target.value })}>
            <option value="">Todas as categorias</option>
            {(['despesa', 'receita'] as const).map((t) => (
              <optgroup key={t} label={t === 'despesa' ? 'Despesas' : 'Receitas'}>
                {opcoes.dados!.categorias.filter((c) => c.tipo === t).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </optgroup>
            ))}
            <option value={SEM_CATEGORIA}>Sem categoria</option>
          </select>
        </div>
      )}
      {!visiveis && !erro && <p className="carregando">Carregando…</p>}
      {visiveis && visiveis.length > 0 && <Resumo {...resumir(visiveis)} />}
      {visiveis?.length === 0 && (filtrando
        ? <p className="vazio">Nada encontrado neste mês. <button onClick={() => setFiltro(semFiltro)}>Limpar filtros</button></p>
        : <p className="vazio">Nenhum lançamento neste mês. Anote o que entrou e o que saiu para acompanhar o dinheiro.</p>)}
      {visiveis && agruparPorDia(visiveis).map(([dia, doDia]) => (
        <section className="dia" key={dia}>
          <h3>{nomeDoDia(dia)}</h3>
          <ul>
            {doDia.map((i) => (
              <Linha key={i.id} item={i} opcoes={opcoes.dados!} hoje={hoje()} ocupado={ocupado} aoAbrir={setEditando} aoPagar={pagar} />
            ))}
          </ul>
        </section>
      ))}
      {editando && opcoes.dados && (
        <FormularioLancamento
          item={editando === 'novo' ? null : editando}
          opcoes={opcoes.dados}
          aoFechar={() => setEditando(null)}
          aoSalvar={(data) => { setEditando(null); if (data) aoMudarMes(mesDe(data)); recarregar() }}
        />
      )}
    </>
  )
}
