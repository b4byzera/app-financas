import type { CSSProperties } from 'react'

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

const TINTA = '#0E1840'
/** Texto branco ou escuro, o que der para ler melhor sobre a cor. */
export const textoSobre = (fundo: string) =>
  contraste('#FFFFFF', fundo) >= contraste(TINTA, fundo) ? '#FFFFFF' : TINTA

/** Fundo claro do card e o texto sobre ele; cor forte do ícone e da fatia da pizza, e o texto sobre ela. */
export type Tom = { fundo: string; texto: string; forte: string; textoForte: string }

/** Toda entrada é verde. Por isso o verde não aparece entre as cores das saídas. */
export const TOM_ENTRADA: Tom = { fundo: '#65CE7C', texto: '#00351A', forte: '#007E42', textoForte: '#FFFFFF' }
export const VERDE_ENTRADA = TOM_ENTRADA.forte

/** Dinheiro que ainda vou devolver. O que vão devolver para mim é entrada, então é verde. */
export const TOM_DIVIDA: Tom = { fundo: TINTA, texto: '#FFFFFF', forte: '#FFFFFF', textoForte: TINTA }

/** Transferência entre as próprias contas: não é entrada nem saída. */
export const TOM_NEUTRO: Tom = { fundo: '#EDF1FF', texto: TINTA, forte: '#D9E1FF', textoForte: TINTA }

/** O banco guarda só a cor forte; o resto do card sai desta tabela. */
export const TONS_SAIDA: (Tom & { nome: string })[] = [
  { nome: 'Roxo', fundo: '#D5BEFB', texto: '#3D1278', forte: '#6527B6', textoForte: '#FFFFFF' },
  { nome: 'Amarelo', fundo: '#FDEA94', texto: '#4F3500', forte: '#D2800C', textoForte: '#231300' },
  { nome: 'Azul', fundo: '#B0E8FF', texto: '#003F61', forte: '#0E9CE3', textoForte: '#001A2B' },
  { nome: 'Vermelho', fundo: '#FEB9BC', texto: '#6B0A08', forte: '#E21409', textoForte: '#FFFFFF' },
  { nome: 'Rosa', fundo: '#FFEAEF', texto: '#75184F', forte: '#E05EA9', textoForte: '#2B0018' },
  { nome: 'Marrom', fundo: '#F8D5B3', texto: '#432500', forte: '#683B00', textoForte: '#FFFFFF' },
  { nome: 'Cinza', fundo: '#C7CDD7', texto: '#2A3146', forte: '#575F7B', textoForte: '#FFFFFF' },
  { nome: 'Laranja', fundo: '#FFB577', texto: '#4A1E00', forte: '#F2600C', textoForte: '#2A0E00' },
  { nome: 'Índigo', fundo: '#BCC7FF', texto: '#16206E', forte: '#3A45C9', textoForte: '#FFFFFF' },
  { nome: 'Petróleo', fundo: '#A3CBDD', texto: '#06303F', forte: '#0A5A78', textoForte: '#FFFFFF' },
  { nome: 'Magenta', fundo: '#F7AEE6', texto: '#5C0748', forte: '#B5128F', textoForte: '#FFFFFF' },
  { nome: 'Lilás', fundo: '#EDE6FF', texto: '#3C2A66', forte: '#A181E6', textoForte: '#1A0B3B' },
  { nome: 'Mostarda', fundo: '#D9C46A', texto: '#3A2F00', forte: '#8F7400', textoForte: '#FFFFFF' },
  { nome: 'Vinho', fundo: '#E3A9B8', texto: '#4A0720', forte: '#8A0F3C', textoForte: '#FFFFFF' },
  { nome: 'Preto', fundo: '#DAD7D2', texto: '#26241F', forte: '#2B2B2B', textoForte: '#FFFFFF' },
]
const [ROXO, AMARELO, AZUL, VERMELHO, ROSA, MARROM, CINZA] = TONS_SAIDA
// Cores do primeiro layout, que podem estar gravadas em categorias já criadas
const antigas: Record<string, Tom> = {
  '#1F6F9F': AZUL, '#7B4F9D': ROXO, '#C2463A': VERMELHO, '#D99A1C': AMARELO, '#A8642A': MARROM, '#B03A78': ROSA, '#66757F': CINZA,
}

export function tomDoLancamento(tipo: 'despesa' | 'receita', cor?: string | null): Tom {
  if (tipo === 'receita') return TOM_ENTRADA
  if (!cor) return CINZA
  return TONS_SAIDA.find((t) => t.forte === cor) ?? antigas[cor]
    ?? { fundo: cor, texto: textoSobre(cor), forte: textoSobre(cor), textoForte: cor }
}

export const pintar = (t: Tom) => ({ '--c': t.fundo, '--s': t.texto, '--f': t.forte, '--sf': t.textoForte }) as CSSProperties
