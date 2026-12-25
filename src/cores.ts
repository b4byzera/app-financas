const luz = (cor: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(cor.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contraste = (a: string, b: string) => {
  const [maior, menor] = [luz(a), luz(b)].sort((x, y) => y - x)
  return (maior + 0.05) / (menor + 0.05)
}

/** Texto branco ou escuro, o que der para ler melhor sobre a cor. */
export const textoSobre = (fundo: string) =>
  contraste('#ffffff', fundo) >= contraste('#14293a', fundo) ? '#ffffff' : '#14293a'

/** Toda entrada é verde. Por isso o verde não aparece entre as cores das despesas. */
export const VERDE_ENTRADA = '#3B7F5C'

/** Dinheiro que ainda vou devolver. O que vão devolver para mim é entrada, então é verde. */
export const COR_EMPRESTIMO = '#17405E'

export const corDoLancamento = (tipo: 'despesa' | 'receita', corDaCategoria?: string | null) =>
  tipo === 'receita' ? VERDE_ENTRADA : corDaCategoria ?? undefined

export const CORES_DESPESA = [
  ['#1F6F9F', 'Azul'], ['#7B4F9D', 'Roxo'], ['#C2463A', 'Vermelho'], ['#D99A1C', 'Amarelo'],
  ['#A8642A', 'Marrom'], ['#B03A78', 'Rosa'], ['#66757F', 'Cinza'],
]
