import { expect, it } from 'vitest'
import { diasDoMes } from './datas'

it('mês que começa no domingo não tem casas vazias', () => {
  const { vazias, dias } = diasDoMes('2026-02')
  expect(vazias).toBe(0)
  expect(dias).toHaveLength(28)
})
it('mês que começa no sábado tem seis casas vazias', () => {
  const { vazias, dias } = diasDoMes('2026-08')
  expect(vazias).toBe(6)
  expect(dias).toHaveLength(31)
})
it('fevereiro bissexto vai até o dia 29', () => {
  const { vazias, dias } = diasDoMes('2028-02')
  expect(vazias).toBe(2)
  expect(dias).toHaveLength(29)
  expect(dias[0]).toBe('2028-02-01')
  expect(dias.at(-1)).toBe('2028-02-29')
})
