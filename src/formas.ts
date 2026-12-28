import type { Lancamento, Opcoes, TipoLancamento } from './lancamentos'

/** As que ficam gravadas no lançamento. O cartão vem da fatura e o dinheiro, do tipo da conta. */
export type FormaGravada = 'pix' | 'boleto' | 'debito' | 'deposito'
export type Forma = FormaGravada | 'dinheiro' | 'cartao'

export const nomesDasFormas: Record<Forma, string> = {
  pix: 'Pix', boleto: 'Boleto', debito: 'Débito', deposito: 'Depósito', dinheiro: 'Dinheiro', cartao: 'Cartão de crédito',
}
export const formasDe: Record<TipoLancamento, Forma[]> = {
  despesa: ['pix', 'boleto', 'debito', 'dinheiro', 'cartao'],
  receita: ['pix', 'deposito', 'boleto', 'dinheiro'],
}

export function formaDe(l: Pick<Lancamento, 'fatura_id' | 'conta_id' | 'forma'>, contas: Opcoes['contas']): Forma | null {
  if (l.fatura_id) return 'cartao'
  return contas.find((c) => c.id === l.conta_id)?.tipo === 'dinheiro' ? 'dinheiro' : l.forma
}

/** O saldo inicial que faz a conta ter, agora, o valor que a pessoa contou. */
export const inicialPara = (contado: number, saldo: number, inicial: number) =>
  Math.round((contado - saldo + inicial) * 100) / 100
