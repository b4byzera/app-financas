import { useState, type FormEvent } from 'react'
import { pintar, tomDoLancamento } from '../cores'
import { datasDaFatura, mesDaFatura, usadoDoCartao, type Cartao } from '../cartoes'
import { diaCurto, hoje, mesNaFrase } from '../datas'
import { formatarReais, lerReais, paraCampo } from '../dinheiro'
import { gerarParcelas } from '../emprestimos'
import { formaDe, formasDe, nomesDasFormas, type Forma } from '../formas'
import { Icone, iconeDaCategoria } from '../Icone'
import { Janela } from '../Janela'
import type { Item, Opcao, OpcaoCategoria, Opcoes, TipoLancamento } from '../lancamentos'
import { avisoDoPassado, buscarMeses, type Onde } from '../recorrencias'
import { supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { useGravar } from '../useGravar'

type Tipo = TipoLancamento | 'transferencia'
const nomes: Record<Tipo, string> = { despesa: 'Saída', receita: 'Entrada', transferencia: 'Transferência' }
export type Salvo = { nome: string; valor: number; data: string }

type Props = { item: Item | null; opcoes: Opcoes; aoFechar: () => void; aoSalvar: (salvo?: Salvo) => void }

type Resposta = PromiseLike<{ error: { code?: string; message?: string } | null }>
type Compra = { valor_total: number; parcelas: number; comprado_em: string }

async function buscarCompra(id: string): Promise<Compra> {
  const { data, error } = await supabase.from('compras_parceladas').select('valor_total, parcelas, comprado_em').eq('id', id)
  if (error) throw error
  if (!data[0]) throw new Error('Compra não encontrada')
  return { ...data[0], valor_total: Number(data[0].valor_total) } as Compra
}

/** Qualquer parcela abre a compra inteira, então os dados dela precisam chegar antes. */
export function FormularioLancamento(props: Props) {
  const id = props.item?.especie === 'lancamento' ? props.item.compra_parcelada_id : null
  const { dados, erro, recarregar } = useCarregar(async () => (id ? await buscarCompra(id) : null), id ?? 'sem-compra')
  if (!id || dados) return <Formulario {...props} compra={dados ?? null} />
  return (
    <Janela titulo="Editar compra" aoFechar={props.aoFechar}>
      <div className="corpo">
        {erro ? <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>
          : <p className="carregando">Carregando…</p>}
      </div>
    </Janela>
  )
}

function Formulario({ item, compra, opcoes, aoFechar, aoSalvar }: Props & { compra: Compra | null }) {
  const lancamento = item?.especie === 'lancamento' ? item : null
  const transferencia = item?.especie === 'transferencia' ? item : null
  const [tipo, setTipo] = useState<Tipo>(transferencia ? 'transferencia' : lancamento?.tipo ?? 'despesa')
  const [categoria, setCategoria] = useState<string | null>(lancamento?.categoria_id ?? null)
  const [data, setData] = useState(compra?.comprado_em ?? item?.data ?? hoje())
  const [texto, setTexto] = useState(item ? paraCampo(compra?.valor_total ?? item.valor) : '')
  const [parcelas, setParcelas] = useState(String(compra?.parcelas ?? 1))
  // Sem escolha da pessoa, a data decide: o que é para o futuro nasce pendente
  const [pagoEscolhido, setPago] = useState<boolean | null>(lancamento?.pago ?? null)
  const pago = pagoEscolhido ?? data <= hoje()
  const [erro, setErro] = useState<{ campo: 'valor' | 'categoria' | 'forma' | 'geral'; texto: string } | null>(null)
  const { erro: erroAoGravar, salvando, gravar } = useGravar()
  // O valor novo de uma conta que se repete pode ir para outros meses, se a pessoa quiser
  const repete = lancamento?.recorrencia_id ?? null
  const meses = useCarregar(async () => (repete ? await buscarMeses(repete) : []), repete ?? 'nao-repete')
  const [onde, setOnde] = useState<Onde>('mes')
  const [confirmando, setConfirmando] = useState(false)

  const usadas = [lancamento?.conta_id, transferencia?.conta_origem_id, transferencia?.conta_destino_id]
  const contas = opcoes.contas.filter((c) => !c.arquivada || usadas.includes(c.id))
  const categorias = opcoes.categorias.filter((c) => c.tipo === tipo && (!c.arquivada || c.id === lancamento?.categoria_id))
  const cartaoAtual = opcoes.faturas.find((f) => f.id === lancamento?.fatura_id)?.cartao_id
  const cartoes = tipo === 'despesa' ? opcoes.cartoes.filter((c) => !c.arquivado || c.id === cartaoAtual) : []
  const [origem, setOrigem] = useState(lancamento?.conta_id ?? cartaoAtual ?? '')
  // Lançamento antigo pode não ter forma. Aí valem todas as contas
  const [forma, setForma] = useState<Forma | null>(lancamento ? formaDe(lancamento, opcoes.contas) : null)
  const contasDaForma = forma === 'cartao' ? [] : contas.filter((c) => !forma || (c.tipo === 'dinheiro') === (forma === 'dinheiro'))
  // Com mais de uma opção, a pessoa escolhe: assim o lançamento não vai para o banco errado sem ela ver
  const escolher = <T extends { id: string }>(lista: T[]) => lista.find((c) => c.id === origem) ?? (lista.length === 1 ? lista[0] : undefined)
  const conta = escolher(contasDaForma)
  const cartao = forma === 'cartao' ? escolher(cartoes) : undefined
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

  /** Primeiro os outros meses, depois este. Se a segunda parte falhar, salvar de novo dá o mesmo resultado. */
  async function comOutrosMeses(valor: number, pedido: () => Resposta) {
    if (repete && onde !== 'mes' && valor !== lancamento!.valor) {
      const outros = await supabase.rpc('mudar_valor_recorrente', { p_item: item!.id, p_valor: valor, p_onde: onde })
      if (outros.error) return outros
    }
    return pedido()
  }
  const apagar = () => gravar(
    compra ? supabase.from('compras_parceladas').delete().eq('id', lancamento!.compra_parcelada_id!) : supabase.from(tabela).delete().eq('id', item!.id),
    () => aoSalvar(),
  )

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
      if (!forma && !lancamento) {
        formulario.querySelector<HTMLElement>('[name=forma]')!.focus()
        return setErro({ campo: 'forma', texto: 'Escolha a forma de pagamento.' })
      }
      if (forma === 'cartao' && !cartao) return setErro({ campo: 'geral', texto: 'Cadastre o cartão antes, em Mais.' })
      if (!cartao && !conta && forma !== 'dinheiro') return setErro({ campo: 'geral', texto: 'Cadastre a conta do banco antes, em Mais.' })
      const comercio = campo('comercio') || null
      const salvo = { nome: nomes[tipo], valor, data }
      const comuns = { valor, data, descricao: campo('descricao') || automatica(comercio, categoria), categoria_id: categoria, comercio, observacao: campo('observacao') || null }
      if (cartao) {
        const quantas = Number(parcelas)
        if (!Number.isInteger(quantas) || quantas < 1 || quantas > 99) return setErro({ campo: 'geral', texto: 'Escolha de 1 a 99 parcelas.' })
        setErro(null)
        return void gravar(comOutrosMeses(valor, () => supabase.rpc('salvar_compra', { p_item: item?.id ?? null, p_dados: { ...comuns, cartao_id: cartao.id, parcelas: quantas } })), () => aoSalvar(salvo))
      }
      dados = { ...comuns, tipo, pago, conta_id: conta?.id, fatura_id: null, forma: forma === 'dinheiro' || forma === 'cartao' ? null : forma }
    }
    setErro(null)
    const gravarItem = (linha: object) => item ? supabase.from(tabela).update(linha).eq('id', item.id) : supabase.from(tabela).insert(linha)
    /** O primeiro lançamento em dinheiro cria a conta dele. */
    async function comCarteira() {
      const id = crypto.randomUUID()
      const nova = await supabase.from('contas').insert({ id, nome: 'Dinheiro', tipo: 'dinheiro', saldo_inicial: 0 })
      return nova.error ? nova : gravarItem({ ...dados, conta_id: id })
    }
    void gravar(comOutrosMeses(valor, () => forma === 'dinheiro' && !conta && tipo !== 'transferencia' ? comCarteira() : gravarItem(dados)), () => aoSalvar({ nome: nomes[tipo], valor, data }))
  }

  const tipos: Tipo[] = transferencia ? [] : compra ? [] : lancamento ? ['despesa', 'receita'] : ['despesa', 'receita', 'transferencia']
  const titulo = transferencia ? 'Editar transferência' : compra ? 'Editar compra' : item ? 'Editar lançamento' : 'Novo lançamento'
  const mensagem = (campo: string) => erro?.campo === campo && <p className="erro com-icone" id={`erro-${campo}`} role="alert"><Icone nome="alerta" tamanho={20} />{erro.texto}</p>
  const valorLido = lerReais(texto)
  const quantas = Number(parcelas)
  return (
    <Janela titulo={titulo} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <div className="azul janela-valor">
          {tipos.length > 0 && (
            <div className="escolha" role="radiogroup" aria-label="Tipo">
              {tipos.map((t) => (
                <label key={t}>
                  <input type="radio" name="tipo" checked={tipo === t} onChange={() => { setTipo(t); setCategoria(null); setErro(null)
                    if (t === 'transferencia' || (forma && !formasDe[t].includes(forma))) setForma(null)
                  }} />
                  {nomes[t]}
                </label>
              ))}
            </div>
          )}
          <CampoValor name="valor" value={texto} onChange={(e) => setTexto(e.target.value)} data-foco={!item} aria-invalid={erro?.campo === 'valor'} aria-describedby="erro-valor" />
          {mensagem('valor')}
        </div>
        <div className="corpo">
          {compra && <p className="nota">Compra em {compra.parcelas} parcelas. O que você mudar aqui vale para todas.</p>}
          {lancamento?.recorrencia_id && <p className="nota">Repete todo mês. O que você mudar aqui vale só para este mês. Se mudar o valor, você escolhe em quais meses.</p>}
          {repete && valorLido !== null && valorLido > 0 && valorLido !== lancamento!.valor && (
            <EscolherMeses opcoes={mesesPossiveis} onde={onde} aoEscolher={setOnde}
              aviso={onde === 'mes' ? null : meses.dados ? avisoDoPassado(meses.dados, valorLido, onde, lancamento!) : meses.erro || 'Conferindo os meses já pagos…'} />
          )}
          {tipo !== 'transferencia' && <EscolherCategoria categorias={categorias} escolhida={categoria} aoEscolher={(id) => { setCategoria(id); setErro(null) }} />}
          {mensagem('categoria')}
          {tipo !== 'transferencia' && (
            <label>
              Nome do comércio
              <input name="comercio" defaultValue={lancamento?.comercio ?? ''} maxLength={60} autoComplete="off" />
            </label>
          )}
          {tipo !== 'transferencia' && !compra && (
            <fieldset className="meses formas" aria-describedby="erro-forma">
              <legend>{tipo === 'receita' ? 'Como você recebeu' : 'Forma de pagamento'}</legend>
              {formasDe[tipo].map((f) => (
                <label key={f}><input type="radio" name="forma" checked={forma === f} onChange={() => { setForma(f); setErro(null) }} />{nomesDasFormas[f]}</label>
              ))}
            </fieldset>
          )}
          {mensagem('forma')}
          {forma === 'dinheiro' && contasDaForma.length === 0 && <p className="nota">Depois, diga quanto você tem em dinheiro em Mais, Dinheiro.</p>}
          {forma === 'cartao' && cartoes.length === 0 && <p className="nota">Nenhum cartão cadastrado. <a href="#cartoes">Cadastrar cartão</a></p>}
          {forma && forma !== 'dinheiro' && forma !== 'cartao' && contasDaForma.length === 0 && <p className="nota">Nenhuma conta de banco cadastrada. <a href="#contas">Cadastrar conta</a></p>}
          <div className="dois">
            <label>
              Data
              <input name="data" type="date" value={data} onChange={(e) => setData(e.target.value)} required />
            </label>
            {tipo !== 'transferencia' && (forma || lancamento) && (forma === 'cartao' ? cartoes : contasDaForma).length > 0 && (
              <EscolherOrigem contas={contasDaForma} cartoes={forma === 'cartao' ? cartoes : []} valor={cartao?.id ?? conta?.id ?? ''} aoEscolher={setOrigem} />
            )}
          </div>
          {cartao && (
            <>
              <label>
                Parcelas
                <input type="number" inputMode="numeric" min={1} max={99} value={parcelas} onChange={(e) => setParcelas(e.target.value)} required />
              </label>
              {data && <NotaDaFatura cartao={cartao} data={data} valor={valorLido} parcelas={quantas} />}
              {cartao.limite !== null && <NotaDoLimite livre={cartao.limite - usadoDoCartao(cartao.id, opcoes.faturas)} compra={cartao.id === cartaoAtual ? null : valorLido} />}
            </>
          )}
          {tipo === 'transferencia' ? (
            <div className="dois">
              <Contas rotulo="De" nome="origem" contas={contas} inicial={transferencia?.conta_origem_id} />
              <Contas rotulo="Para" nome="destino" contas={contas} inicial={transferencia?.conta_destino_id ?? contas[1]?.id} />
            </div>
          ) : (
            <>
              {!cartao && (
                <label className="chave">
                  {tipo === 'receita' ? 'Já recebi' : 'Já paguei'}
                  <input type="checkbox" role="switch" checked={pago} onChange={(e) => setPago(e.target.checked)} />
                </label>
              )}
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
          {erroAoGravar && !erro && <p className="erro" role="alert">{erroAoGravar}</p>}
          <div className="acoes">
            {item && (
              <button type="button" disabled={salvando}
                onClick={() => confirmando ? void apagar() : setConfirmando(true)}>
                <Icone nome="excluir" tamanho={20} />{confirmando ? compra ? 'Apagar todas?' : 'Apagar mesmo?' : 'Apagar'}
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

export function EscolherCategoria({ categorias, escolhida, aoEscolher }: { categorias: OpcaoCategoria[]; escolhida: string | null; aoEscolher: (id: string) => void }) {
  if (categorias.length === 0) return <p>Nenhuma categoria ainda. <a href="#categorias">Criar categorias</a></p>
  return (
    <fieldset className="categorias" aria-describedby="erro-categoria">
      <legend>Categoria</legend>
      {categorias.map((c) => (
        <label key={c.id} style={pintar(tomDoLancamento(c.tipo, c.cor))}>
          <input type="radio" name="categoria" checked={escolhida === c.id} onChange={() => aoEscolher(c.id)} />
          <Icone nome={iconeDaCategoria(c.nome, c.tipo === 'receita')} />{c.nome}
        </label>
      ))}
    </fieldset>
  )
}

const mesesPossiveis: [Onde, string][] = [
  ['mes', 'Só neste mês'], ['frente', 'Deste mês para frente'], ['tras', 'Deste mês para trás'], ['todos', 'Em todos os meses'],
]

/** Aparece quando o valor de uma conta que se repete muda. Mês passado só muda se a pessoa escolher. */
export function EscolherMeses({ opcoes, onde, aviso, aoEscolher }: { opcoes: [Onde, string][]; onde: Onde; aviso: string | null; aoEscolher: (o: Onde) => void }) {
  return (
    <fieldset className="meses">
      <legend>Mudar o valor</legend>
      {opcoes.map(([valor, nome]) => (
        <label key={valor}><input type="radio" name="onde" checked={onde === valor} onChange={() => aoEscolher(valor)} />{nome}</label>
      ))}
      <p role="status" className="com-icone">{aviso && <><Icone nome="alerta" tamanho={20} />{aviso}</>}</p>
    </fieldset>
  )
}

/** De onde sai o dinheiro: uma conta ou um cartão. */
export function EscolherOrigem({ contas, cartoes, valor, aoEscolher }: { contas: Opcao[]; cartoes: Cartao[]; valor: string; aoEscolher: (id: string) => void }) {
  const opcoes = (itens: { id: string; nome: string }[]) => itens.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)
  return (
    <label>
      {cartoes.length === 0 ? 'Conta' : contas.length === 0 ? 'Cartão' : 'Conta ou cartão'}
      <select name="conta" value={valor} onChange={(e) => aoEscolher(e.target.value)} required>
        {!valor && <option value="" disabled>Escolha</option>}
        {cartoes.length > 0 && contas.length > 0 ? <optgroup label="Contas">{opcoes(contas)}</optgroup> : opcoes(contas)}
        {cartoes.length > 0 && contas.length > 0 ? <optgroup label="Cartões">{opcoes(cartoes)}</optgroup> : opcoes(cartoes)}
      </select>
    </label>
  )
}

function NotaDaFatura({ cartao, data, valor, parcelas }: { cartao: Cartao; data: string; valor: number | null; parcelas: number }) {
  const mes = mesDaFatura(data, cartao)
  const vence = diaCurto(datasDaFatura(mes, cartao).vence_em)
  if (!(parcelas > 1 && parcelas <= 99)) return <p className="nota">Entra na fatura de {mesNaFrase(mes)}, que vence em {vence}.</p>
  return (
    <p className="nota">
      {valor !== null && valor > 0 && <strong>{parcelas} vezes de {formatarReais(gerarParcelas(valor, parcelas, data)[0].valor)}. </strong>}
      A primeira entra na fatura de {mesNaFrase(mes)}, que vence em {vence}.
    </p>
  )
}

/** A compra parcelada usa o limite inteiro de uma vez e devolve conforme as faturas são pagas. */
function NotaDoLimite({ livre, compra }: { livre: number; compra: number | null }) {
  const resta = livre - (compra ?? 0)
  if (resta < 0) return <p className="nota com-icone"><Icone nome="alerta" tamanho={20} />Passa do limite do cartão em {formatarReais(-resta)}.</p>
  return <p className="nota">Limite livre {compra ? 'depois desta compra' : 'hoje'}: <strong>{formatarReais(resta)}</strong>.</p>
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
