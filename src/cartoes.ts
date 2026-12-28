import { diaNoMes, mesDe, somarMeses } from './datas'
import { somar } from './dinheiro'

export type Cartao = {
  id: string; nome: string; limite: number | null; dia_fechamento: number; dia_vencimento: number; arquivado: boolean
}
/** O mês é o do vencimento. "valor" é o que falta pagar ou, na fatura já paga, o total. */
export type Fatura = {
  especie: 'fatura'; id: string; cartao_id: string; cartao: string; mes: string; fecha_em: string; vence_em: string
  total: number; pago: number; em_aberto: number; valor: number
}
type Dias = Pick<Cartao, 'dia_fechamento' | 'dia_vencimento'>

// As mesmas regras estão no banco (mes_da_fatura e garantir_fatura), que é quem grava. Aqui servem para avisar antes.
export const datasDaFatura = (mes: string, { dia_fechamento, dia_vencimento }: Dias) => ({
  fecha_em: diaNoMes(dia_fechamento < dia_vencimento ? mes : somarMeses(mes, -1), dia_fechamento),
  vence_em: diaNoMes(mes, dia_vencimento),
})

/** O que ainda não foi pago nas faturas, com as parcelas que vêm pela frente. */
export const usadoDoCartao = (cartao_id: string, faturas: Fatura[]) =>
  somar(faturas.filter((f) => f.cartao_id === cartao_id && f.em_aberto > 0).map((f) => f.em_aberto))

/** Em que fatura a compra entra. No dia do fechamento ela já vai para a seguinte. */
export function mesDaFatura(data: string, cartao: Dias) {
  let mes = mesDe(data)
  while (datasDaFatura(mes, cartao).fecha_em <= data) mes = somarMeses(mes, 1)
  return mes
}
