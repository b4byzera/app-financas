import { expect, it } from 'vitest'
import { contraste, COR_EMPRESTIMO, CORES_DESPESA, textoSobre, VERDE_ENTRADA } from './cores'

it.each([...CORES_DESPESA, [VERDE_ENTRADA, 'Verde'], [COR_EMPRESTIMO, 'Empréstimo']])('dá para ler o texto sobre %s (%s)', (cor) =>
  expect(contraste(cor, textoSobre(cor))).toBeGreaterThanOrEqual(4.5))
