import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { explicarErro, supabase } from '../supabase'
import { formatarReais, lerReais, paraCampo, somar } from '../dinheiro'
import { Janela } from '../Janela'

const tipos = { corrente: 'Conta corrente', poupanca: 'Poupança', dinheiro: 'Dinheiro', investimento: 'Investimento' }
type Tipo = keyof typeof tipos
type Conta = { id: string; nome: string; tipo: Tipo; saldo_inicial: number; arquivada: boolean; saldo: number }

export function Contas() {
  const [contas, setContas] = useState<Conta[]>()
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState<Conta | 'nova' | null>(null)

  const carregar = useCallback(async () => {
    const [lista, saldos] = await Promise.all([
      supabase.from('contas').select('id, nome, tipo, saldo_inicial, arquivada').order('nome'),
      supabase.from('saldos_contas').select('conta_id, saldo'),
    ])
    const falha = lista.error ?? saldos.error
    if (falha) return setErro(explicarErro(falha))
    const porConta = new Map(saldos.data!.map((s) => [s.conta_id, Number(s.saldo)]))
    setContas(lista.data!.map((c) => ({ ...c, saldo_inicial: Number(c.saldo_inicial), saldo: porConta.get(c.id) ?? 0 })) as Conta[])
    setErro('')
  }, [])

  useEffect(() => { void carregar() }, [carregar])

  const ativas = contas?.filter((c) => !c.arquivada) ?? []
  const arquivadas = contas?.filter((c) => c.arquivada) ?? []

  return (
    <>
      <header className="topo">
        <h1>Contas</h1>
        <button className="principal" onClick={() => setEditando('nova')}>Nova conta</button>
      </header>
      {erro && <p className="erro" role="alert">{erro} <button onClick={carregar}>Tentar de novo</button></p>}
      {!contas && !erro && <p className="carregando">Carregando…</p>}
      {contas && ativas.length === 0 && (
        <p className="vazio">Cadastre a primeira conta com o saldo que ela tem hoje. Pode ser o banco, a poupança ou o dinheiro da carteira.</p>
      )}
      {ativas.length > 0 && (
        <>
          <p className="total">
            <span>Você tem</span>
            <strong>{formatarReais(somar(ativas.map((c) => c.saldo)))}</strong>
          </p>
          <Lista contas={ativas} aoAbrir={setEditando} />
        </>
      )}
      {arquivadas.length > 0 && (
        <details>
          <summary>Arquivadas ({arquivadas.length})</summary>
          <Lista contas={arquivadas} aoAbrir={setEditando} />
        </details>
      )}
      {editando && (
        <Formulario
          conta={editando === 'nova' ? null : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => { setEditando(null); void carregar() }}
        />
      )}
    </>
  )
}

function Lista({ contas, aoAbrir }: { contas: Conta[]; aoAbrir: (c: Conta) => void }) {
  return (
    <ul className="cedulas">
      {contas.map((c) => (
        <li key={c.id}>
          <button className={`cedula ${c.tipo}`} onClick={() => aoAbrir(c)}>
            <span className="nome">{c.nome}</span>
            <span className="tipo">{tipos[c.tipo]}</span>
            <span className="saldo">{formatarReais(c.saldo)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Formulario({ conta, aoFechar, aoSalvar }: { conta: Conta | null; aoFechar: () => void; aoSalvar: () => void }) {
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function gravar(dados: Partial<Omit<Conta, 'id' | 'saldo'>>) {
    setSalvando(true)
    const { error } = conta
      ? await supabase.from('contas').update(dados).eq('id', conta.id)
      : await supabase.from('contas').insert(dados)
    setSalvando(false)
    if (error) setErro(explicarErro(error))
    else aoSalvar()
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const nome = String(campos.get('nome')).trim()
    const saldo_inicial = lerReais(String(campos.get('saldo')))
    if (!nome) return setErro('Dê um nome para a conta.')
    if (saldo_inicial === null) return setErro('Escreva o saldo como 1.234,56.')
    void gravar({ nome, tipo: campos.get('tipo') as Tipo, saldo_inicial })
  }

  return (
    <Janela titulo={conta ? 'Editar conta' : 'Nova conta'} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <label>
          Nome
          <input name="nome" defaultValue={conta?.nome} maxLength={60} required autoFocus />
        </label>
        <label>
          Tipo
          <select name="tipo" defaultValue={conta?.tipo ?? 'corrente'}>
            {Object.entries(tipos).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        <label>
          {conta ? 'Saldo inicial (R$)' : 'Saldo de hoje (R$)'}
          {/* Teclado de texto: o numérico do iPhone não tem o sinal de menos */}
          <input name="saldo" defaultValue={conta ? paraCampo(conta.saldo_inicial) : ''} placeholder="0,00" required />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          {conta && (
            <button type="button" className="discreto" disabled={salvando} onClick={() => gravar({ arquivada: !conta.arquivada })}>
              {conta.arquivada ? 'Desarquivar' : 'Arquivar'}
            </button>
          )}
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <button className="principal" disabled={salvando}>Salvar</button>
        </div>
      </form>
    </Janela>
  )
}
