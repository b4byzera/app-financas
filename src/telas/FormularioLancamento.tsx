import { useState, type FormEvent } from 'react'
import { hoje } from '../datas'
import { lerReais, paraCampo } from '../dinheiro'
import { Janela } from '../Janela'
import type { Item, Opcao, Opcoes, TipoLancamento } from '../lancamentos'
import { explicarErro, supabase } from '../supabase'

type Tipo = TipoLancamento | 'transferencia'
const nomes: Record<Tipo, string> = { despesa: 'Despesa', receita: 'Receita', transferencia: 'Transferência' }

type Props = { item: Item | null; opcoes: Opcoes; aoFechar: () => void; aoSalvar: (data?: string) => void }

export function FormularioLancamento({ item, opcoes, aoFechar, aoSalvar }: Props) {
  const lancamento = item?.especie === 'lancamento' ? item : null
  const transferencia = item?.especie === 'transferencia' ? item : null
  const [tipo, setTipo] = useState<Tipo>(transferencia ? 'transferencia' : lancamento?.tipo ?? 'despesa')
  const [data, setData] = useState(item?.data ?? hoje())
  // Sem escolha da pessoa, a data decide: o que é para o futuro nasce pendente
  const [pagoEscolhido, setPago] = useState<boolean | null>(lancamento?.pago ?? null)
  const pago = pagoEscolhido ?? data <= hoje()
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  const usadas = [lancamento?.conta_id, transferencia?.conta_origem_id, transferencia?.conta_destino_id]
  const contas = opcoes.contas.filter((c) => !c.arquivada || usadas.includes(c.id))
  const categorias = opcoes.categorias.filter((c) => c.tipo === tipo && (!c.arquivada || c.id === lancamento?.categoria_id))
  const tabela = tipo === 'transferencia' ? 'transferencias' : 'lancamentos'

  if (contas.length === 0) {
    return (
      <Janela titulo="Novo lançamento" aoFechar={aoFechar}>
        <p>Todo lançamento sai de uma conta ou entra nela. Cadastre a primeira conta para começar.</p>
        <div className="acoes">
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <a className="principal botao" href="#contas">Ir para Contas</a>
        </div>
      </Janela>
    )
  }

  async function concluir(pedido: PromiseLike<{ error: { code?: string; message?: string } | null }>, dataSalva?: string) {
    setSalvando(true)
    const { error } = await pedido
    setSalvando(false)
    if (error) setErro(explicarErro(error))
    else aoSalvar(dataSalva)
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const campo = (nome: string) => String(campos.get(nome) ?? '').trim()
    const valor = lerReais(campo('valor'))
    if (valor === null || valor <= 0) return setErro('Escreva um valor maior que zero, como 1.234,56.')
    let dados: object
    if (tipo === 'transferencia') {
      if (campo('origem') === campo('destino')) return setErro('Escolha duas contas diferentes.')
      dados = { valor, data, conta_origem_id: campo('origem'), conta_destino_id: campo('destino') }
    } else {
      if (!campo('descricao')) return setErro('Escreva uma descrição.')
      dados = {
        tipo, valor, data, pago, descricao: campo('descricao'), conta_id: campo('conta'),
        categoria_id: campo('categoria') || null, comercio: campo('comercio') || null, observacao: campo('observacao') || null,
      }
    }
    void concluir(item ? supabase.from(tabela).update(dados).eq('id', item.id) : supabase.from(tabela).insert(dados), data)
  }

  const tipos: Tipo[] = transferencia ? [] : lancamento ? ['despesa', 'receita'] : ['despesa', 'receita', 'transferencia']
  const titulo = transferencia ? 'Editar transferência' : item ? 'Editar lançamento' : 'Novo lançamento'
  return (
    <Janela titulo={titulo} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        {tipos.length > 0 && (
          <div className="tipos" role="radiogroup" aria-label="Tipo">
            {tipos.map((t) => (
              <label key={t}>
                <input type="radio" name="tipo" checked={tipo === t} onChange={() => { setTipo(t); setErro('') }} />
                {nomes[t]}
              </label>
            ))}
          </div>
        )}
        <label>
          Valor (R$)
          <input name="valor" inputMode="decimal" defaultValue={item ? paraCampo(item.valor) : ''} placeholder="0,00" required autoFocus />
        </label>
        {tipo !== 'transferencia' && (
          <label>
            Descrição
            <input name="descricao" defaultValue={lancamento?.descricao} maxLength={80} required />
          </label>
        )}
        {tipo !== 'transferencia' && (
          <label>
            Comércio
            <input name="comercio" defaultValue={lancamento?.comercio ?? ''} maxLength={60} />
          </label>
        )}
        <label>
          Data
          <input name="data" type="date" value={data} onChange={(e) => setData(e.target.value)} required />
        </label>
        {tipo === 'transferencia' ? (
          <>
            <Contas rotulo="De" nome="origem" contas={contas} inicial={transferencia?.conta_origem_id} />
            <Contas rotulo="Para" nome="destino" contas={contas} inicial={transferencia?.conta_destino_id ?? contas[1]?.id} />
          </>
        ) : (
          <>
            {/* A chave recria a lista quando o tipo muda, porque as categorias são outras */}
            <label key={tipo}>
              Categoria
              <select name="categoria" defaultValue={lancamento?.categoria_id ?? ''}>
                <option value="">Sem categoria</option>
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <Contas rotulo="Conta" nome="conta" contas={contas} inicial={lancamento?.conta_id ?? undefined} />
            <label className="marcar">
              <input type="checkbox" checked={pago} onChange={(e) => setPago(e.target.checked)} />
              {tipo === 'receita' ? 'Já recebi' : 'Já paguei'}
            </label>
            <label>
              Observação
              <input name="observacao" defaultValue={lancamento?.observacao ?? ''} maxLength={200} />
            </label>
          </>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          {item && (
            <button type="button" className="discreto" disabled={salvando}
              onClick={() => confirmando ? concluir(supabase.from(tabela).delete().eq('id', item.id)) : setConfirmando(true)}>
              {confirmando ? 'Confirmar: apagar de vez' : 'Apagar'}
            </button>
          )}
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <button className="principal" disabled={salvando}>Salvar</button>
        </div>
      </form>
    </Janela>
  )
}

function Contas({ rotulo, nome, contas, inicial }: { rotulo: string; nome: string; contas: Opcao[]; inicial?: string }) {
  return (
    <label>
      {rotulo}
      <select name={nome} defaultValue={inicial ?? contas[0].id}>
        {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
    </label>
  )
}
