import { supabase } from './supabase'

export type Emprestimo = {
  especie: 'emprestimo'; id: string; sentido: 'pedi' | 'emprestei'; pessoa: string; valor: number; data: string
  vence_em: string; conta_id: string | null; pago_em: string | null; conta_pagamento_id: string | null; observacao: string | null
}

const consultar = () => supabase.from('emprestimos')
  .select('id, sentido, pessoa, valor, data, vence_em, conta_id, pago_em, conta_pagamento_id, observacao')
const comoEmprestimo = (e: object) =>
  ({ ...e, valor: Number((e as Emprestimo).valor), especie: 'emprestimo' }) as Emprestimo

export async function buscarEmprestimos(): Promise<Emprestimo[]> {
  const { data, error } = await consultar().order('vence_em')
  if (error) throw error
  return data.map(comoEmprestimo)
}

export async function buscarEmprestimosAbertos(ate: string): Promise<Emprestimo[]> {
  const { data, error } = await consultar().is('pago_em', null).lte('vence_em', ate).order('vence_em')
  if (error) throw error
  return data.map(comoEmprestimo)
}
