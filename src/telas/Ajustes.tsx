import { Icone, type NomeIcone } from '../Icone'
import { Topo } from './partes'

const itens: [string, NomeIcone, string, string][] = [
  ['todo-mes', 'repetir', 'Todo mês', 'Aluguel, salário, assinaturas'],
  ['dinheiro', 'carteira', 'Dinheiro', 'Quanto você tem em notas e moedas'],
  ['cartoes', 'cartao', 'Cartões', 'Faturas, limite e compras parceladas'],
  ['orcamento', 'orcamento', 'Orçamento', 'Quanto gastar em cada categoria'],
  ['contas', 'conta', 'Contas', 'Banco, poupança e saldos'],
  ['categorias', 'outras', 'Categorias', 'Nomes e cores dos cards'],
  ['perfil', 'pessoa', 'Perfil', 'Trocar a senha e sair'],
]

export function Ajustes() {
  return (
    <>
      <Topo titulo="Mais" />
      <ul className="lista">
        {itens.map(([id, icone, nome, resumo]) => (
          <li key={id}>
            <a href={`#${id}`}><Icone nome={icone} tamanho={30} /><span><strong>{nome}</strong>{resumo}</span><Icone nome="avancar" /></a>
          </li>
        ))}
      </ul>
    </>
  )
}
