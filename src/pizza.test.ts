import { describe, expect, it } from 'vitest'
import { TOM_ENTRADA, TONS_SAIDA } from './cores'
import type { OpcaoCategoria } from './lancamentos'
import { caminho, montarFatias, posicionar, type Fatia } from './pizza'

const categoria = (id: string, nome: string, cor: string | null): OpcaoCategoria =>
  ({ id, nome, cor, tipo: 'despesa', arquivada: false })
const [roxo, amarelo, , , , , cinza] = TONS_SAIDA
const categorias = [categoria('a', 'Mercado', amarelo.forte), categoria('b', 'Casa', roxo.forte)]
const fatia = (chave: string, valor: number, entrada = false): Fatia => ({ chave, nome: chave, valor, tom: cinza, entrada })
const circulo = { cx: 50, cy: 50, raio: 48 }

describe('montarFatias', () => {
  it('põe a entrada primeiro e as categorias da maior para a menor', () => {
    const fatias = montarFatias(100, [
      { categoria_id: 'a', total: 10 }, { categoria_id: null, total: 20 }, { categoria_id: 'b', total: 30 },
    ], categorias)
    expect(fatias.map((f) => [f.nome, f.valor, f.tom, f.entrada])).toEqual([
      ['Entradas', 100, TOM_ENTRADA, true],
      ['Casa', 30, roxo, false],
      ['Sem categoria', 20, cinza, false],
      ['Mercado', 10, amarelo, false],
    ])
    expect(new Set(fatias.map((f) => f.chave)).size).toBe(4)
  })

  it('ignora zeros', () => {
    expect(montarFatias(0, [{ categoria_id: 'a', total: 0 }], categorias)).toEqual([])
    expect(montarFatias(0, [{ categoria_id: 'a', total: 5 }], categorias).map((f) => f.nome)).toEqual(['Mercado'])
  })
})

describe('posicionar', () => {
  it('centra a maior à esquerda e fecha a volta', () => {
    const postas = posicionar([fatia('e', 50, true), fatia('x', 30), fatia('y', 15), fatia('z', 5)])
    expect(postas.map((f) => f.chave)).toEqual(['e', 'z', 'x', 'y'])
    expect((postas[0].inicio + postas[0].fim) / 2).toBeCloseTo(0.75)
    expect(postas.at(-1)!.fim - postas[0].inicio).toBeCloseTo(1)
  })
  it('sem entradas, a maior saída fica à esquerda', () => {
    const [maior] = posicionar([fatia('x', 60), fatia('y', 40)])
    expect([maior.chave, (maior.inicio + maior.fim) / 2]).toEqual(['x', 0.75])
  })
  it('aceita lista vazia', () => expect(posicionar([])).toEqual([]))
})

describe('caminho', () => {
  it('desenha o círculo inteiro com dois arcos quando há uma fatia só', () =>
    expect(caminho({ inicio: 0, fim: 1 }, circulo)).toBe('M50 2A48 48 0 0 1 50 98A48 48 0 0 1 50 2Z'))
  it('desenha um quarto de volta', () =>
    expect(caminho({ inicio: 0, fim: 0.25 }, circulo)).toBe('M50 50L50 2A48 48 0 0 1 83.94 16.06A48 48 0 0 1 98 50Z'))
})
