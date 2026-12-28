import { expect, it } from 'vitest'
import { faltamDaLista, LISTA_PRONTA } from './categorias'
import { TONS_SAIDA } from './cores'
import { iconeDaCategoria } from './Icone'

const saidas = LISTA_PRONTA.filter((c) => c.tipo === 'despesa')

it('cada saída tem cor e ícone próprios, da paleta do app', () => {
  expect(saidas).toHaveLength(15)
  expect(new Set(saidas.map((c) => c.cor)).size).toBe(15)
  expect(new Set(saidas.map((c) => iconeDaCategoria(c.nome, false))).size).toBe(15)
  for (const c of saidas) expect(TONS_SAIDA.some((t) => t.forte === c.cor)).toBe(true)
})
it('acrescenta só o que falta, sem ligar para acento e maiúscula', () => {
  expect(faltamDaLista([])).toHaveLength(17)
  expect(faltamDaLista([{ nome: 'saude ', tipo: 'despesa' }, { nome: 'Salário', tipo: 'receita' }]).map((c) => c.nome)).not.toContain('Saúde')
  expect(faltamDaLista(LISTA_PRONTA)).toEqual([])
})
