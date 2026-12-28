import { desenhos } from './desenhos'

export type NomeIcone = keyof typeof desenhos

export function Icone({ nome, tamanho = 24 }: { nome: NomeIcone; tamanho?: number }) {
  return (
    <svg
      width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: desenhos[nome] }}
    />
  )
}

// As categorias são criadas pela pessoa, então o ícone sai das palavras do nome
const pistas: [RegExp, NomeIcone][] = [
  [/aluguel receb/, 'aluguel'],
  [/telefon|celular|internet/, 'telefone'],
  [/contas da casa|\bluz\b|energia|\bagua\b|\bgas\b/, 'luz'],
  [/viage|viaja|ferias/, 'viagem'],
  [/educa|escola|faculdade|\bcurso/, 'educacao'],
  [/assinatura/, 'assinaturas'],
  [/roupa|vestuario|calcado|sapato/, 'roupas'],
  [/\bpets?\b|cachorro|veterinari/, 'pets'],
  [/impost|taxa|\bipva\b|\biptu\b/, 'impostos'],
  [/morad|casa|aluguel|condom|reforma/, 'moradia'],
  [/mercado|feira|compras|acougue/, 'mercado'],
  [/restaur|lanch|comida|alimenta|padaria|bar\b|cafe/, 'restaurantes'],
  [/transp|carro|combust|gasolina|onibus|metro|moto/, 'transporte'],
  [/saude|farmac|medic|dentista|academia|remedio/, 'saude'],
  [/lazer|jogo|cinema|diversao|festa|streaming/, 'lazer'],
  [/salario|trabalho|pagamento|freela/, 'salario'],
]
export function iconeDaCategoria(nome: string, receita: boolean): NomeIcone {
  const simples = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return pistas.find(([pista]) => pista.test(simples))?.[1] ?? (receita ? 'extras' : 'outras')
}
