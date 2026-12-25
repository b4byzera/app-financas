import { somar } from './dinheiro'
import { somarMeses } from './datas'
import { supabase } from './supabase'

export type TipoLancamento = 'despesa' | 'receita'
export type Lancamento = {
  especie: 'lancamento'; id: string; tipo: TipoLancamento; descricao: string; valor: number; data: string
  pago: boolean; categoria_id: string | null; conta_id: string | null; comercio: string | null; observacao: string | null
  criado_em: string
}
export type Transferencia = {
  especie: 'transferencia'; id: string; conta_origem_id: string; conta_destino_id: string
  valor: number; data: string; criado_em: string
}
export type Item = Lancamento | Transferencia
export type Opcao = { id: string; nome: string; arquivada: boolean }
export type OpcaoCategoria = Opcao & { tipo: TipoLancamento; cor: string | null }
export type Opcoes = { contas: Opcao[]; categorias: OpcaoCategoria[] }
export type Filtro = { busca: string; tipo?: TipoLancamento | ''; conta: string; categoria: string }

export const SEM_CATEGORIA = 'nenhuma'

const CAMPOS = 'id, tipo, descricao, valor, data, pago, categoria_id, conta_id, comercio, observacao, criado_em'
const comoLancamento = (l: object) =>
  ({ ...l, valor: Number((l as Lancamento).valor), especie: 'lancamento' }) as Lancamento

export async function buscarOpcoes(): Promise<Opcoes> {
  const [contas, categorias] = await Promise.all([
    supabase.from('contas').select('id, nome, arquivada').order('nome'),
    supabase.from('categorias').select('id, nome, tipo, cor, arquivada').order('nome'),
  ])
  if (contas.error) throw contas.error
  if (categorias.error) throw categorias.error
  return { contas: contas.data, categorias: categorias.data as OpcaoCategoria[] }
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
    ...lancamentos.data.map(comoLancamento),
    ...transferencias.data.map((t) => ({ ...t, valor: Number(t.valor), especie: 'transferencia' }) as Transferencia),
  ].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em))
}

/** Tudo o que está pendente até a data, com os atrasados primeiro. */
export async function buscarPendentes(ate: string): Promise<Lancamento[]> {
  const { data, error } = await supabase.from('lancamentos').select(CAMPOS)
    .eq('pago', false).lte('data', ate).order('data')
  if (error) throw error
  return data.map(comoLancamento)
}

export async function marcarPago(id: string, pago = true) {
  const { error } = await supabase.from('lancamentos').update({ pago }).eq('id', id)
  if (error) throw error
}

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function filtrar(itens: Item[], { busca, tipo, conta, categoria }: Filtro, { contas, categorias }: Opcoes) {
  const nomes = new Map([...contas, ...categorias].map((o) => [o.id, o.nome]))
  const nome = (id: string | null) => (id && nomes.get(id)) ?? ''
  const procurado = simples(busca.trim())
  return itens.filter((i) => {
    const doItem = i.especie === 'lancamento' ? [i.conta_id] : [i.conta_origem_id, i.conta_destino_id]
    if (tipo && (i.especie !== 'lancamento' || i.tipo !== tipo)) return false
    if (conta && !doItem.includes(conta)) return false
    if (categoria && (i.especie !== 'lancamento' || (i.categoria_id ?? SEM_CATEGORIA) !== categoria)) return false
    const texto = i.especie === 'lancamento'
      ? [i.descricao, i.comercio ?? '', i.observacao ?? '', nome(i.categoria_id), nome(i.conta_id)]
      : ['Transferência', ...doItem.map(nome)]
    return simples(texto.join(' ')).includes(procurado)
  })
}

/** Somas do que já foi pago ou recebido. Transferência e pendente não entram. */
export function resumir(itens: Item[]) {
  const pagos = itens.filter((i): i is Lancamento => i.especie === 'lancamento' && i.pago)
  const total = (tipo: TipoLancamento) => somar(pagos.filter((l) => l.tipo === tipo).map((l) => l.valor))
  const entrou = total('receita')
  const saiu = total('despesa')
  return { entrou, saiu, sobrou: somar([entrou, -saiu]) }
}

/** Despesas pagas somadas por categoria, da maior para a menor. A chave null é "sem categoria". */
export function gastosPorCategoria(itens: Item[]) {
  const grupos = new Map<string | null, number[]>()
  for (const i of itens) {
    if (i.especie !== 'lancamento' || !i.pago || i.tipo !== 'despesa') continue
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
