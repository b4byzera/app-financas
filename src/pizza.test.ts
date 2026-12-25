import { describe, expect, it } from 'vitest'
import { VERDE_ENTRADA } from './cores'
import type { OpcaoCategoria } from './lancamentos'
import { caminhos, montarFatias, type Fatia } from './pizza'

const categoria = (id: string, nome: string, cor: string | null): OpcaoCategoria =>
  ({ id, nome, cor, tipo: 'despesa', arquivada: false })
const categorias = [categoria('a', 'Mercado', '#1F6F9F'), categoria('b', 'Casa', '#C2463A')]
const fatia = (chave: string, valor: number): Fatia => ({ chave, nome: chave, valor, cor: '#000000', entrada: false })

describe('montarFatias', () => {
  it('põe a entrada primeiro e as categorias da maior para a menor', () => {
    const fatias = montarFatias(100, [
      { categoria_id: 'a', total: 10 }, { categoria_id: null, total: 20 }, { categoria_id: 'b', total: 30 },
    ], categorias)
    expect(fatias.map((f) => [f.nome, f.valor, f.cor, f.entrada])).toEqual([
      ['Entradas', 100, VERDE_ENTRADA, true],
      ['Casa', 30, '#C2463A', false],
      ['Sem categoria', 20, '#66757F', false],
      ['Mercado', 10, '#1F6F9F', false],
    ])
    expect(new Set(fatias.map((f) => f.chave)).size).toBe(4)
  })

  it('ignora zeros', () => {
    expect(montarFatias(0, [{ categoria_id: 'a', total: 0 }], categorias)).toEqual([])
    expect(montarFatias(0, [{ categoria_id: 'a', total: 5 }], categorias).map((f) => f.nome)).toEqual(['Mercado'])
  })
})

describe('caminhos', () => {
  it('não desenha nada sem valor', () => {
    expect(caminhos([])).toEqual([])
    expect(caminhos([fatia('x', 0)])).toEqual([])
  })

  it('desenha o círculo inteiro com dois arcos quando há uma fatia só', () => {
    const [{ d }] = caminhos([fatia('x', 7)])
    expect(d).toBe('M50 2A48 48 0 0 1 50 98A48 48 0 0 1 50 2Z')
  })

  it('divide o círculo em proporção aos valores', () => {
    expect(caminhos([fatia('x', 1), fatia('y', 3)]).map((c) => c.d)).toEqual([
      'M50 50L50 2A48 48 0 0 1 83.9411 16.0589A48 48 0 0 1 98 50Z',
      'M50 50L98 50A48 48 0 0 1 16.0589 83.9411A48 48 0 0 1 50 2Z',
    ])
  })

  it('não some com uma fatia de quase 100%', () => {
    const [{ d }] = caminhos([fatia('x', 999999.99), fatia('y', 0.01)])
    expect(d).toContain('50 98')
  })
})
