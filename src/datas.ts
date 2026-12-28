// Datas como texto AAAA-MM-DD e meses como AAAA-MM, no fuso de quem usa o app.
const dois = (n: number) => String(n).padStart(2, '0')
const texto = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`
const lerData = (iso: string) => {
  const [ano, mes, dia] = iso.split('-').map(Number)
  return new Date(ano, mes - 1, dia ?? 1)
}

export const hoje = () => texto(new Date())
export const mesDe = (data: string) => data.slice(0, 7)

export function somarDias(data: string, dias: number) {
  const d = lerData(data)
  d.setDate(d.getDate() + dias)
  return texto(d)
}

export function somarMeses(mes: string, meses: number) {
  const d = lerData(mes)
  d.setMonth(d.getMonth() + meses)
  return mesDe(texto(d))
}

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
const formatoDia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const formatoCurto = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })

const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1)
export const nomeDoMes = (mes: string) => maiuscula(formatoMes.format(lerData(mes)))
/** Só o mês; o ano aparece quando não é o atual. */
export const nomeCurtoDoMes = (mes: string) =>
  mes.slice(0, 4) === hoje().slice(0, 4) ? nomeDoMes(mes).split(' ')[0] : nomeDoMes(mes)
/** Mês no meio de uma frase. O ano só aparece quando está longe e poderia confundir. */
export function mesNaFrase(mes: string) {
  const perto = mes > somarMeses(mesDe(hoje()), -11) && mes < somarMeses(mesDe(hoje()), 11)
  return (perto ? nomeDoMes(mes).split(' ')[0] : nomeDoMes(mes)).toLowerCase()
}
export const numeroDoDia = (data: string) => Number(data.slice(8))
const parte = (opcoes: Intl.DateTimeFormatOptions) => {
  const formato = new Intl.DateTimeFormat('pt-BR', opcoes)
  return (data: string) => maiuscula(formato.format(lerData(data)).replace('.', ''))
}
export const diaDaSemana = parte({ weekday: 'long' })
export const mesAbreviado = parte({ month: 'short' })
export const diasEntre = (de: string, ate: string) => Math.round((lerData(ate).getTime() - lerData(de).getTime()) / 864e5)
export const nomeDoDia = (data: string) => maiuscula(formatoDia.format(lerData(data)))
export const diaCurto = (data: string) => formatoCurto.format(lerData(data))

/** O dia pedido, ou o último dia do mês quando ele é menor. */
export function diaNoMes(mes: string, dia: number) {
  const { dias } = diasDoMes(mes)
  return dias[Math.min(dia, dias.length) - 1]
}

/** Quantas casas vazias vêm antes do dia 1 (semana começa no domingo) e todos os dias do mês. */
export function diasDoMes(mes: string) {
  const primeiro = lerData(mes)
  const ultimo = new Date(primeiro.getFullYear(), primeiro.getMonth() + 1, 0).getDate()
  return { vazias: primeiro.getDay(), dias: Array.from({ length: ultimo }, (_, i) => `${mes}-${dois(i + 1)}`) }
}
