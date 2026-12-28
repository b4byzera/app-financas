import { useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { avisar, dadosMudaram } from '../avisos'
import type { Fatura } from '../cartoes'
import { diaCurto, diaDaSemana, diasDoMes, hoje, mesDe, mesNaFrase, nomeCurtoDoMes, numeroDoDia, somarMeses } from '../datas'
import { formatarReais, letrasDe, somar } from '../dinheiro'
import { buscarParcelas, type Parcela } from '../emprestimos'
import { Icone } from '../Icone'
import { Janela } from '../Janela'
import { buscarMes, buscarOpcoes, buscarPendentes, gastosPorCategoria, marcarPago, resumir, type Item, type Opcoes } from '../lancamentos'
import { montarFatias } from '../pizza'
import { explicarErro, supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { Calendario } from './Calendario'
import { JanelaFatura } from './JanelaFatura'
import { FormularioEmprestimo, PagarParcela } from './FormularioEmprestimo'
import { FormularioLancamento } from './FormularioLancamento'
import { Card, comSinal, focarTitulo, Folha, Mes, retrato, venceEm, type Vencimento } from './partes'
import { Pizza } from './Pizza'

const telaLarga = matchMedia('(min-width: 1000px)')
const useTelaLarga = () => useSyncExternalStore(
  (avisa) => { telaLarga.addEventListener('change', avisa); return () => telaLarga.removeEventListener('change', avisa) },
  () => telaLarga.matches,
)

async function buscarGeral() {
  // Até o fim do mês que vem, o mesmo alcance das contas que se repetem
  const ate = diasDoMes(somarMeses(mesDe(hoje()), 1)).dias.at(-1)!
  const [opcoes, lancamentos, parcelas, atual, saldos] = await Promise.all([
    buscarOpcoes(), buscarPendentes(ate), buscarParcelas(), buscarMes(mesDe(hoje())),
    supabase.from('saldos_contas').select('conta_id, saldo'),
  ])
  if (saldos.error) throw saldos.error
  const porConta = new Map(saldos.data.map((s) => [s.conta_id, Number(s.saldo)]))
  const bancos = opcoes.contas.filter((c) => !c.arquivada).map((c) => ({ ...c, saldo: porConta.get(c.id) ?? 0 }))
  const vencimentos: Vencimento[] = [
    ...lancamentos,
    ...parcelas.filter((p) => !p.pago_em && p.vence_em <= ate),
    ...opcoes.faturas.filter((f) => f.em_aberto > 0 && f.vence_em <= ate),
  ].sort((a, b) => venceEm(a).localeCompare(venceEm(b)))
  // No calendário, a parcela ou fatura já paga continua no dia dela, com um sinal de feito
  const pagas = [...parcelas.filter((p) => p.pago_em), ...opcoes.faturas.filter((f) => f.total > 0 && f.em_aberto <= 0)]
  return { opcoes, vencimentos, parcelas, pagas, atual, bancos }
}

/** Junta listas que podem trazer o mesmo item, sem repetir. */
const juntar = <T extends { id: string }>(...listas: T[][]) => [...new Map(listas.flat().map((i) => [i.id, i])).values()]

const porDia = (itens: Vencimento[]) => {
  const dias = new Map<string, Vencimento[]>()
  for (const v of itens) dias.set(venceEm(v), [...(dias.get(venceEm(v)) ?? []), v])
  return [...dias]
}

type Props = { mes: string; aoMudarMes: (mes: string) => void; aoCriar: () => void }

export function Inicio({ mes, aoMudarMes, aoCriar }: Props) {
  const larga = useTelaLarga()
  const geral = useCarregar(buscarGeral, 'geral')
  const doMes = useCarregar(() => buscarMes(mes), mes)
  const [editando, setEditando] = useState<Item | Parcela | Fatura | null>(null)
  const [pagando, setPagando] = useState<Parcela | null>(null)
  // No computador há sempre um dia aberto ao lado; no celular ele abre por cima
  const [dia, setDia] = useState<string | null>(null)
  const [erroAoPagar, setErroAoPagar] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const erro = geral.erro || doMes.erro
  const recarregar = () => { geral.recarregar(); doMes.recarregar() }
  const fechar = () => { setEditando(null); setPagando(null) }
  const salvou = () => { fechar(); recarregar() }
  const abrir = (i: Item | Parcela | Fatura) => { if (!larga) setDia(null); setEditando(i) }

  async function pagar(v: Vencimento) {
    if (!larga) setDia(null)
    if (v.especie === 'parcela') return setPagando(v)
    if (v.especie === 'fatura') return setEditando(v)
    focarTitulo()
    setOcupado(true)
    try {
      await marcarPago(v.id)
      setErroAoPagar('')
      recarregar()
      avisar({
        texto: `${v.descricao}: ${v.tipo === 'receita' ? 'recebido' : 'pago'}, ${formatarReais(v.valor)}`,
        desfazer: async () => { await marcarPago(v.id, false); dadosMudaram() },
      })
    } catch (falha) { setErroAoPagar(explicarErro(falha as Error)) }
    setOcupado(false)
  }

  const g = geral.dados
  const agora = hoje()
  const avisos = (
    <>
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {erroAoPagar && <p className="erro" role="alert">{erroAoPagar}</p>}
    </>
  )
  if (!g) return <><h1 className="sr" tabIndex={-1}>Início</h1>{avisos}{!erro && <p className="carregando">Carregando…</p>}</>

  const nomeDoMes = nomeCurtoDoMes(mesDe(agora))
  const resumo = doMes.dados && resumir(doMes.dados)
  const fatias = doMes.dados ? montarFatias(resumo!.entrou, gastosPorCategoria(doMes.dados, 'todos'), g.opcoes.categorias) : []
  // O mês escolhido pode ir além dos próximos vencimentos
  const vencimentos = juntar<Vencimento>(
    g.vencimentos,
    (doMes.dados ?? []).filter((i) => i.especie === 'lancamento').filter((l) => !l.pago),
    g.parcelas.filter((p) => !p.pago_em && mesDe(p.vence_em) === mes),
    g.opcoes.faturas.filter((f) => f.em_aberto > 0 && mesDe(f.vence_em) === mes),
  ).sort((a, b) => venceEm(a).localeCompare(venceEm(b)))
  const registrados = juntar<Item | Parcela | Fatura>(g.atual, doMes.dados ?? [], g.pagas)
  const faltaPagar = somar(vencimentos.filter((v) => mesDe(venceEm(v)) === mes && !retrato(v, g.opcoes).entra).map((v) => v.valor))
  const mudarMes = (novo: string) => { setDia(null); aoMudarMes(novo) }
  const total = formatarReais(somar(g.bancos.map((b) => b.saldo)))
  const folhaDoDia = (d: string) => (
    <FolhaDoDia dia={d} opcoes={g.opcoes} vencimentos={vencimentos} atual={registrados} ocupado={ocupado}
      aoAbrir={abrir} aoPagar={pagar} aoFechar={larga ? undefined : () => setDia(null)} aoVoltar={larga && d !== agora ? () => { flushSync(() => mudarMes(mesDe(agora))); document.querySelector<HTMLElement>('.casa.azul')?.focus() } : undefined} />
  )
  const proximos = (
    <section className="secao">
      <h2>Próximos vencimentos</h2>
      {g.vencimentos.length === 0 && <p className="vazio">Nada para pagar ou receber até o fim de {mesNaFrase(somarMeses(mesDe(agora), 1))}.</p>}
      <div className="folhas">
        {porDia(g.vencimentos).map(([d, itens]) => (
          <Folha key={d} dia={d} hoje={agora} comMes>
            {itens.map((v) => <Card key={v.id} item={v} opcoes={g.opcoes} hoje={agora} ocupado={ocupado} aoAbrir={abrir} aoPagar={pagar} />)}
          </Folha>
        ))}
      </div>
    </section>
  )

  return (
    <>
      <div className="inicio">
        <div>
          <header className="capa azul">
            <h1 tabIndex={-1}><span className="sr">Início, </span>{nomeDoMes} <small>{diaDaSemana(agora)}</small></h1>
            <span className="gigante" aria-label={`Dia ${numeroDoDia(agora)}`}>{numeroDoDia(agora)}</span>
            <p className="saldo">{g.bancos.length > 1 ? 'Soma das contas' : 'Saldo'} <strong className="num" style={letrasDe(total)}>{total}</strong></p>
            {g.bancos.length > 1 && (
              <dl className="fluxo bancos" aria-label="Saldo de cada conta">
                {g.bancos.map((b) => (
                  <div key={b.id}><dt>{b.nome}</dt><dd className="num" style={letrasDe(formatarReais(b.saldo))}>{formatarReais(b.saldo)}</dd></div>
                ))}
              </dl>
            )}
          </header>
          {avisos}
          {g.opcoes.contas.length === 0 && (
            <p className="vazio">Comece cadastrando uma conta com o saldo de hoje. <a className="botao" href="#contas">Ir para Contas</a></p>
          )}
          <section aria-label="Calendário de vencimentos">
            <Mes mes={mes} aoMudar={mudarMes}>
              <small>{!doMes.dados ? 'Carregando…' : faltaPagar > 0 ? <>Falta pagar <strong>{formatarReais(faltaPagar)}</strong></> : 'Nada a pagar'}</small>
            </Mes>
            <Calendario mes={mes} hoje={agora} vencimentos={vencimentos} pagas={g.pagas} opcoes={g.opcoes} escolhido={larga ? dia ?? agora : null} aoEscolher={setDia} />
          </section>
          <section className="secao" aria-label="Entradas e saídas do mês">
            <h2>Entradas e saídas de {mesNaFrase(mes)}</h2>
            {fatias.length > 0 && (
              <dl className="fluxo">
                <div className="entrou"><dt>Entradas</dt><dd className="num" style={letrasDe(comSinal(true, resumo!.entrou))}>{comSinal(true, resumo!.entrou)}</dd></div>
                <div><dt>Saídas</dt><dd className="num" style={letrasDe(comSinal(false, resumo!.saiu))}>{comSinal(false, resumo!.saiu)}</dd></div>
              </dl>
            )}
            {fatias.length > 0 && <Pizza sobrou={resumo!.sobrou} fatias={fatias} />}
            {doMes.dados && fatias.length === 0 && (
              <div className="vazio">
                <p>Nenhuma entrada ou saída neste mês. Registre uma entrada ou saída para ver o gráfico.</p>
                <button className="principal" onClick={aoCriar}>Novo lançamento</button>
              </div>
            )}
          </section>
        </div>
        <div className="lado">
          {larga && <section className="dia-aberto azul" aria-live="polite" key={dia}>{folhaDoDia(dia ?? agora)}</section>}
          {proximos}
        </div>
      </div>
      {!larga && dia && <Janela titulo={`Dia ${diaCurto(dia)}`} capa aoFechar={() => setDia(null)}><div className="dia-aberto azul">{folhaDoDia(dia)}</div></Janela>}
      {editando && (editando.especie === 'parcela'
        ? <FormularioEmprestimo id={editando.emprestimo_id} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} />
        : editando.especie === 'fatura'
          ? <JanelaFatura fatura={editando} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} aoAbrir={setEditando} />
          : <FormularioLancamento item={editando} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} />)}
      {pagando && <PagarParcela parcela={pagando} opcoes={g.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
    </>
  )
}

function FolhaDoDia({ dia, opcoes, vencimentos, atual, ocupado, aoAbrir, aoPagar, aoFechar, aoVoltar }: {
  dia: string; opcoes: Opcoes; vencimentos: Vencimento[]; atual: (Item | Parcela | Fatura)[]; ocupado: boolean
  aoAbrir: (i: Item | Parcela | Fatura) => void; aoPagar: (v: Vencimento) => void; aoFechar?: () => void; aoVoltar?: () => void
}) {
  const vencem = vencimentos.filter((v) => venceEm(v) === dia)
  const feitos = atual.filter((i) => venceEm(i) === dia && (i.especie !== 'lancamento' || i.pago))
  const proximo = vencimentos.find((v) => venceEm(v) > dia)
  return (
    <>
      <div className="dia-topo">
        <h2>{nomeCurtoDoMes(mesDe(dia))}</h2>
        {aoVoltar && <button className="pagar" onClick={aoVoltar}>Ver hoje</button>}
        {aoFechar && <button className="redondo" aria-label="Fechar" onClick={aoFechar}><Icone nome="fechar" /></button>}
      </div>
      <p className="gigante">{numeroDoDia(dia)}</p>
      <p className="dia-semana">{diaDaSemana(dia)}</p>
      {vencem.length > 0
        ? <ul>{vencem.map((v) => <Card key={v.id} item={v} opcoes={opcoes} hoje={hoje()} ocupado={ocupado} aoAbrir={aoAbrir} aoPagar={aoPagar} />)}</ul>
        : (
          <p>
            Nada vence {dia === hoje() ? 'hoje' : 'neste dia'}.
            {proximo && ` O próximo é em ${diaCurto(venceEm(proximo))}: ${retrato(proximo, opcoes).titulo}.`}
          </p>
        )}
      {feitos.length > 0 && (
        <>
          <h3>Já registrado neste dia</h3>
          <ul>{feitos.map((i) => <Card key={i.id} item={i} opcoes={opcoes} hoje={hoje()} aoAbrir={aoAbrir} />)}</ul>
        </>
      )}
    </>
  )
}
