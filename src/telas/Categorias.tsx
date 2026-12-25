import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { pintar, tomDoLancamento, TONS_SAIDA, VERDE_ENTRADA } from '../cores'
import { Icone, iconeDaCategoria } from '../Icone'
import { explicarErro, supabase } from '../supabase'
import { Janela } from '../Janela'
import { Topo } from './partes'

type Tipo = 'despesa' | 'receita'
type Categoria = { id: string; nome: string; tipo: Tipo; cor: string | null; arquivada: boolean }

const grupos: { tipo: Tipo; titulo: string }[] = [
  { tipo: 'despesa', titulo: 'Saídas' },
  { tipo: 'receita', titulo: 'Entradas' },
]

const novaDe = { despesa: 'Nova categoria de saída', receita: 'Nova categoria de entrada' }

const comuns: Pick<Categoria, 'nome' | 'tipo' | 'cor'>[] = [
  { nome: 'Moradia', tipo: 'despesa', cor: '#6527B6' },
  { nome: 'Mercado', tipo: 'despesa', cor: '#D2800C' },
  { nome: 'Restaurantes', tipo: 'despesa', cor: '#E21409' },
  { nome: 'Transporte', tipo: 'despesa', cor: '#0E9CE3' },
  { nome: 'Saúde', tipo: 'despesa', cor: '#E05EA9' },
  { nome: 'Lazer', tipo: 'despesa', cor: '#683B00' },
  { nome: 'Outras despesas', tipo: 'despesa', cor: '#575F7B' },
  { nome: 'Salário', tipo: 'receita', cor: VERDE_ENTRADA },
  { nome: 'Outras entradas', tipo: 'receita', cor: VERDE_ENTRADA },
]

export function Categorias() {
  const [categorias, setCategorias] = useState<Categoria[]>()
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState<Categoria | Tipo | null>(null)
  const [criando, setCriando] = useState(false)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('categorias').select('id, nome, tipo, cor, arquivada').order('nome')
    if (error) return setErro(explicarErro(error))
    setCategorias(data as Categoria[])
    setErro('')
  }, [])

  useEffect(() => { void carregar() }, [carregar])

  async function criarComuns() {
    setCriando(true)
    const { error } = await supabase.from('categorias').insert(comuns)
    setCriando(false)
    if (error) setErro(explicarErro(error))
    else void carregar()
  }

  const arquivadas = categorias?.filter((c) => c.arquivada) ?? []

  return (
    <>
      <Topo titulo="Categorias" voltar />
      {erro && <p className="erro" role="alert">{erro} <button onClick={carregar}>Tentar de novo</button></p>}
      {!categorias && !erro && <p className="carregando">Carregando…</p>}
      {categorias?.length === 0 && (
        <div className="vazio">
          <p>As categorias mostram para onde vai o dinheiro. Comece com uma lista pronta e ajuste depois, ou crie as suas.</p>
          <button className="principal" disabled={criando} onClick={criarComuns}>Usar lista pronta</button>
        </div>
      )}
      {categorias && (
        <div className="colunas">
          {grupos.map((g) => (
            <section key={g.tipo}>
              <h2>{g.titulo}</h2>
              <Lista itens={categorias.filter((c) => c.tipo === g.tipo && !c.arquivada)} aoAbrir={setEditando} />
              <button onClick={() => setEditando(g.tipo)}><Icone nome="mais" tamanho={20} />{novaDe[g.tipo]}</button>
            </section>
          ))}
        </div>
      )}
      {arquivadas.length > 0 && (
        <details>
          <summary>Arquivadas ({arquivadas.length})</summary>
          <Lista itens={arquivadas} aoAbrir={setEditando} />
        </details>
      )}
      {editando && (
        <Formulario
          alvo={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => { setEditando(null); void carregar() }}
        />
      )}
    </>
  )
}

function Lista({ itens, aoAbrir }: { itens: Categoria[]; aoAbrir: (c: Categoria) => void }) {
  return (
    <ul className="paleta">
      {itens.map((c) => (
        <li key={c.id}>
          <button style={pintar(tomDoLancamento(c.tipo, c.cor))} onClick={() => aoAbrir(c)}>
            <Icone nome={iconeDaCategoria(c.nome, c.tipo === 'receita')} />
            {c.nome}
          </button>
        </li>
      ))}
    </ul>
  )
}

function Formulario({ alvo, aoFechar, aoSalvar }: { alvo: Categoria | Tipo; aoFechar: () => void; aoSalvar: () => void }) {
  const categoria = typeof alvo === 'string' ? null : alvo
  const tipo = typeof alvo === 'string' ? alvo : alvo.tipo
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function gravar(dados: Partial<Omit<Categoria, 'id'>>) {
    setSalvando(true)
    const { error } = categoria
      ? await supabase.from('categorias').update(dados).eq('id', categoria.id)
      : await supabase.from('categorias').insert({ ...dados, tipo })
    // Lançamento sem descrição leva o nome da categoria: ao trocar o nome, ele acompanha
    const trocouNome = !error && categoria && dados.nome && dados.nome !== categoria.nome
    const acerto = trocouNome
      ? await supabase.from('lancamentos').update({ descricao: dados.nome }).eq('categoria_id', categoria.id).eq('descricao', categoria.nome)
      : null
    setSalvando(false)
    if (acerto?.error) return setErro(explicarErro(acerto.error))
    if (error) setErro(explicarErro(error))
    else aoSalvar()
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const nome = String(campos.get('nome')).trim()
    if (!nome) return setErro('Dê um nome para a categoria.')
    void gravar({ nome, cor: tipo === 'receita' ? VERDE_ENTRADA : String(campos.get('cor') ?? categoria?.cor ?? TONS_SAIDA[0].forte) })
  }

  const titulo = categoria ? 'Editar categoria' : novaDe[tipo]
  return (
    <Janela titulo={titulo} aoFechar={aoFechar}>
      <form className="corpo" onSubmit={enviar}>
        <label>
          Nome
          <input name="nome" defaultValue={categoria?.nome} maxLength={40} required autoFocus />
        </label>
        {tipo === 'despesa' && <fieldset className="categorias">
          <legend>Cor dos cards</legend>
          {TONS_SAIDA.map((t) => (
            <label key={t.forte} style={pintar(t)}>
              <input type="radio" name="cor" value={t.forte} defaultChecked={t.forte === tomDoLancamento('despesa', categoria ? categoria.cor : TONS_SAIDA[0].forte).forte} />
              {t.nome}
            </label>
          ))}
        </fieldset>}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          {categoria && (
            <button type="button" disabled={salvando} onClick={() => gravar({ arquivada: !categoria.arquivada })}>
              {categoria.arquivada ? 'Desarquivar' : 'Arquivar'}
            </button>
          )}
          <button className="principal" disabled={salvando}>Salvar</button>
        </div>
      </form>
    </Janela>
  )
}
