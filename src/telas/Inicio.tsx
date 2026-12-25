import { useState } from 'react'
import { corDoLancamento, COR_EMPRESTIMO, VERDE_ENTRADA } from '../cores'
import { hoje, mesDe, nomeDoDia, somarDias } from '../datas'
import { formatarReais, somar } from '../dinheiro'
import { buscarEmprestimosAbertos, type Emprestimo } from '../emprestimos'
import { buscarMes, buscarOpcoes, buscarPendentes, gastosPorCategoria, marcarPago, resumir, type Item, type Lancamento } from '../lancamentos'
import { explicarErro, supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { Calendario } from './Calendario'
import { FormularioEmprestimo, PagarEmprestimo } from './FormularioEmprestimo'
import { FormularioLancamento } from './FormularioLancamento'
import { Linha, LinhaEmprestimo, Mes, Resumo } from './partes'

const venceEm = (v: Lancamento | Emprestimo) => (v.especie === 'emprestimo' ? v.vence_em : v.data)

async function buscarGeral() {
  // 30 dias à frente sempre alcançam o fim do mês atual, que o calendário mostra inteiro
  const ate = somarDias(hoje(), 30)
  const [opcoes, lancamentos, emprestimos, saldos] = await Promise.all([
    buscarOpcoes(), buscarPendentes(ate), buscarEmprestimosAbertos(ate),
    supabase.from('saldos_contas').select('conta_id, saldo'),
  ])
  if (saldos.error) throw saldos.error
  const ativas = new Set(opcoes.contas.filter((c) => !c.arquivada).map((c) => c.id))
  const total = somar(saldos.data.filter((s) => ativas.has(s.conta_id)).map((s) => Number(s.saldo)))
  const vencimentos = [...lancamentos, ...emprestimos].sort((a, b) => venceEm(a).localeCompare(venceEm(b)))
  return { opcoes, vencimentos, total }
}

export function Inicio({ mes, aoMudarMes }: { mes: string; aoMudarMes: (mes: string) => void }) {
  const geral = useCarregar(buscarGeral, 'geral')
  const doMes = useCarregar(() => buscarMes(mes), mes)
  const [editando, setEditando] = useState<Item | Emprestimo | 'novo' | null>(null)
  const [pagando, setPagando] = useState<Emprestimo | null>(null)
  const [dia, setDia] = useState<string | null>(null)
  const [erroAoPagar, setErroAoPagar] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const erro = geral.erro || doMes.erro
  const recarregar = () => { geral.recarregar(); doMes.recarregar() }
  const fechar = () => { setEditando(null); setPagando(null) }
  const salvou = () => { fechar(); recarregar() }

  async function pagar(id: string) {
    setOcupado(true)
    try { await marcarPago(id); setErroAoPagar(''); recarregar() }
    catch (falha) { setErroAoPagar(explicarErro(falha as Error)) }
    setOcupado(false)
  }

  const g = geral.dados
  const corDe = (v: Lancamento | Emprestimo) => v.especie === 'emprestimo'
    ? v.sentido === 'pedi' ? COR_EMPRESTIMO : VERDE_ENTRADA
    : corDoLancamento(v.tipo, g?.opcoes.categorias.find((c) => c.id === v.categoria_id)?.cor)
  const marcas = g?.vencimentos.map((v) => ({ dia: venceEm(v), cor: corDe(v) ?? '#66757F' })) ?? []
  // Se o último vencimento do dia foi pago, a lista volta a mostrar todos
  const filtroDia = marcas.some((m) => m.dia === dia) ? dia : null
  const visiveis = g?.vencimentos.filter((v) => !filtroDia || venceEm(v) === filtroDia) ?? []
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
        : <p className="total"><span>Você tem</span><strong>{formatarReais(g.total)}</strong><a href="#contas">Ver contas</a></p>)}
      {g && (
        <div className="grupos">
          <div>
            <Calendario hoje={hoje()} marcas={marcas} escolhido={filtroDia} aoEscolher={setDia} />
            <section className="dia">
              <h2>{filtroDia ? nomeDoDia(filtroDia) : 'Próximos vencimentos'}</h2>
              {filtroDia && <p><button onClick={() => setDia(null)}>Ver todos os vencimentos</button></p>}
              {g.vencimentos.length === 0 && <p>Nada pendente nos próximos 30 dias.</p>}
              <ul>
                {visiveis.map((v) => v.especie === 'emprestimo'
                  ? <LinhaEmprestimo key={v.id} item={v} hoje={hoje()} aoAbrir={setEditando} aoPagar={setPagando} />
                  : <Linha key={v.id} item={v} opcoes={g.opcoes} hoje={hoje()} comData ocupado={ocupado} aoAbrir={setEditando} aoPagar={pagar} />)}
              </ul>
            </section>
          </div>
          <section>
            <h2>Resumo do mês</h2>
            <Mes mes={mes} aoMudar={aoMudarMes} />
            {doMes.dados && <Resumo {...resumir(doMes.dados)} />}
            <h3>Para onde foi o dinheiro</h3>
            {doMes.dados && gastos.length === 0 && <p>Nenhuma despesa paga neste mês.</p>}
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
        </div>
      )}
      {editando && g && (editando !== 'novo' && editando.especie === 'emprestimo'
        ? <FormularioEmprestimo emprestimo={editando} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} />
        : (
          <FormularioLancamento
            item={editando === 'novo' ? null : editando}
            opcoes={g.opcoes}
            aoFechar={fechar}
            aoSalvar={(data) => { if (data && editando === 'novo') aoMudarMes(mesDe(data)); salvou() }}
          />
        ))}
      {pagando && g && <PagarEmprestimo emprestimo={pagando} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
    </>
  )
}
