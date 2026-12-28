import { useState, type FormEvent } from 'react'
import { dadosMudaram } from '../avisos'
import { pintar, tomDoLancamento } from '../cores'
import { diaCurto, hoje, mesDe, numeroDoDia } from '../datas'
import { formatarReais, lerReais, letrasDe, paraCampo, somar } from '../dinheiro'
import { Icone, iconeDaCategoria } from '../Icone'
import { Janela } from '../Janela'
import { buscarOpcoes, type Opcoes, type TipoLancamento } from '../lancamentos'
import { ateQuando, avisoDoPassado, buscarMeses, buscarRecorrencias, proximaData, type Onde, type Recorrencia } from '../recorrencias'
import { supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { useGravar } from '../useGravar'
import { CampoValor, EscolherCategoria, EscolherMeses, EscolherOrigem } from './FormularioLancamento'
import { comSinal, Topo } from './partes'

const buscar = async () => {
  const [recorrencias, opcoes] = await Promise.all([buscarRecorrencias(), buscarOpcoes()])
  return { recorrencias, opcoes }
}
const grupos: { tipo: TipoLancamento; titulo: string; vazio: string }[] = [
  { tipo: 'despesa', titulo: 'Saídas', vazio: 'Nenhuma saída se repete. Cadastre o aluguel, a internet ou uma assinatura.' },
  { tipo: 'receita', titulo: 'Entradas', vazio: 'Nenhuma entrada se repete. Cadastre o salário, por exemplo.' },
]

export function TodoMes() {
  const { dados, erro, recarregar } = useCarregar(buscar, 'todo-mes')
  const [editando, setEditando] = useState<Recorrencia | 'nova' | null>(null)
  const fechar = () => setEditando(null)
  const ativas = dados?.recorrencias.filter((r) => proximaData(r)) ?? []
  const encerradas = dados?.recorrencias.filter((r) => !proximaData(r)) ?? []
  const cards = (itens: Recorrencia[]) => <ul className="cards">{itens.map((r) => <UmaConta key={r.id} r={r} opcoes={dados!.opcoes} aoAbrir={() => setEditando(r)} />)}</ul>

  return (
    <>
      <Topo titulo="Todo mês" voltar>
        <button className="principal" disabled={!dados} onClick={() => setEditando('nova')}><Icone nome="mais" tamanho={20} />Nova<span className="sr"> conta</span></button>
      </Topo>
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {!dados && !erro && <p className="carregando">Carregando…</p>}
      {dados && (
        <div className="colunas">
          {grupos.map((g) => {
            const itens = ativas.filter((r) => r.tipo === g.tipo)
            return (
              <section key={g.tipo} className="grupo">
                <h2>{g.titulo}</h2>
                {itens.length === 0 ? <p className="vazio">{g.vazio}</p> : (
                  <>
                    <p className="soma"><span>Total por mês</span><strong>{formatarReais(somar(itens.map((r) => r.valor)))}</strong></p>
                    {cards(itens)}
                  </>
                )}
              </section>
            )
          })}
        </div>
      )}
      {encerradas.length > 0 && <details><summary>Encerradas ({encerradas.length})</summary>{cards(encerradas)}</details>}
      {editando && dados && (
        <Formulario conta={editando === 'nova' ? null : editando} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={() => { fechar(); dadosMudaram() }} />
      )}
    </>
  )
}

function UmaConta({ r, opcoes, aoAbrir }: { r: Recorrencia; opcoes: Opcoes; aoAbrir: () => void }) {
  const categoria = opcoes.categorias.find((c) => c.id === r.categoria_id)
  const origem = [...opcoes.contas, ...opcoes.cartoes].find((c) => c.id === (r.conta_id ?? r.cartao_id))?.nome
  const proxima = proximaData(r)
  const entra = r.tipo === 'receita'
  const valor = comSinal(entra, r.valor)
  return (
    <li className="card" style={pintar(tomDoLancamento(r.tipo, categoria?.cor))}>
      <button className="abre" style={letrasDe(valor)} onClick={aoAbrir}>
        <span className="selo"><Icone nome={iconeDaCategoria(categoria?.nome ?? '', entra)} /></span>
        <span className="texto">
          <span className="titulo">{r.descricao}</span>
          <span>{[categoria?.nome ?? 'Sem categoria', origem].filter(Boolean).join(', ')}</span>
          <span>Todo dia {r.dia}{proxima && `, próxima em ${diaCurto(proxima)}`}{r.fim && `, até ${diaCurto(r.fim)}/${r.fim.slice(0, 4)}`}</span>
          <span className="num">{valor}</span>
        </span>
      </button>
    </li>
  )
}

function Formulario({ conta, opcoes, aoFechar, aoSalvar }: { conta: Recorrencia | null; opcoes: Opcoes; aoFechar: () => void; aoSalvar: () => void }) {
  const [tipo, setTipo] = useState<TipoLancamento>(conta?.tipo ?? 'despesa')
  const [categoria, setCategoria] = useState(conta?.categoria_id ?? null)
  const [texto, setTexto] = useState(conta ? paraCampo(conta.valor) : '')
  const valorLido = lerReais(texto)
  const meses = useCarregar(async () => (conta ? await buscarMeses(conta.id) : []), conta?.id ?? 'nova')
  const [onde, setOnde] = useState<Onde>('frente')
  const [confirmando, setConfirmando] = useState(false)
  const { erro, setErro, salvando, gravar } = useGravar()
  const contas = opcoes.contas.filter((c) => !c.arquivada || c.id === conta?.conta_id)
  const cartoes = tipo === 'despesa' ? opcoes.cartoes.filter((c) => !c.arquivado || c.id === conta?.cartao_id) : []
  const [escolhida, setOrigem] = useState(conta?.conta_id ?? conta?.cartao_id ?? '')
  const origem = [...contas, ...cartoes].find((c) => c.id === escolhida)?.id ?? (contas.length + cartoes.length === 1 ? contas[0]?.id : undefined) ?? ''
  const categorias = opcoes.categorias.filter((c) => c.tipo === tipo && (!c.arquivada || c.id === conta?.categoria_id))

  if (contas.length === 0) {
    return (
      <Janela titulo="Nova conta de todo mês" aoFechar={aoFechar}>
        <div className="corpo">
          <p>O dinheiro sai de uma conta ou entra nela. Cadastre a primeira conta para começar.</p>
          <div className="acoes"><a className="botao" href="#contas">Ir para Contas</a></div>
        </div>
      </Janela>
    )
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const campo = (nome: string) => String(campos.get(nome) ?? '').trim()
    const valor = lerReais(campo('valor'))
    const inicio = conta?.inicio ?? campo('inicio')
    const fim = campo('fim') || null
    if (valor === null || valor <= 0) {
      evento.currentTarget.querySelector<HTMLElement>('[name=valor]')!.focus()
      return setErro('Escreva um valor maior que zero, como 25,90.')
    }
    if (!campo('descricao')) return setErro('Dê um nome para a conta, como Aluguel.')
    if (!categoria && categorias.length > 0) return setErro('Escolha uma categoria.')
    if (fim && fim < inicio) return setErro('A última data não pode ser antes da primeira.')
    const noCartao = cartoes.some((c) => c.id === origem)
    void gravar(supabase.rpc('salvar_recorrencia', {
      p_id: conta?.id ?? null,
      p_dados: {
        todos: conta !== null && onde === 'todos' && valor !== conta.valor,
        tipo, valor, descricao: campo('descricao'), categoria_id: categoria, inicio, fim,
        conta_id: noCartao ? null : origem, cartao_id: noCartao ? origem : null,
        dia: conta ? Number(campo('dia')) : numeroDoDia(inicio),
      },
      p_hoje: hoje(), p_ate: ateQuando(),
    }), aoSalvar)
  }

  return (
    <Janela titulo={conta ? 'Editar conta de todo mês' : 'Nova conta de todo mês'} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <div className="azul janela-valor">
          {!conta && (
            <div className="escolha" role="radiogroup" aria-label="Tipo">
              {(['despesa', 'receita'] as const).map((t) => (
                <label key={t}><input type="radio" name="tipo" checked={tipo === t} onChange={() => { setTipo(t); setCategoria(null) }} />{t === 'despesa' ? 'Saída' : 'Entrada'}</label>
              ))}
            </div>
          )}
          <CampoValor name="valor" rotulo="Valor por mês" value={texto} onChange={(e) => setTexto(e.target.value)} data-foco={!conta} />
        </div>
        <div className="corpo">
          {conta && <p className="nota">O que você mudar vale para os próximos vencimentos. O que já passou ou já foi pago fica como está, a não ser que você mude o valor e escolha o contrário.</p>}
          {conta && valorLido !== null && valorLido > 0 && valorLido !== conta.valor && (
            <EscolherMeses opcoes={[['frente', 'Só nos próximos'], ['todos', 'Também nos que já passaram']]} onde={onde} aoEscolher={setOnde}
              aviso={onde === 'todos' ? meses.dados ? avisoDoPassado(meses.dados, valorLido, onde) : meses.erro || 'Conferindo os meses já pagos…' : null} />
          )}
          <label>
            Nome
            <input name="descricao" defaultValue={conta?.descricao} maxLength={80} autoComplete="off" required />
          </label>
          <EscolherCategoria categorias={categorias} escolhida={categoria} aoEscolher={setCategoria} />
          <EscolherOrigem contas={contas} cartoes={cartoes} valor={origem} aoEscolher={setOrigem} />
          <div className="dois">
            {conta ? (
              <label>
                Dia do mês
                <input name="dia" type="number" inputMode="numeric" min={1} max={31} defaultValue={conta.dia} required />
              </label>
            ) : (
              <label>
                Primeira data
                <input name="inicio" type="date" defaultValue={hoje()} min={`${mesDe(hoje())}-01`} required />
              </label>
            )}
            <label>
              Última data
              <input name="fim" type="date" defaultValue={conta?.fim ?? ''} aria-describedby="sem-fim" />
            </label>
          </div>
          <p id="sem-fim">Sem última data, a conta se repete até você parar.</p>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <div className="acoes">
            {conta && (
              <button type="button" disabled={salvando}
                onClick={() => confirmando ? gravar(supabase.rpc('apagar_recorrencia', { p_id: conta.id, p_hoje: hoje() }), aoSalvar) : setConfirmando(true)}>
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
