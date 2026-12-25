import { useState } from 'react'
import { corDoLancamento, COR_EMPRESTIMO, VERDE_ENTRADA } from '../cores'
import { hoje, mesDe, nomeDoDia, somarDias } from '../datas'
import { formatarReais, somar } from '../dinheiro'
import { buscarParcelasAbertas, type Parcela } from '../emprestimos'
import { buscarMes, buscarOpcoes, buscarPendentes, gastosPorCategoria, marcarPago, resumir, type Item, type Lancamento } from '../lancamentos'
import { montarFatias } from '../pizza'
import { explicarErro, supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { Calendario } from './Calendario'
import { FormularioEmprestimo, PagarParcela } from './FormularioEmprestimo'
import { FormularioLancamento } from './FormularioLancamento'
import { Linha, Mes } from './partes'
import { LinhaParcela } from './LinhaParcela'
import { Pizza } from './Pizza'

const venceEm = (v: Lancamento | Parcela) => (v.especie === 'parcela' ? v.vence_em : v.data)

async function buscarGeral() {
  // 30 dias à frente sempre alcançam o fim do mês atual, que o calendário mostra inteiro
  const ate = somarDias(hoje(), 30)
  const [opcoes, lancamentos, parcelas, saldos] = await Promise.all([
    buscarOpcoes(), buscarPendentes(ate), buscarParcelasAbertas(ate),
    supabase.from('saldos_contas').select('conta_id, saldo'),
  ])
  if (saldos.error) throw saldos.error
  const ativas = new Set(opcoes.contas.filter((c) => !c.arquivada).map((c) => c.id))
  const total = somar(saldos.data.filter((s) => ativas.has(s.conta_id)).map((s) => Number(s.saldo)))
  const vencimentos = [...lancamentos, ...parcelas].sort((a, b) => venceEm(a).localeCompare(venceEm(b)))
  return { opcoes, vencimentos, total }
}

export function Inicio({ mes, aoMudarMes }: { mes: string; aoMudarMes: (mes: string) => void }) {
  const geral = useCarregar(buscarGeral, 'geral')
  const doMes = useCarregar(() => buscarMes(mes), mes)
  const [editando, setEditando] = useState<Item | Parcela | 'novo' | null>(null)
  const [pagando, setPagando] = useState<Parcela | null>(null)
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
  const corDe = (v: Lancamento | Parcela) => v.especie === 'parcela'
    ? v.sentido === 'pedi' ? COR_EMPRESTIMO : VERDE_ENTRADA
    : corDoLancamento(v.tipo, g?.opcoes.categorias.find((c) => c.id === v.categoria_id)?.cor)
  const marcas = g?.vencimentos.map((v) => ({ dia: venceEm(v), cor: corDe(v) ?? '#66757F', atrasado: venceEm(v) < hoje() })) ?? []
  // Se o último vencimento do dia foi pago, a lista volta a mostrar todos
  const filtroDia = marcas.some((m) => m.dia === dia) ? dia : null
  const visiveis = g?.vencimentos.filter((v) => !filtroDia || venceEm(v) === filtroDia) ?? []
  const fatias = doMes.dados && g
    ? montarFatias(resumir(doMes.dados).entrou, gastosPorCategoria(doMes.dados), g.opcoes.categorias) : []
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
            <section className="situacao" aria-label="Entradas e saídas do mês">
              <Mes mes={mes} aoMudar={aoMudarMes} />
              {doMes.dados && <Pizza {...resumir(doMes.dados)} fatias={fatias} />}
            </section>
          </div>
          <section className="dia">
              <h2>{filtroDia ? nomeDoDia(filtroDia) : 'Próximos vencimentos'}</h2>
              {filtroDia && <p><button onClick={() => setDia(null)}>Ver todos os vencimentos</button></p>}
              {g.vencimentos.length === 0 && <p>Nada pendente nos próximos 30 dias.</p>}
              <ul>
                {visiveis.map((v) => v.especie === 'parcela'
                  ? <LinhaParcela key={v.id} item={v} hoje={hoje()} aoAbrir={setEditando} aoPagar={setPagando} />
                  : <Linha key={v.id} item={v} opcoes={g.opcoes} hoje={hoje()} comData ocupado={ocupado} aoAbrir={setEditando} aoPagar={pagar} />)}
              </ul>
          </section>
        </div>
      )}
      {editando && g && (editando !== 'novo' && editando.especie === 'parcela'
        ? <FormularioEmprestimo id={editando.emprestimo_id} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} />
        : (
          <FormularioLancamento
            item={editando === 'novo' ? null : editando}
            opcoes={g.opcoes}
            aoFechar={fechar}
            aoSalvar={(data) => { if (data && editando === 'novo') aoMudarMes(mesDe(data)); salvou() }}
          />
        ))}
      {pagando && g && <PagarParcela parcela={pagando} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
    </>
  )
}
