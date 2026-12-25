import { tomDoLancamento, TOM_ENTRADA, type Tom } from './cores'
import type { OpcaoCategoria } from './lancamentos'

export type Fatia = { chave: string; nome: string; valor: number; tom: Tom; entrada: boolean }

/** A entrada vem primeiro, depois as saídas por categoria, da maior para a menor. */
export function montarFatias(
  entrou: number,
  gastos: { categoria_id: string | null; total: number }[],
  categorias: OpcaoCategoria[],
): Fatia[] {
  const porId = new Map(categorias.map((c) => [c.id, c]))
  const saidas = gastos
    .filter((g) => g.total > 0)
    .sort((a, b) => b.total - a.total)
    .map((g): Fatia => {
      const categoria = g.categoria_id === null ? undefined : porId.get(g.categoria_id)
      return {
        chave: g.categoria_id ?? 'sem-categoria',
        nome: categoria?.nome ?? 'Sem categoria',
        valor: g.total,
        tom: tomDoLancamento('despesa', categoria?.cor),
        entrada: false,
      }
    })
  if (entrou <= 0) return saidas
  return [{ chave: 'entradas', nome: 'Entradas', valor: entrou, tom: TOM_ENTRADA, entrada: true }, ...saidas]
}

export type FatiaPosta = Fatia & { inicio: number; fim: number }

/**
 * Lugar de cada fatia na volta (0 a 1, a partir do alto, no sentido do relógio).
 * As entradas ficam à esquerda e as saídas à direita, de frente para os nomes. As maiores
 * saídas vão para o meio e as menores para as pontas, assim as linhas até os nomes não se cruzam.
 */
export function posicionar(fatias: Fatia[]): FatiaPosta[] {
  const total = fatias.reduce((soma, f) => soma + f.valor, 0)
  const entradas = fatias.filter((f) => f.entrada)
  const saidas: Fatia[] = []
  fatias.filter((f) => !f.entrada).forEach((f, i) => (i % 2 ? saidas.push(f) : saidas.unshift(f)))
  const parteEntradas = entradas.reduce((soma, f) => soma + f.valor, 0) / total
  let fim = entradas.length ? 0.75 - parteEntradas / 2 : 0
  return [...entradas, ...saidas].map((f) => {
    const inicio = fim
    fim += f.valor / total
    return { ...f, inicio, fim }
  })
}

export type Circulo = { cx: number; cy: number; raio: number }

export const pontoNaVolta = (volta: number, { cx, cy, raio }: Circulo): [number, number] => {
  const angulo = volta * 2 * Math.PI
  const arredondar = (n: number) => Math.round(n * 100) / 100
  return [arredondar(cx + raio * Math.sin(angulo)), arredondar(cy - raio * Math.cos(angulo))]
}

/**
 * Caminho SVG da fatia. O arco é sempre feito em duas metades: um arco só, do começo ao
 * mesmo ponto, não desenha nada. A fatia única é o círculo inteiro, sem os raios até o centro.
 */
export function caminho({ inicio, fim }: { inicio: number; fim: number }, circulo: Circulo) {
  const ponto = (volta: number) => pontoNaVolta(volta, circulo).join(' ')
  const arco = (ate: number) => `A${circulo.raio} ${circulo.raio} 0 0 1 ${ponto(ate)}`
  const arcos = arco((inicio + fim) / 2) + arco(fim)
  return fim - inicio > 0.99999 ? `M${ponto(inicio)}${arcos}Z` : `M${circulo.cx} ${circulo.cy}L${ponto(inicio)}${arcos}Z`
}
