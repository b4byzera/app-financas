import { expect, it } from 'vitest'
import { formaDe, inicialPara } from './formas'

const contas = [
  { id: 'b', nome: 'Banco', arquivada: false, tipo: 'corrente' as const },
  { id: 'd', nome: 'Dinheiro', arquivada: false, tipo: 'dinheiro' as const },
]
it('reconhece cartão pela fatura e dinheiro pela conta', () => {
  expect(formaDe({ fatura_id: 'f', conta_id: null, forma: null }, contas)).toBe('cartao')
  expect(formaDe({ fatura_id: null, conta_id: 'd', forma: 'pix' }, contas)).toBe('dinheiro')
  expect(formaDe({ fatura_id: null, conta_id: 'b', forma: 'boleto' }, contas)).toBe('boleto')
  expect(formaDe({ fatura_id: null, conta_id: 'b', forma: null }, contas)).toBeNull()
})
it('acerta o saldo inicial sem mexer nos lançamentos', () => {
  // Começou com 100 e gastou 30,10; contou 50 na carteira
  expect(inicialPara(50, 69.9, 100)).toBe(80.1)
})
