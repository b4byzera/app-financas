import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { CORES_DESPESA, VERDE_ENTRADA } from '../cores'
import { explicarErro, supabase } from '../supabase'
import { Janela } from '../Janela'

type Tipo = 'despesa' | 'receita'
type Categoria = { id: string; nome: string; tipo: Tipo; cor: string | null; arquivada: boolean }

const grupos: { tipo: Tipo; titulo: string }[] = [
  { tipo: 'despesa', titulo: 'Despesas' },
  { tipo: 'receita', titulo: 'Receitas' },
]

const comuns: Pick<Categoria, 'nome' | 'tipo' | 'cor'>[] = [
  { nome: 'Moradia', tipo: 'despesa', cor: '#1F6F9F' },
  { nome: 'Mercado', tipo: 'despesa', cor: '#B03A78' },
  { nome: 'Restaurantes', tipo: 'despesa', cor: '#C2463A' },
  { nome: 'Transporte', tipo: 'despesa', cor: '#D99A1C' },
  { nome: 'Saúde', tipo: 'despesa', cor: '#7B4F9D' },
  { nome: 'Lazer', tipo: 'despesa', cor: '#A8642A' },
  { nome: 'Outras despesas', tipo: 'despesa', cor: '#66757F' },
  { nome: 'Salário', tipo: 'receita', cor: VERDE_ENTRADA },
  { nome: 'Outras receitas', tipo: 'receita', cor: VERDE_ENTRADA },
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
      <header className="topo"><h1>Categorias</h1></header>
      {erro && <p className="erro" role="alert">{erro} <button onClick={carregar}>Tentar de novo</button></p>}
      {!categorias && !erro && <p className="carregando">Carregando…</p>}
      {categorias?.length === 0 && (
        <div className="vazio">
          <p>As categorias mostram para onde vai o dinheiro. Comece com uma lista pronta e ajuste depois, ou crie as suas.</p>
          <button className="principal" disabled={criando} onClick={criarComuns}>Usar lista pronta</button>
        </div>
      )}
      {categorias && (
        <div className="grupos">
          {grupos.map((g) => (
            <section key={g.tipo}>
              <h2>{g.titulo}</h2>
              <Lista itens={categorias.filter((c) => c.tipo === g.tipo && !c.arquivada)} aoAbrir={setEditando} />
              <button onClick={() => setEditando(g.tipo)}>{g.tipo === 'despesa' ? 'Nova categoria de despesa' : 'Nova categoria de receita'}</button>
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
    <ul className="categorias">
      {itens.map((c) => (
        <li key={c.id}>
          <button onClick={() => aoAbrir(c)}>
            <i style={{ background: c.tipo === 'receita' ? VERDE_ENTRADA : c.cor ?? '#66757F' }} aria-hidden="true" />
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
    setSalvando(false)
    if (error) setErro(explicarErro(error))
    else aoSalvar()
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const nome = String(campos.get('nome')).trim()
    if (!nome) return setErro('Dê um nome para a categoria.')
    void gravar({ nome, cor: tipo === 'receita' ? VERDE_ENTRADA : String(campos.get('cor')) })
  }

  const titulo = categoria ? 'Editar categoria' : tipo === 'despesa' ? 'Nova categoria de despesa' : 'Nova categoria de receita'
  return (
    <Janela titulo={titulo} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <label>
          Nome
          <input name="nome" defaultValue={categoria?.nome} maxLength={40} required autoFocus />
        </label>
        {tipo === 'despesa' && <fieldset>
          <legend>Cor dos cards</legend>
          {CORES_DESPESA.map(([valor, nome]) => (
            <input key={valor} type="radio" name="cor" value={valor} aria-label={nome} title={nome}
              style={{ background: valor }} defaultChecked={valor === (categoria?.cor ?? '#1F6F9F')} />
          ))}
        </fieldset>}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          {categoria && (
            <button type="button" className="discreto" disabled={salvando} onClick={() => gravar({ arquivada: !categoria.arquivada })}>
              {categoria.arquivada ? 'Desarquivar' : 'Arquivar'}
            </button>
          )}
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <button className="principal" disabled={salvando}>Salvar</button>
        </div>
      </form>
    </Janela>
  )
}
