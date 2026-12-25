import { expect, it } from 'vitest'
import { somar } from './dinheiro'
import { gerarParcelas } from './emprestimos'

const valores = (total: number, quantas: number) => gerarParcelas(total, quantas, '2026-01-10').map((p) => p.valor)
const datas = (quantas: number, primeira: string) => gerarParcelas(100, quantas, primeira).map((p) => p.vence_em)

it('divide em partes iguais e deixa os centavos que sobram nas primeiras', () => {
  expect(valores(100, 3)).toEqual([33.34, 33.33, 33.33])
  expect(valores(600, 4)).toEqual([150, 150, 150, 150])
  expect(valores(0.05, 3)).toEqual([0.02, 0.02, 0.01])
})

it('fecha o total em centavos em qualquer quantidade', () => {
  for (const total of [0.99, 1.1, 1234.56, 8.29, 99999999.99]) {
    for (let n = 1; n <= 99; n++) expect(somar(valores(total, n))).toBe(total)
  }
})

it('uma parcela só fica com o valor e a data informados', () => {
  expect(gerarParcelas(250.5, 1, '2026-08-31')).toEqual([{ valor: 250.5, vence_em: '2026-08-31' }])
})

it('repete o mesmo dia e vira o ano', () => {
  expect(datas(3, '2026-11-15')).toEqual(['2026-11-15', '2026-12-15', '2027-01-15'])
})

it('respeita o fim do mês sem arrastar para os seguintes', () => {
  expect(datas(4, '2027-01-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
  expect(datas(3, '2028-01-30')).toEqual(['2028-01-30', '2028-02-29', '2028-03-30'])
})
