import type { Cartao, Fatura } from './cartoes'
import { somar } from './dinheiro'
import { mesDe, somarMeses } from './datas'
import type { FormaGravada } from './formas'
import { supabase } from './supabase'

export type TipoLancamento = 'despesa' | 'receita'
export type Lancamento = {
  especie: 'lancamento'; id: string; tipo: TipoLancamento; descricao: string; valor: number; data: string
  pago: boolean; categoria_id: string | null; conta_id: string | null; comercio: string | null; observacao: string | null
  /** No lugar da conta, quando é compra no cartão. */
  fatura_id: string | null; compra_parcelada_id: string | null; parcela: number | null; parcelas?: number
  recorrencia_id: string | null; forma: FormaGravada | null; criado_em: string
}
export type Transferencia = {
  especie: 'transferencia'; id: string; conta_origem_id: string; conta_destino_id: string
  valor: number; data: string; criado_em: string
}
export type Item = Lancamento | Transferencia
export type Opcao = { id: string; nome: string; arquivada: boolean }
export type TipoConta = 'corrente' | 'poupanca' | 'dinheiro' | 'investimento'
export type OpcaoConta = Opcao & { tipo: TipoConta }
export type OpcaoCategoria = Opcao & { tipo: TipoLancamento; cor: string | null }
export type Opcoes = { contas: OpcaoConta[]; categorias: OpcaoCategoria[]; cartoes: Cartao[]; faturas: Fatura[] }
export type Filtro = { busca: string; tipo?: TipoLancamento | ''; conta: string; categoria: string }

export const SEM_CATEGORIA = 'nenhuma'

const CAMPOS = 'id, tipo, descricao, valor, data, pago, categoria_id, conta_id, comercio, observacao, fatura_id, compra_parcelada_id, parcela, recorrencia_id, forma, criado_em'

/** Converte as linhas do banco e completa o "2 de 10" das compras parceladas. */
async function comoLancamentos(linhas: object[]): Promise<Lancamento[]> {
  const itens = linhas.map((l) => ({ ...l, valor: Number((l as Lancamento).valor), especie: 'lancamento' }) as Lancamento)
  if (!itens.some((l) => l.compra_parcelada_id)) return itens
  const { data, error } = await supabase.from('compras_parceladas').select('id, parcelas').order('criado_em', { ascending: false })
  if (error) throw error
  const parcelas = new Map(data.map((c) => [c.id, c.parcelas as number]))
  return itens.map((l) => (l.compra_parcelada_id ? { ...l, parcelas: parcelas.get(l.compra_parcelada_id) } : l))
}

export async function buscarOpcoes(): Promise<Opcoes> {
  const [contas, categorias, cartoes, faturas] = await Promise.all([
    supabase.from('contas').select('id, nome, tipo, arquivada').order('nome'),
    supabase.from('categorias').select('id, nome, tipo, cor, arquivada').order('nome'),
    supabase.from('cartoes').select('id, nome, limite, dia_fechamento, dia_vencimento, arquivado').order('nome'),
    supabase.from('totais_faturas').select('fatura_id, cartao_id, mes, fecha_em, vence_em, total, pago, em_aberto').order('vence_em'),
  ])
  if (contas.error) throw contas.error
  if (categorias.error) throw categorias.error
  if (cartoes.error) throw cartoes.error
  if (faturas.error) throw faturas.error
  const nomes = new Map(cartoes.data.map((c) => [c.id, c.nome as string]))
  return {
    contas: contas.data as OpcaoConta[],
    categorias: categorias.data as OpcaoCategoria[],
    cartoes: cartoes.data.map((c) => ({ ...c, limite: c.limite === null ? null : Number(c.limite) })) as Cartao[],
    faturas: faturas.data.map((f): Fatura => {
      const [total, pago, em_aberto] = [f.total, f.pago, f.em_aberto].map(Number)
      return {
        especie: 'fatura', id: f.fatura_id, cartao_id: f.cartao_id, cartao: nomes.get(f.cartao_id) ?? '', mes: mesDe(f.mes),
        fecha_em: f.fecha_em, vence_em: f.vence_em, total, pago, em_aberto, valor: em_aberto > 0 ? em_aberto : total,
      }
    }),
  }
}

/** Lançamentos e transferências do mês, do mais recente para o mais antigo. */
export async function buscarMes(mes: string): Promise<Item[]> {
  const inicio = `${mes}-01`
  const fim = `${somarMeses(mes, 1)}-01`
  const [lancamentos, transferencias] = await Promise.all([
    supabase.from('lancamentos').select(CAMPOS).gte('data', inicio).lt('data', fim),
    supabase.from('transferencias').select('id, conta_origem_id, conta_destino_id, valor, data, criado_em')
      .gte('data', inicio).lt('data', fim),
  ])
  if (lancamentos.error) throw lancamentos.error
  if (transferencias.error) throw transferencias.error
  return [
    ...await comoLancamentos(lancamentos.data),
    ...transferencias.data.map((t) => ({ ...t, valor: Number(t.valor), especie: 'transferencia' }) as Transferencia),
  ].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em))
}

/** Tudo o que está pendente até a data, com os atrasados primeiro. */
export async function buscarPendentes(ate: string): Promise<Lancamento[]> {
  const { data, error } = await supabase.from('lancamentos').select(CAMPOS)
    .eq('pago', false).lte('data', ate).order('data')
  if (error) throw error
  return comoLancamentos(data)
}

export async function buscarDaFatura(fatura_id: string) {
  const [compras, pagamentos] = await Promise.all([
    supabase.from('lancamentos').select(CAMPOS).eq('fatura_id', fatura_id).order('data', { ascending: false }),
    supabase.from('pagamentos_fatura').select('id, conta_id, valor, data').eq('fatura_id', fatura_id).order('data'),
  ])
  if (compras.error) throw compras.error
  if (pagamentos.error) throw pagamentos.error
  return {
    compras: await comoLancamentos(compras.data),
    pagamentos: pagamentos.data.map((p) => ({ ...p, valor: Number(p.valor) })) as { id: string; conta_id: string; valor: number; data: string }[],
  }
}

export async function marcarPago(id: string, pago = true) {
  const { error } = await supabase.from('lancamentos').update({ pago }).eq('id', id)
  if (error) throw error
}

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function filtrar(itens: Item[], { busca, tipo, conta, categoria }: Filtro, { contas, categorias, cartoes, faturas }: Opcoes) {
  const cartaoDa = new Map(faturas.map((f) => [f.id, f.cartao_id]))
  const origem = (l: Lancamento) => l.conta_id ?? cartaoDa.get(l.fatura_id ?? '') ?? null
  const nomes = new Map([...contas, ...categorias, ...cartoes].map((o) => [o.id, o.nome]))
  const nome = (id: string | null) => (id && nomes.get(id)) ?? ''
  const procurado = simples(busca.trim())
  return itens.filter((i) => {
    const doItem = i.especie === 'lancamento' ? [origem(i)] : [i.conta_origem_id, i.conta_destino_id]
    if (tipo && (i.especie !== 'lancamento' || i.tipo !== tipo)) return false
    if (conta && !doItem.includes(conta)) return false
    if (categoria && (i.especie !== 'lancamento' || (i.categoria_id ?? SEM_CATEGORIA) !== categoria)) return false
    const texto = i.especie === 'lancamento'
      ? [i.descricao, i.comercio ?? '', i.observacao ?? '', nome(i.categoria_id), nome(origem(i))]
      : ['Transferência', ...doItem.map(nome)]
    return simples(texto.join(' ')).includes(procurado)
  })
}

/** Somas do mês, com o que ainda falta pagar ou receber. A compra no cartão conta no dia dela, e o pagamento da fatura não conta de novo. */
export function resumir(itens: Item[]) {
  const lancamentos = itens.filter((i) => i.especie === 'lancamento')
  const total = (tipo: TipoLancamento) => somar(lancamentos.filter((l) => l.tipo === tipo).map((l) => l.valor))
  const entrou = total('receita')
  const saiu = total('despesa')
  return { entrou, saiu, sobrou: somar([entrou, -saiu]) }
}

/** Despesas somadas por categoria, da maior para a menor. A chave null é "sem categoria". */
export function gastosPorCategoria(itens: Item[], quais: 'pagos' | 'todos' = 'pagos') {
  const grupos = new Map<string | null, number[]>()
  for (const i of itens) {
    if (i.especie !== 'lancamento' || i.tipo !== 'despesa' || (quais === 'pagos' && !i.pago)) continue
    grupos.set(i.categoria_id, [...(grupos.get(i.categoria_id) ?? []), i.valor])
  }
  return [...grupos].map(([categoria_id, valores]) => ({ categoria_id, total: somar(valores) }))
    .sort((a, b) => b.total - a.total)
}

export function agruparPorDia(itens: Item[]) {
  const dias = new Map<string, Item[]>()
  for (const i of itens) dias.set(i.data, [...(dias.get(i.data) ?? []), i])
  return [...dias]
}
