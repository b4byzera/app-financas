import { describe, expect, it } from 'vitest'
import { formatarReais, lerReais, paraCampo, somar } from './dinheiro'

describe('lerReais', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['1234,5', 1234.5],
    ['1.234', 1234],
    ['R$ 10', 10],
    ['-50,25', -50.25],
    ['12.50', 12.5],
    ['1.234.567,89', 1234567.89],
    ['0', 0],
  ])('lê %s', (texto, valor) => expect(lerReais(texto)).toBe(valor))

  it.each(['', 'abc', '1,234.56', '12,345', '1.23.4', '9999999999999'])('recusa "%s"', (texto) =>
    expect(lerReais(texto)).toBeNull(),
  )
})

it('soma centavos sem erro', () => expect(somar([0.1, 0.2, -0.05])).toBe(0.25))
it('volta para o campo sem mudar o valor', () => expect(lerReais(paraCampo(-1234.5))).toBe(-1234.5))
it('formata em reais', () => expect(formatarReais(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50'))
