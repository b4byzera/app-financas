import { useState, type FormEvent } from 'react'
import { pintar, tomDoLancamento } from '../cores'
import { hoje } from '../datas'
import { lerReais, paraCampo } from '../dinheiro'
import { Icone, iconeDaCategoria } from '../Icone'
import { Janela } from '../Janela'
import type { Item, Opcao, Opcoes, TipoLancamento } from '../lancamentos'
import { explicarErro, supabase } from '../supabase'

type Tipo = TipoLancamento | 'transferencia'
const nomes: Record<Tipo, string> = { despesa: 'Saída', receita: 'Entrada', transferencia: 'Transferência' }
export type Salvo = { nome: string; valor: number; data: string }

type Props = { item: Item | null; opcoes: Opcoes; aoFechar: () => void; aoSalvar: (salvo?: Salvo) => void }

export function FormularioLancamento({ item, opcoes, aoFechar, aoSalvar }: Props) {
  const lancamento = item?.especie === 'lancamento' ? item : null
  const transferencia = item?.especie === 'transferencia' ? item : null
  const [tipo, setTipo] = useState<Tipo>(transferencia ? 'transferencia' : lancamento?.tipo ?? 'despesa')
  const [categoria, setCategoria] = useState<string | null>(lancamento?.categoria_id ?? null)
  const [data, setData] = useState(item?.data ?? hoje())
  // Sem escolha da pessoa, a data decide: o que é para o futuro nasce pendente
  const [pagoEscolhido, setPago] = useState<boolean | null>(lancamento?.pago ?? null)
  const pago = pagoEscolhido ?? data <= hoje()
  const [erro, setErro] = useState<{ campo: 'valor' | 'categoria' | 'geral'; texto: string } | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)

  const usadas = [lancamento?.conta_id, transferencia?.conta_origem_id, transferencia?.conta_destino_id]
  const contas = opcoes.contas.filter((c) => !c.arquivada || usadas.includes(c.id))
  const categorias = opcoes.categorias.filter((c) => c.tipo === tipo && (!c.arquivada || c.id === lancamento?.categoria_id))
  const tabela = tipo === 'transferencia' ? 'transferencias' : 'lancamentos'

  if (contas.length === 0) {
    return (
      <Janela titulo="Novo lançamento" aoFechar={aoFechar}>
        <div className="corpo">
          <p>Todo lançamento sai de uma conta ou entra nela. Cadastre a primeira conta para começar.</p>
          <div className="acoes"><a className="botao" href="#contas">Ir para Contas</a></div>
        </div>
      </Janela>
    )
  }

  // O banco exige uma descrição. Quando a pessoa não escreve uma, vale o comércio ou a categoria
  const automatica = (comercio: string | null, id: string | null) => comercio || opcoes.categorias.find((c) => c.id === id)?.nome || nomes[tipo]
  const descricaoEscrita = lancamento && lancamento.descricao !== automatica(lancamento.comercio, lancamento.categoria_id) ? lancamento.descricao : ''

  async function concluir(pedido: PromiseLike<{ error: { code?: string; message?: string } | null }>, salvo?: Salvo) {
    setSalvando(true)
    const { error } = await pedido
    setSalvando(false)
    if (error) setErro({ campo: 'geral', texto: explicarErro(error) })
    else aoSalvar(salvo)
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const campos = new FormData(formulario)
    const campo = (nome: string) => String(campos.get(nome) ?? '').trim()
    const valor = lerReais(campo('valor'))
    if (valor === null || valor <= 0) {
      formulario.querySelector<HTMLElement>('[name=valor]')!.focus()
      return setErro({ campo: 'valor', texto: 'Escreva um valor maior que zero, como 25,90.' })
    }
    let dados: object
    if (tipo === 'transferencia') {
      if (campo('origem') === campo('destino')) return setErro({ campo: 'geral', texto: 'Escolha duas contas diferentes.' })
      dados = { valor, data, conta_origem_id: campo('origem'), conta_destino_id: campo('destino') }
    } else {
      if (!categoria && categorias.length > 0) {
        formulario.querySelector<HTMLElement>('[name=categoria]')!.focus()
        return setErro({ campo: 'categoria', texto: 'Escolha uma categoria.' })
      }
      const comercio = campo('comercio') || null
      dados = {
        tipo, valor, data, pago, descricao: campo('descricao') || automatica(comercio, categoria), conta_id: campo('conta'),
        categoria_id: categoria, comercio, observacao: campo('observacao') || null,
      }
    }
    void concluir(item ? supabase.from(tabela).update(dados).eq('id', item.id) : supabase.from(tabela).insert(dados), { nome: nomes[tipo], valor, data })
  }

  const tipos: Tipo[] = transferencia ? [] : lancamento ? ['despesa', 'receita'] : ['despesa', 'receita', 'transferencia']
  const titulo = transferencia ? 'Editar transferência' : item ? 'Editar lançamento' : 'Novo lançamento'
  const mensagem = (campo: string) => erro?.campo === campo && <p className="erro com-icone" id={`erro-${campo}`} role="alert"><Icone nome="alerta" tamanho={20} />{erro.texto}</p>
  return (
    <Janela titulo={titulo} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <div className="azul janela-valor">
          {tipos.length > 0 && (
            <div className="escolha" role="radiogroup" aria-label="Tipo">
              {tipos.map((t) => (
                <label key={t}>
                  <input type="radio" name="tipo" checked={tipo === t} onChange={() => { setTipo(t); setCategoria(null); setErro(null) }} />
                  {nomes[t]}
                </label>
              ))}
            </div>
          )}
          <CampoValor name="valor" defaultValue={item ? paraCampo(item.valor) : ''} data-foco={!item} aria-invalid={erro?.campo === 'valor'} aria-describedby="erro-valor" />
          {mensagem('valor')}
        </div>
        <div className="corpo">
          {tipo !== 'transferencia' && (categorias.length > 0 ? (
            <fieldset className="categorias" aria-describedby="erro-categoria">
              <legend>Categoria</legend>
              {categorias.map((c) => (
                <label key={c.id} style={pintar(tomDoLancamento(c.tipo, c.cor))}>
                  <input type="radio" name="categoria" checked={categoria === c.id} onChange={() => { setCategoria(c.id); setErro(null) }} />
                  <Icone nome={iconeDaCategoria(c.nome, c.tipo === 'receita')} />{c.nome}
                </label>
              ))}
            </fieldset>
          ) : <p>Nenhuma categoria ainda. <a href="#categorias">Criar categorias</a></p>)}
          {mensagem('categoria')}
          {tipo !== 'transferencia' && (
            <label>
              Nome do comércio
              <input name="comercio" defaultValue={lancamento?.comercio ?? ''} maxLength={60} autoComplete="off" />
            </label>
          )}
          <div className="dois">
            <label>
              Data
              <input name="data" type="date" value={data} onChange={(e) => setData(e.target.value)} required />
            </label>
            {tipo !== 'transferencia' && <Contas rotulo="Conta" nome="conta" contas={contas} inicial={lancamento?.conta_id ?? undefined} />}
          </div>
          {tipo === 'transferencia' ? (
            <div className="dois">
              <Contas rotulo="De" nome="origem" contas={contas} inicial={transferencia?.conta_origem_id} />
              <Contas rotulo="Para" nome="destino" contas={contas} inicial={transferencia?.conta_destino_id ?? contas[1]?.id} />
            </div>
          ) : (
            <>
              <label className="chave">
                {tipo === 'receita' ? 'Já recebi' : 'Já paguei'}
                <input type="checkbox" role="switch" checked={pago} onChange={(e) => setPago(e.target.checked)} />
              </label>
              <details open={Boolean(descricaoEscrita || lancamento?.observacao)}>
                <summary>Mais detalhes</summary>
                <label>
                  Descrição
                  <input name="descricao" defaultValue={descricaoEscrita} maxLength={80} />
                </label>
                <label>
                  Observação
                  <input name="observacao" defaultValue={lancamento?.observacao ?? ''} maxLength={200} />
                </label>
              </details>
            </>
          )}
          {mensagem('geral')}
          <div className="acoes">
            {item && (
              <button type="button" disabled={salvando}
                onClick={() => confirmando ? concluir(supabase.from(tabela).delete().eq('id', item.id)) : setConfirmando(true)}>
                <Icone nome="excluir" tamanho={20} />{confirmando ? 'Apagar mesmo?' : 'Apagar'}
              </button>
            )}
            <button className="principal" disabled={salvando}>Salvar</button>
          </div>
        </div>
      </form>
    </Janela>
  )
}

export function CampoValor({ rotulo = 'Valor', ...props }: { rotulo?: string } & React.ComponentProps<'input'>) {
  return (
    <label className="campo-valor">
      {rotulo}
      <span><span aria-hidden="true">R$</span><input inputMode="decimal" autoComplete="off" placeholder="0,00" {...props} /></span>
    </label>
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
