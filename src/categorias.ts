import { VERDE_ENTRADA } from './cores'

type Nova = { nome: string; tipo: 'despesa' | 'receita'; cor: string }

/** A lista pronta. Cada saída tem a sua cor. */
export const LISTA_PRONTA: Nova[] = [
  ...([
    ['Moradia', '#6527B6'], ['Contas da casa', '#F2600C'], ['Telefone e internet', '#3A45C9'], ['Mercado', '#D2800C'],
    ['Restaurantes', '#E21409'], ['Transporte', '#0E9CE3'], ['Saúde', '#E05EA9'], ['Educação', '#0A5A78'],
    ['Assinaturas', '#B5128F'], ['Roupas', '#A181E6'], ['Pets', '#8F7400'], ['Lazer', '#683B00'],
    ['Viagem', '#8A0F3C'], ['Impostos', '#2B2B2B'], ['Outras despesas', '#575F7B'],
  ] as const).map(([nome, cor]): Nova => ({ nome, tipo: 'despesa', cor })),
  { nome: 'Salário', tipo: 'receita', cor: VERDE_ENTRADA },
  { nome: 'Outras entradas', tipo: 'receita', cor: VERDE_ENTRADA },
]

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()

/** O que da lista pronta a pessoa ainda não tem, contando as arquivadas, para não repetir nenhuma. */
export const faltamDaLista = (tem: { nome: string; tipo: string }[]) =>
  LISTA_PRONTA.filter((l) => !tem.some((c) => c.tipo === l.tipo && simples(c.nome) === simples(l.nome)))
