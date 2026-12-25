import { VERDE_ENTRADA } from './cores'
import type { OpcaoCategoria } from './lancamentos'

export type Fatia = { chave: string; nome: string; valor: number; cor: string; entrada: boolean }

const COR_SEM_CATEGORIA = '#66757F'

/** A entrada vem primeiro, depois as despesas por categoria, da maior para a menor. */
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
        cor: categoria?.cor ?? COR_SEM_CATEGORIA,
        entrada: false,
      }
    })
  if (entrou <= 0) return saidas
  return [{ chave: 'entradas', nome: 'Entradas', valor: entrou, cor: VERDE_ENTRADA, entrada: true }, ...saidas]
}

export const CENTRO = 50
export const RAIO = 48

/** Ponto da borda, com a volta (0 a 1) começando no alto e seguindo o relógio. */
const ponto = (volta: number) => {
  const angulo = volta * 2 * Math.PI
  const arredondar = (n: number) => Math.round(n * 10000) / 10000
  return `${arredondar(CENTRO + RAIO * Math.sin(angulo))} ${arredondar(CENTRO - RAIO * Math.cos(angulo))}`
}
const arco = (ate: number) => `A${RAIO} ${RAIO} 0 0 1 ${ponto(ate)}`

/**
 * Um caminho SVG por fatia, num quadro de 100 × 100. O arco é sempre feito em duas
 * metades: um arco só, do começo ao mesmo ponto, não desenha nada.
 */
export function caminhos(fatias: Fatia[]): { fatia: Fatia; d: string }[] {
  const visiveis = fatias.filter((f) => f.valor > 0)
  const total = visiveis.reduce((soma, f) => soma + f.valor, 0)
  let antes = 0
  return visiveis.map((fatia) => {
    const inicio = antes / total
    antes += fatia.valor
    const fim = antes / total
    const arcos = arco((inicio + fim) / 2) + arco(fim)
    // Fatia única é o círculo inteiro, sem os raios até o centro
    const d = visiveis.length === 1
      ? `M${ponto(inicio)}${arcos}Z`
      : `M${CENTRO} ${CENTRO}L${ponto(inicio)}${arcos}Z`
    return { fatia, d }
  })
}
