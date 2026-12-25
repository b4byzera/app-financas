const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatarReais = (valor: number) => reais.format(valor).replace('-', '−')

/** Número de letras do valor, para o CSS diminuir a letra até ele caber inteiro. */
export const letrasDe = (texto: string) => ({ '--letras': texto.length }) as React.CSSProperties

/** Lê um valor digitado no formato brasileiro. Devolve null se não for um valor válido. */
export function lerReais(texto: string): number | null {
  const limpo = texto.replace(/R\$|\s/g, '').replace(/^−/, '-')
  const brasileiro = /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/
  const comPonto = /^-?\d+\.\d{1,2}$/
  let numero: number
  if (brasileiro.test(limpo)) numero = Number(limpo.replace(/\./g, '').replace(',', '.'))
  else if (comPonto.test(limpo)) numero = Number(limpo)
  else return null
  // O banco guarda até 12 dígitos antes da vírgula
  return Math.abs(numero) < 1e12 ? numero : null
}

/** Soma em centavos, para não acumular erro de arredondamento. */
export const somar = (valores: number[]) =>
  valores.reduce((total, valor) => total + Math.round(valor * 100), 0) / 100

export const paraCampo = (valor: number) => valor.toFixed(2).replace('.', ',')
