import { Icone, type NomeIcone } from '../Icone'
import { Topo } from './partes'

const itens: [string, NomeIcone, string, string][] = [
  ['contas', 'conta', 'Contas', 'Banco, poupança, dinheiro e saldos'],
  ['categorias', 'outras', 'Categorias', 'Nomes e cores dos cards'],
  ['perfil', 'pessoa', 'Perfil', 'Trocar a senha e sair'],
]

export function Ajustes() {
  return (
    <>
      <Topo titulo="Ajustes" />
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
