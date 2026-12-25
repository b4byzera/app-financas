import { diasDoMes, mesDe, somarMeses } from './datas'
import { supabase } from './supabase'

export type Emprestimo = {
  id: string; sentido: 'pedi' | 'emprestei'; pessoa: string; valor: number; data: string
  conta_id: string | null; observacao: string | null
}
export type Parcela = {
  especie: 'parcela'; id: string; emprestimo_id: string; numero: number; total: number; valor: number
  vence_em: string; pago_em: string | null; conta_pagamento_id: string | null
  sentido: 'pedi' | 'emprestei'; pessoa: string
}
type LinhaDoBanco = Omit<Parcela, 'especie' | 'total' | 'sentido' | 'pessoa'>

const CAMPOS_EMPRESTIMO = 'id, sentido, pessoa, valor, data, conta_id, observacao'
const CAMPOS_PARCELA = 'id, emprestimo_id, numero, valor, vence_em, pago_em, conta_pagamento_id'

const juntar = (e: Emprestimo, parcelas: LinhaDoBanco[]): Parcela[] =>
  parcelas.map((p) => ({ ...p, valor: Number(p.valor), especie: 'parcela', total: parcelas.length, sentido: e.sentido, pessoa: e.pessoa }))

/** Lê a tabela inteira. O banco entrega no máximo 1000 linhas por vez. */
async function lerTudo<T extends { id: string }>(tabela: string, campos: string): Promise<T[]> {
  const linhas: T[] = []
  for (;;) {
    let consulta = supabase.from(tabela).select(campos)
    if (linhas.length) consulta = consulta.gt('id', linhas[linhas.length - 1].id)
    const { data, error } = await consulta.order('id')
    if (error) throw error
    linhas.push(...(data as unknown as T[]))
    if (data.length < 1000) return linhas
  }
}

/** Todas as parcelas, pagas ou não, em ordem de vencimento. */
export async function buscarParcelas(): Promise<Parcela[]> {
  const [emprestimos, parcelas] = await Promise.all([
    lerTudo<Emprestimo>('emprestimos', CAMPOS_EMPRESTIMO), lerTudo<LinhaDoBanco>('parcelas_emprestimo', CAMPOS_PARCELA),
  ])
  const grupos = new Map<string, LinhaDoBanco[]>()
  for (const p of parcelas) grupos.set(p.emprestimo_id, [...(grupos.get(p.emprestimo_id) ?? []), p])
  return emprestimos.flatMap((e) => juntar(e, grupos.get(e.id) ?? []))
    .sort((a, b) => a.vence_em.localeCompare(b.vence_em) || a.pessoa.localeCompare(b.pessoa) || a.numero - b.numero)
}

export async function buscarParcelasAbertas(ate: string): Promise<Parcela[]> {
  return (await buscarParcelas()).filter((p) => !p.pago_em && p.vence_em <= ate)
}

export async function buscarEmprestimo(id: string): Promise<{ emprestimo: Emprestimo; parcelas: Parcela[] }> {
  const [emprestimos, parcelas] = await Promise.all([
    supabase.from('emprestimos').select(CAMPOS_EMPRESTIMO).eq('id', id),
    supabase.from('parcelas_emprestimo').select(CAMPOS_PARCELA).eq('emprestimo_id', id).order('numero'),
  ])
  if (emprestimos.error) throw emprestimos.error
  if (parcelas.error) throw parcelas.error
  if (!emprestimos.data[0]) throw new Error('Empréstimo não encontrado')
  const emprestimo = { ...emprestimos.data[0], valor: Number(emprestimos.data[0].valor) } as Emprestimo
  return { emprestimo, parcelas: juntar(emprestimo, parcelas.data) }
}

/** Parcelas mensais iguais; os centavos que sobram ficam nas primeiras. Dia 31 vira o último dia dos meses menores. */
export function gerarParcelas(total: number, quantas: number, primeira: string): { valor: number; vence_em: string }[] {
  const centavos = Math.round(total * 100)
  const base = Math.floor(centavos / quantas)
  const sobra = centavos % quantas
  const dia = Number(primeira.slice(8))
  return Array.from({ length: quantas }, (_, i) => {
    const { dias } = diasDoMes(somarMeses(mesDe(primeira), i))
    return { valor: (base + (i < sobra ? 1 : 0)) / 100, vence_em: dias[Math.min(dia, dias.length) - 1] }
  })
}
