import { useState, useSyncExternalStore } from 'react'
import { avisar, dadosMudaram } from '../avisos'
import type { Fatura } from '../cartoes'
import { diaCurto, diaDaSemana, hoje, mesDe, nomeCurtoDoMes, numeroDoDia, somarDias } from '../datas'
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
  // 30 dias à frente sempre alcançam o fim do mês atual, que o calendário mostra inteiro
  const ate = somarDias(hoje(), 30)
  const [opcoes, lancamentos, parcelas, atual, saldos] = await Promise.all([
    buscarOpcoes(), buscarPendentes(ate), buscarParcelas(), buscarMes(mesDe(hoje())),
    supabase.from('saldos_contas').select('conta_id, saldo'),
  ])
  if (saldos.error) throw saldos.error
  const ativas = new Set(opcoes.contas.filter((c) => !c.arquivada).map((c) => c.id))
  const total = somar(saldos.data.filter((s) => ativas.has(s.conta_id)).map((s) => Number(s.saldo)))
  const vencimentos: Vencimento[] = [
    ...lancamentos,
    ...parcelas.filter((p) => !p.pago_em && p.vence_em <= ate),
    ...opcoes.faturas.filter((f) => f.em_aberto > 0 && f.vence_em <= ate),
  ].sort((a, b) => venceEm(a).localeCompare(venceEm(b)))
  // No calendário, a parcela ou fatura já paga continua no dia dela, com um sinal de feito
  const pagas = [...parcelas.filter((p) => p.pago_em), ...opcoes.faturas.filter((f) => f.total > 0 && f.em_aberto <= 0)]
    .filter((v) => mesDe(v.vence_em) === mesDe(hoje()))
  return { opcoes, vencimentos, pagas, atual, total }
}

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
  const { entrou, saiu } = resumir(g.atual)
  const doGrafico = doMes.dados && resumir(doMes.dados)
  const fatias = doMes.dados ? montarFatias(doGrafico!.entrou, gastosPorCategoria(doMes.dados), g.opcoes.categorias) : []
  const faltaPagar = somar(g.vencimentos
    .filter((v) => mesDe(venceEm(v)) === mesDe(agora) && !retrato(v, g.opcoes).entra)
    .map((v) => v.valor))
  const folhaDoDia = (d: string) => (
    <FolhaDoDia dia={d} opcoes={g.opcoes} vencimentos={g.vencimentos} atual={[...g.atual, ...g.pagas]} ocupado={ocupado}
      aoAbrir={abrir} aoPagar={pagar} aoFechar={larga ? undefined : () => setDia(null)} aoVoltar={larga && d !== agora ? () => { setDia(null); document.querySelector<HTMLElement>('.casa.azul')?.focus() } : undefined} />
  )
  const proximos = (
    <section className="secao">
      <h2>Próximos vencimentos</h2>
      {g.vencimentos.length === 0 && <p className="vazio">Nada para pagar ou receber nos próximos 30 dias.</p>}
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
            <p className="saldo">Saldo total <strong className="num" style={letrasDe(formatarReais(g.total))}>{formatarReais(g.total)}</strong></p>
            <dl className="fluxo">
              <div className="entrou"><dt>Entradas</dt><dd className="num" style={letrasDe(comSinal(true, entrou))}>{comSinal(true, entrou)}</dd></div>
              <div><dt>Saídas</dt><dd className="num" style={letrasDe(comSinal(false, saiu))}>{comSinal(false, saiu)}</dd></div>
            </dl>
          </header>
          {avisos}
          {g.opcoes.contas.length === 0 && (
            <p className="vazio">Comece cadastrando uma conta com o saldo de hoje. <a className="botao" href="#contas">Ir para Contas</a></p>
          )}
          <section aria-label="Calendário de vencimentos">
            <div className="faixa azul">
              <h2>{nomeDoMes}</h2>
              <span>{faltaPagar > 0 ? <>Falta pagar <strong>{formatarReais(faltaPagar)}</strong> neste mês</> : 'Nada a pagar neste mês'}</span>
            </div>
            <Calendario hoje={agora} vencimentos={g.vencimentos} pagas={g.pagas} opcoes={g.opcoes} escolhido={larga ? dia ?? agora : null} aoEscolher={setDia} />
          </section>
          <section className="secao" aria-label="Entradas e saídas do mês">
            <Mes mes={mes} aoMudar={aoMudarMes}><small>Entradas e saídas</small></Mes>
            {fatias.length > 0 && <Pizza sobrou={doGrafico!.sobrou} fatias={fatias} />}
            {doMes.dados && fatias.length === 0 && (
              <div className="vazio">
                <p>Nada recebido ou pago neste mês. Registre uma entrada ou saída para ver o gráfico.</p>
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
