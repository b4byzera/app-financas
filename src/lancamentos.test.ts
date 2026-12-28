import { expect, it } from 'vitest'
import { diasDoMes, nomeDoMes, somarDias, somarMeses } from './datas'
import { agruparPorDia, filtrar, gastosPorCategoria, resumir, SEM_CATEGORIA, type Item, type Lancamento } from './lancamentos'

const l = (dados: Partial<Lancamento>): Lancamento => ({
  fatura_id: null, compra_parcelada_id: null, parcela: null, recorrencia_id: null, forma: null, especie: 'lancamento', id: 'x', tipo: 'despesa', descricao: 'Pão', valor: 10, data: '2026-12-05', pago: true,
  categoria_id: null, conta_id: 'c1', comercio: null, observacao: null, criado_em: '', ...dados,
})
const itens: Item[] = [
  l({ id: '1', tipo: 'receita', descricao: 'Salário', valor: 1000 }),
  l({ id: '2', valor: 0.1, categoria_id: 'm' }),
  l({ id: '3', valor: 0.2, categoria_id: 'm' }),
  l({ id: '4', valor: 5, data: '2026-12-04' }),
  l({ id: '5', valor: 500, pago: false }),
  { especie: 'transferencia', id: '6', conta_origem_id: 'c1', conta_destino_id: 'c2', valor: 300, data: '2026-12-04', criado_em: '' },
]
const opcoes = {
  contas: [{ id: 'c1', nome: 'Banco', arquivada: false, tipo: 'corrente' as const }, { id: 'c2', nome: 'Poupança', arquivada: false, tipo: 'poupanca' as const }],
  categorias: [{ id: 'm', nome: 'Mercado', arquivada: false, tipo: 'despesa' as const, cor: null }],
  cartoes: [{ id: 'k1', nome: 'Cartão azul', limite: null, dia_fechamento: 25, dia_vencimento: 5, arquivado: false }],
  faturas: [{
    especie: 'fatura' as const, id: 'f1', cartao_id: 'k1', cartao: 'Cartão azul', mes: '2027-01', fecha_em: '2026-12-25', vence_em: '2027-01-05',
    total: 40, pago: 0, em_aberto: 40, valor: 40,
  }],
}
const ids = (f: object) => filtrar(itens, { busca: '', conta: '', categoria: '', ...f }, opcoes).map((i) => i.id).join('')

it('soma o que foi pago e o que falta pagar, e ignora transferências', () =>
  expect(resumir(itens)).toEqual({ entrou: 1000, saiu: 505.3, sobrou: 494.7 }))
it('ordena os gastos por categoria', () =>
  expect(gastosPorCategoria(itens)).toEqual([{ categoria_id: null, total: 5 }, { categoria_id: 'm', total: 0.3 }]))
it('inclui nos gastos o que falta pagar, quando pedido', () =>
  expect(gastosPorCategoria(itens, 'todos')[0]).toEqual({ categoria_id: null, total: 505 }))
it('agrupa por dia na ordem recebida', () => expect(agruparPorDia(itens).map(([d, i]) => [d, i.length])).toEqual([['2026-12-05', 4], ['2026-12-04', 2]]))
it('busca sem acento, inclusive pelo nome da conta e da categoria', () => {
  expect(ids({ busca: 'salario' })).toBe('1')
  expect(ids({ busca: 'POUPANCA' })).toBe('6')
  expect(ids({ busca: 'mercado' })).toBe('23')
})
it('busca pelo nome do comércio sem acento', () => {
  const comComercio = [l({ id: '7', comercio: 'Padaria do Zé' })]
  const achou = (busca: string) => filtrar(comComercio, { busca, conta: '', categoria: '' }, opcoes).map((i) => i.id)
  expect(achou('padaria do ze')).toEqual(['7'])
  expect(achou('acougue')).toEqual([])
})
it('acha a compra pelo cartão da fatura', () => {
  const compra = [l({ id: '8', conta_id: null, fatura_id: 'f1' })]
  expect(filtrar(compra, { busca: 'cartao azul', conta: '', categoria: '' }, opcoes)).toHaveLength(1)
  expect(filtrar(compra, { busca: '', conta: 'k1', categoria: '' }, opcoes)).toHaveLength(1)
  expect(filtrar(compra, { busca: '', conta: 'c1', categoria: '' }, opcoes)).toHaveLength(0)
})
it('filtra por conta e categoria', () => {
  expect(ids({ conta: 'c2' })).toBe('6')
  expect(ids({ categoria: 'm' })).toBe('23')
  expect(ids({ categoria: SEM_CATEGORIA })).toBe('145')
})
it('filtra entradas e saídas, sem transferências', () => {
  expect(ids({ tipo: 'receita' })).toBe('1')
  expect(ids({ tipo: 'despesa' })).toBe('2345')
})
it('anda nos meses e dias, inclusive na virada do ano', () => {
  expect(somarMeses('2026-12', 1)).toBe('2027-01')
  expect(somarMeses('2026-01', -1)).toBe('2025-12')
  expect(somarDias('2028-02-28', 1)).toBe('2028-02-29')
  expect(nomeDoMes('2026-12')).toBe('Dezembro de 2026')
})
it('monta o mês do calendário a partir do domingo', () => {
  expect(diasDoMes('2026-12')).toMatchObject({ vazias: 2, dias: { length: 31, 0: '2026-12-01' } })
  expect(diasDoMes('2028-02').dias).toHaveLength(29)
})
