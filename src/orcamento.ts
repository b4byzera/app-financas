import { mesDe } from './datas'
import { supabase } from './supabase'

export type Limite = { id: string; categoria_id: string; mes: string; limite: number }

export async function buscarLimites(): Promise<Limite[]> {
  const { data, error } = await supabase.from('orcamentos').select('id, categoria_id, mes, limite').order('mes')
  if (error) throw error
  return data.map((l) => ({ ...l, mes: mesDe(l.mes), limite: Number(l.limite) }))
}

/** Um limite vale do mês em que foi criado em diante, até haver outro mais novo. */
export function limitesDoMes(limites: Limite[], mes: string) {
  const valendo = new Map<string, Limite>()
  for (const l of limites) {
    if (l.mes <= mes && l.mes >= (valendo.get(l.categoria_id)?.mes ?? '')) valendo.set(l.categoria_id, l)
  }
  return valendo
}
