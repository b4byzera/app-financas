// Recados entre partes do app que não se conhecem.
export type Recado = { texto: string; desfazer?: () => void | Promise<void> }

const canal = new EventTarget()
const ouvir = (nome: string, fn: (e: Event) => void) => {
  canal.addEventListener(nome, fn)
  return () => canal.removeEventListener(nome, fn)
}

/** Mostra uma frase curta no rodapé, com a opção de desfazer. */
export const avisar = (recado: Recado) => canal.dispatchEvent(new CustomEvent('recado', { detail: recado }))
export const ouvirAvisos = (fn: (r: Recado) => void) => ouvir('recado', (e) => fn((e as CustomEvent<Recado>).detail))

/** Algo foi gravado: as telas abertas buscam os dados de novo. */
export const dadosMudaram = () => canal.dispatchEvent(new Event('mudou'))
export const ouvirMudancas = (fn: () => void) => ouvir('mudou', fn)
