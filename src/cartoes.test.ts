import { expect, test } from 'vitest'
import { datasDaFatura, mesDaFatura } from './cartoes'
import { limitesDoMes } from './orcamento'
import { avisoDoPassado, proximaData, type Mes } from './recorrencias'

const cartao = (dia_fechamento: number, dia_vencimento: number) => ({ dia_fechamento, dia_vencimento })

test('fatura que fecha e vence no mesmo mês', () => {
  expect(mesDaFatura('2026-12-02', cartao(3, 10))).toBe('2026-12')
  expect(mesDaFatura('2026-12-03', cartao(3, 10))).toBe('2027-01')
})
test('fatura que fecha em um mês e vence no outro', () => {
  expect(mesDaFatura('2026-12-24', cartao(25, 5))).toBe('2027-01')
  expect(mesDaFatura('2026-12-25', cartao(25, 5))).toBe('2027-02')
  expect(datasDaFatura('2027-01', cartao(25, 5))).toEqual({ fecha_em: '2026-12-25', vence_em: '2027-01-05' })
})
test('dia 31 vira o último dia do mês', () => {
  expect(datasDaFatura('2027-02', cartao(30, 31))).toEqual({ fecha_em: '2027-02-28', vence_em: '2027-02-28' })
  expect(datasDaFatura('2027-03', cartao(31, 10))).toEqual({ fecha_em: '2027-02-28', vence_em: '2027-03-10' })
})
test('próxima data de uma conta que se repete', () => {
  const r = { dia: 31, inicio: '2026-01-31', fim: null }
  expect(proximaData(r, '2027-02-10')).toBe('2027-02-28')
  expect(proximaData({ ...r, dia: 5 }, '2026-12-28')).toBe('2027-01-05')
  expect(proximaData({ ...r, dia: 5, inicio: '2027-03-05' }, '2026-12-28')).toBe('2027-03-05')
  expect(proximaData({ ...r, fim: '2027-01-15' }, '2027-01-10')).toBeNull()
})
test('avisa o que muda no que já foi pago', () => {
  const m = (data: string, pago = true, fatura_id: string | null = null): Mes => ({ id: data, data, valor: 70, pago, tipo: 'despesa', fatura_id })
  const meses = [m('2026-10-05'), m('2026-11-05'), m('2026-12-05'), m('2027-01-05', false)]
  const dez = { id: '2026-12-05', data: '2026-12-05' }
  const limpo = (t: string | null) => t?.replace(/\s/g, ' ')
  expect(limpo(avisoDoPassado(meses, 75, 'tras', dez))).toBe('3 meses já pagos mudam. O saldo de hoje diminui R$ 15,00.')
  expect(limpo(avisoDoPassado(meses, 65, 'frente', dez))).toBe('1 mês já pago muda. O saldo de hoje aumenta R$ 5,00.')
  expect(avisoDoPassado(meses, 75, 'frente', { id: 'x', data: '2027-01-05' })).toBeNull()
  expect(avisoDoPassado([m('2026-10-05', true, 'f')], 75, 'todos')).toBe('1 mês já pago muda. O total das faturas desses meses também muda.')
})
test('limite vale do mês dele em diante', () => {
  const l = (mes: string, limite: number) => ({ id: mes, categoria_id: 'a', mes, limite })
  const todos = [l('2026-10', 500), l('2026-12', 700)]
  expect(limitesDoMes(todos, '2026-09').size).toBe(0)
  expect(limitesDoMes(todos, '2026-11').get('a')!.limite).toBe(500)
  expect(limitesDoMes(todos, '2027-03').get('a')!.limite).toBe(700)
})
