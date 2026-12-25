import { expect, it } from 'vitest'
import { contraste, TOM_DIVIDA, TOM_ENTRADA, TOM_NEUTRO, tomDoLancamento, TONS_SAIDA } from './cores'

it.each([...TONS_SAIDA, { nome: 'Entrada', ...TOM_ENTRADA }, { nome: 'Dívida', ...TOM_DIVIDA }, { nome: 'Neutro', ...TOM_NEUTRO }])(
  'dá para ler o texto do card e do ícone: $nome', (t) => {
    expect(contraste(t.fundo, t.texto)).toBeGreaterThanOrEqual(4.5)
    expect(contraste(t.forte, t.textoForte)).toBeGreaterThanOrEqual(4.5)
  })
it('entrada é sempre verde, e a saída segue a categoria', () => {
  expect(tomDoLancamento('receita', '#E21409')).toBe(TOM_ENTRADA)
  expect(tomDoLancamento('despesa', '#E21409').forte).toBe('#E21409')
})
it('aceita as cores do layout antigo e cores desconhecidas', () => {
  expect(tomDoLancamento('despesa', '#7B4F9D')).toBe(TONS_SAIDA[0])
  const outra = tomDoLancamento('despesa', '#123456')
  expect(contraste(outra.fundo, outra.texto)).toBeGreaterThanOrEqual(4.5)
})
