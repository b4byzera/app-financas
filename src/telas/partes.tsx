import type { ReactNode } from 'react'
import type { Fatura } from '../cartoes'
import { diaCurto, diaDaSemana, diasEntre, hoje, mesAbreviado, mesNaFrase, nomeCurtoDoMes, numeroDoDia, somarMeses } from '../datas'
import { pintar, TOM_DIVIDA, TOM_ENTRADA, TOM_NEUTRO, tomDoLancamento } from '../cores'
import { formatarReais, letrasDe } from '../dinheiro'
import type { Parcela } from '../emprestimos'
import { Icone, iconeDaCategoria, type NomeIcone } from '../Icone'
import { formaDe, nomesDasFormas } from '../formas'
import type { Item, Lancamento, Opcoes } from '../lancamentos'

export function Topo({ titulo, voltar, children }: { titulo: string; voltar?: boolean; children?: ReactNode }) {
  return (
    <header className="topo">
      {voltar && <a className="redondo" href="#ajustes" aria-label="Voltar para Mais"><Icone nome="voltar" /></a>}
      <h1 tabIndex={-1}>{titulo}</h1>
      {children}
    </header>
  )
}

export function Mes({ mes, aoMudar, children }: { mes: string; aoMudar: (mes: string) => void; children?: ReactNode }) {
  return (
    <div className="mes azul">
      <button aria-label="Mês anterior" onClick={() => aoMudar(somarMeses(mes, -1))}><Icone nome="voltar" /></button>
      <div aria-live="polite"><h2>{nomeCurtoDoMes(mes)}</h2>{children}</div>
      <button aria-label="Próximo mês" onClick={() => aoMudar(somarMeses(mes, 1))}><Icone nome="avancar" /></button>
    </div>
  )
}

/** Quando o botão usado some da tela, o foco do teclado vai para o título em vez de se perder. */
export const focarTitulo = () => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })

export const comSinal = (entra: boolean, valor: number) => (entra ? '+' : '−') + formatarReais(valor)

export type Vencimento = Lancamento | Parcela | Fatura
export const venceEm = (v: Item | Parcela | Fatura) => ('vence_em' in v ? v.vence_em : v.data)

/** Como um lançamento, transferência, parcela ou fatura aparece em cards e no calendário. */
export function retrato(item: Item | Parcela | Fatura, opcoes: Opcoes) {
  if (item.especie === 'transferencia') {
    const conta = (id: string) => opcoes.contas.find((c) => c.id === id)?.nome ?? ''
    return {
      tom: TOM_NEUTRO, icone: 'transferencia' as NomeIcone, titulo: 'Transferência', valor: formatarReais(item.valor),
      detalhe: `De ${conta(item.conta_origem_id)} para ${conta(item.conta_destino_id)}`, entra: false, pago: true,
    }
  }
  if (item.especie === 'parcela') {
    const entra = item.sentido === 'emprestei'
    return {
      tom: entra ? TOM_ENTRADA : TOM_DIVIDA, icone: 'pessoa' as NomeIcone, titulo: item.pessoa, valor: comSinal(entra, item.valor),
      detalhe: (entra ? 'Deve a você' : 'Você deve') + (item.total > 1 ? `, parcela ${item.numero} de ${item.total}` : ''),
      entra, pago: item.pago_em !== null,
    }
  }
  if (item.especie === 'fatura') {
    const paga = item.em_aberto <= 0
    return {
      tom: TOM_DIVIDA, icone: 'cartao' as NomeIcone, titulo: item.cartao, valor: comSinal(false, item.valor),
      detalhe: `Fatura de ${mesNaFrase(item.mes)}, ${paga ? 'paga' : item.fecha_em > hoje() ? `fecha em ${diaCurto(item.fecha_em)}` : 'fechada'}`,
      entra: false, pago: paga,
    }
  }
  const categoria = opcoes.categorias.find((c) => c.id === item.categoria_id)
  const entra = item.tipo === 'receita'
  const nome = categoria?.nome ?? 'Sem categoria'
  // A categoria está sempre escrita. Se ela já é o título, a segunda linha diz se é entrada ou saída
  const resto = [nome, item.comercio].filter((t) => t && t !== item.descricao)
  const cartao = item.fatura_id && opcoes.faturas.find((f) => f.id === item.fatura_id)?.cartao
  const forma = formaDe(item, opcoes.contas)
  return {
    tom: tomDoLancamento(item.tipo, categoria?.cor), icone: iconeDaCategoria(nome, entra), titulo: item.descricao,
    detalhe: [...(resto.length ? resto : [entra ? 'Entrada' : 'Saída']), cartao || (forma && nomesDasFormas[forma]), item.parcelas && `${item.parcela} de ${item.parcelas}`, !item.pago && (entra ? 'a receber' : 'a pagar')].filter(Boolean).join(', '),
    valor: comSinal(entra, item.valor), entra, pago: item.pago,
  }
}

export function Card<T extends Item | Parcela | Fatura>({ item, opcoes, hoje, ocupado, aoAbrir, aoPagar }: {
  item: T; opcoes: Opcoes; hoje: string; ocupado?: boolean; aoAbrir: (i: T) => void; aoPagar?: (i: T) => void
}) {
  const { tom, icone, titulo, detalhe, valor, entra, pago } = retrato(item, opcoes)
  const atraso = pago ? 0 : diasEntre(venceEm(item), hoje)
  return (
    <li className={tom === TOM_DIVIDA ? 'card escuro' : 'card'} style={pintar(tom)}>
      <button className="abre" style={letrasDe(valor)} onClick={() => aoAbrir(item)}>
        <span className="selo"><Icone nome={icone} /></span>
        <span className="texto">
          <span className="titulo">{titulo}</span>
          <span>{detalhe}</span>
          {atraso > 0 && <strong className="atraso"><Icone nome="alerta" tamanho={16} />Atrasado há {atraso} {atraso === 1 ? 'dia' : 'dias'}</strong>}
          <span className="num">{valor}</span>
        </span>
      </button>
      {!pago && aoPagar && (
        <button className="pagar" disabled={ocupado} onClick={() => aoPagar(item)}>
          {item.especie === 'fatura' ? 'Pagar' : entra ? 'Já recebi' : 'Já paguei'}<span className="sr"> {titulo}</span>
        </button>
      )}
    </li>
  )
}

/** Um dia da folhinha: o número grande de um lado e os cards do outro. */
export function Folha({ dia, hoje, comMes, children }: { dia: string; hoje: string; comMes?: boolean; children: ReactNode }) {
  return (
    <section className={dia === hoje ? 'folha azul' : 'folha'}>
      <h3><span className="num">{numeroDoDia(dia)}</span>{comMes ? mesAbreviado(dia) : dia === hoje ? 'Hoje' : diaDaSemana(dia).replace('-feira', '')}</h3>
      <ul>{children}</ul>
    </section>
  )
}
