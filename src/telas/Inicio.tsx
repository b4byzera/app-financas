import { useState } from 'react'
import { hoje, mesDe, somarDias } from '../datas'
import { formatarReais, somar } from '../dinheiro'
import { buscarMes, buscarOpcoes, buscarPendentes, gastosPorCategoria, marcarPago, resumir, type Item } from '../lancamentos'
import { explicarErro, supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { FormularioLancamento } from './FormularioLancamento'
import { Linha, Mes, Resumo } from './partes'

async function buscarGeral() {
  const [opcoes, pendentes, saldos] = await Promise.all([
    buscarOpcoes(),
    buscarPendentes(somarDias(hoje(), 30)),
    supabase.from('saldos_contas').select('conta_id, saldo'),
  ])
  if (saldos.error) throw saldos.error
  const ativas = new Set(opcoes.contas.filter((c) => !c.arquivada).map((c) => c.id))
  const total = somar(saldos.data.filter((s) => ativas.has(s.conta_id)).map((s) => Number(s.saldo)))
  return { opcoes, pendentes, total }
}

export function Inicio({ mes, aoMudarMes }: { mes: string; aoMudarMes: (mes: string) => void }) {
  const geral = useCarregar(buscarGeral, 'geral')
  const doMes = useCarregar(() => buscarMes(mes), mes)
  const [editando, setEditando] = useState<Item | 'novo' | null>(null)
  const [erroAoPagar, setErroAoPagar] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const erro = geral.erro || doMes.erro
  const recarregar = () => { geral.recarregar(); doMes.recarregar() }

  async function pagar(id: string) {
    setOcupado(true)
    try { await marcarPago(id); setErroAoPagar(''); recarregar() }
    catch (falha) { setErroAoPagar(explicarErro(falha as Error)) }
    setOcupado(false)
  }

  const g = geral.dados
  const gastos = doMes.dados ? gastosPorCategoria(doMes.dados) : []
  return (
    <>
      <header className="topo">
        <h1>Início</h1>
        <button className="principal novo" disabled={!g} onClick={() => setEditando('novo')}>Novo lançamento</button>
      </header>
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {erroAoPagar && <p className="erro" role="alert">{erroAoPagar}</p>}
      {!g && !erro && <p className="carregando">Carregando…</p>}
      {g && (g.opcoes.contas.length === 0
        ? <p className="vazio">Comece cadastrando uma conta com o saldo de hoje. <a href="#contas">Ir para Contas</a></p>
        : <p className="total"><span>Você tem</span><strong>{formatarReais(g.total)}</strong></p>)}
      {g && doMes.dados && (
        <div className="grupos">
          <section>
            <Mes mes={mes} aoMudar={aoMudarMes} />
            <Resumo {...resumir(doMes.dados)} />
            <h3>Para onde foi o dinheiro</h3>
            {gastos.length === 0 && <p>Nenhuma despesa paga neste mês.</p>}
            <ul className="gastos">
              {gastos.map(({ categoria_id, total }) => {
                const c = g.opcoes.categorias.find((x) => x.id === categoria_id)
                return (
                  <li key={categoria_id}>
                    <span>{c?.nome ?? 'Sem categoria'}</span>
                    <span>{formatarReais(total)}</span>
                    <i aria-hidden="true" style={{ width: `${(total / gastos[0].total) * 100}%`, background: c?.cor ?? '#66757F' }} />
                  </li>
                )
              })}
            </ul>
          </section>
          <section className="dia">
            <h2>Próximos vencimentos</h2>
            {g.pendentes.length === 0 && <p>Nada pendente nos próximos 30 dias.</p>}
            <ul>
              {g.pendentes.map((p) => (
                <Linha key={p.id} item={p} opcoes={g.opcoes} hoje={hoje()} comData ocupado={ocupado} aoAbrir={setEditando} aoPagar={pagar} />
              ))}
            </ul>
          </section>
        </div>
      )}
      {editando && g && (
        <FormularioLancamento
          item={editando === 'novo' ? null : editando}
          opcoes={g.opcoes}
          aoFechar={() => setEditando(null)}
          aoSalvar={(data) => { setEditando(null); if (data && editando === 'novo') aoMudarMes(mesDe(data)); recarregar() }}
        />
      )}
    </>
  )
}
