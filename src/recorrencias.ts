import { diaNoMes, hoje, mesDe, somarMeses } from './datas'
import { formatarReais, somar } from './dinheiro'
import type { TipoLancamento } from './lancamentos'
import { supabase } from './supabase'

export type Recorrencia = {
  id: string; tipo: TipoLancamento; descricao: string; valor: number; categoria_id: string | null
  conta_id: string | null; cartao_id: string | null; dia: number; inicio: string; fim: string | null
}

/** Os lançamentos são criados até o fim do mês que vem, para aparecerem nos próximos vencimentos. */
export const ateQuando = () => diaNoMes(somarMeses(mesDe(hoje()), 1), 31)

export async function buscarRecorrencias(): Promise<Recorrencia[]> {
  const { data, error } = await supabase.from('recorrencias')
    .select('id, tipo, descricao, valor, categoria_id, conta_id, cartao_id, dia, inicio, fim').order('dia')
  if (error) throw error
  return data.map((r) => ({ ...r, valor: Number(r.valor) })) as Recorrencia[]
}

/** Cria o que falta das contas que se repetem. Devolve quantos lançamentos nasceram. */
export async function gerarRecorrencias(): Promise<number> {
  const { data, error } = await supabase.rpc('gerar_recorrencias', { p_ate: ateQuando() })
  if (error) throw error
  return data
}

export type Onde = 'mes' | 'frente' | 'tras' | 'todos'
export type Mes = { id: string; data: string; valor: number; pago: boolean; tipo: TipoLancamento; fatura_id: string | null }

/** Todos os meses já lançados de uma conta que se repete. */
export async function buscarMeses(id: string): Promise<Mes[]> {
  const { data, error } = await supabase.from('lancamentos').select('id, data, valor, pago, tipo, fatura_id').eq('recorrencia_id', id).order('data')
  if (error) throw error
  return data.map((m) => ({ ...m, valor: Number(m.valor) })) as Mes[]
}

/** Diz, antes de salvar, o que muda no que já foi pago. Null quando nada pago muda. */
export function avisoDoPassado(meses: Mes[], valor: number, onde: Onde, item?: { id: string; data: string }): string | null {
  const mudam = meses.filter((m) => m.pago && m.valor !== valor && (
    onde === 'todos' || m.id === item?.id || (onde === 'frente' && m.data >= item!.data) || (onde === 'tras' && m.data <= item!.data)))
  if (mudam.length === 0) return null
  const quantos = `${mudam.length} ${mudam.length === 1 ? 'mês já pago muda' : 'meses já pagos mudam'}`
  const nasContas = mudam.filter((m) => !m.fatura_id)
  const efeito = somar(nasContas.map((m) => (m.tipo === 'receita' ? valor - m.valor : m.valor - valor)))
  return [
    `${quantos}.`,
    efeito !== 0 && `O saldo de hoje ${efeito > 0 ? 'aumenta' : 'diminui'} ${formatarReais(Math.abs(efeito))}.`,
    nasContas.length < mudam.length && 'O total das faturas desses meses também muda.',
  ].filter(Boolean).join(' ')
}

/** O dia deste mês ou, se já passou, o do mês que vem. Null quando a repetição acabou. */
export function proximaData({ dia, inicio, fim }: Pick<Recorrencia, 'dia' | 'inicio' | 'fim'>, agora = hoje()): string | null {
  const mes = [mesDe(agora), mesDe(inicio)].sort()[1]
  const data = diaNoMes(mes, dia) >= agora ? diaNoMes(mes, dia) : diaNoMes(somarMeses(mes, 1), dia)
  return fim && data > fim ? null : data
}
