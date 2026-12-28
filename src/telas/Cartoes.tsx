import { useState, type FormEvent } from 'react'
import { usadoDoCartao, type Cartao, type Fatura } from '../cartoes'
import { hoje } from '../datas'
import { formatarReais, lerReais, paraCampo } from '../dinheiro'
import { Icone } from '../Icone'
import { Janela } from '../Janela'
import { buscarOpcoes, type Item, type Opcoes } from '../lancamentos'
import { supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { useGravar } from '../useGravar'
import { FormularioLancamento } from './FormularioLancamento'
import { JanelaFatura } from './JanelaFatura'
import { Card, Folha, Topo } from './partes'

export function Cartoes() {
  const { dados: opcoes, erro, recarregar } = useCarregar(buscarOpcoes, 'cartoes')
  const [editando, setEditando] = useState<Cartao | 'novo' | null>(null)
  const [aberto, setAberto] = useState<Fatura | Item | null>(null)
  const fechar = () => { setEditando(null); setAberto(null) }
  const salvou = () => { fechar(); recarregar() }
  const lista = (arquivado: boolean) => opcoes?.cartoes.filter((c) => c.arquivado === arquivado)
    .map((c) => <UmCartao key={c.id} cartao={c} opcoes={opcoes} aoEditar={() => setEditando(c)} aoAbrir={setAberto} />) ?? []
  const arquivados = lista(true)

  return (
    <>
      <Topo titulo="Cartões" voltar>
        <button className="principal" onClick={() => setEditando('novo')}><Icone nome="mais" tamanho={20} />Novo<span className="sr"> cartão</span></button>
      </Topo>
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {!opcoes && !erro && <p className="carregando">Carregando…</p>}
      {opcoes?.cartoes.length === 0 && (
        <p className="vazio">Cadastre o cartão com o dia em que a fatura fecha e o dia em que vence. Depois, escolha o cartão ao registrar uma saída.</p>
      )}
      <div className="colunas">{lista(false)}</div>
      {arquivados.length > 0 && <details><summary>Arquivados ({arquivados.length})</summary><div className="colunas">{arquivados}</div></details>}
      {editando && <Formulario cartao={editando === 'novo' ? null : editando} aoFechar={fechar} aoSalvar={salvou} />}
      {aberto && opcoes && (aberto.especie === 'fatura'
        ? <JanelaFatura fatura={aberto} opcoes={opcoes} aoFechar={fechar} aoSalvar={salvou} aoAbrir={setAberto} />
        : <FormularioLancamento item={aberto} opcoes={opcoes} aoFechar={fechar} aoSalvar={salvou} />)}
    </>
  )
}

function UmCartao({ cartao, opcoes, aoEditar, aoAbrir }: { cartao: Cartao; opcoes: Opcoes; aoEditar: () => void; aoAbrir: (f: Fatura) => void }) {
  const faturas = opcoes.faturas.filter((f) => f.cartao_id === cartao.id && f.total > 0)
  const abertas = faturas.filter((f) => f.em_aberto > 0)
  const pagas = faturas.filter((f) => f.em_aberto <= 0).reverse()
  const usado = usadoDoCartao(cartao.id, faturas)
  const folhas = (itens: Fatura[]) => (
    <div className="folhas">
      {itens.map((f) => (
        <Folha key={f.id} dia={f.vence_em} hoje={hoje()} comMes>
          <Card item={f} opcoes={opcoes} hoje={hoje()} aoAbrir={aoAbrir} aoPagar={aoAbrir} />
        </Folha>
      ))}
    </div>
  )
  return (
    <section className="cartao">
      <header>
        <h2>{cartao.nome}</h2>
        <button onClick={aoEditar}>Editar<span className="sr"> cartão {cartao.nome}</span></button>
      </header>
      {cartao.limite ? (
        <>
          <p className="soma"><span>Usado <strong>{formatarReais(usado)}</strong></span><span>{usado > cartao.limite ? <>Passou do limite de {formatarReais(cartao.limite)}</> : <>Livre <strong>{formatarReais(cartao.limite - usado)}</strong> de {formatarReais(cartao.limite)}</>}</span></p>
          <span className="barra"><span style={{ width: `${Math.min(100, (usado / cartao.limite) * 100)}%` }} /></span>
        </>
      ) : <p>Usado <strong>{formatarReais(usado)}</strong></p>}
      {abertas.length === 0 && <p className="vazio">Nenhuma fatura para pagar.</p>}
      {folhas(abertas.slice(0, 3))}
      {abertas.length > 3 && <details><summary>Próximas faturas ({abertas.length - 3})</summary>{folhas(abertas.slice(3))}</details>}
      {pagas.length > 0 && <details><summary>Faturas pagas ({pagas.length})</summary>{folhas(pagas)}</details>}
    </section>
  )
}

function Formulario({ cartao, aoFechar, aoSalvar }: { cartao: Cartao | null; aoFechar: () => void; aoSalvar: () => void }) {
  const { erro, setErro, salvando, gravar } = useGravar()
  const salvar = (dados: Partial<Cartao>) => gravar(
    cartao ? supabase.from('cartoes').update(dados).eq('id', cartao.id) : supabase.from('cartoes').insert(dados), aoSalvar,
  )

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const campo = (nome: string) => String(campos.get(nome)).trim()
    const limite = campo('limite') ? lerReais(campo('limite')) : null
    if (!campo('nome')) return setErro('Dê um nome para o cartão.')
    if (campo('limite') && (limite === null || limite < 0)) return setErro('Escreva o limite como 1.234,56 ou deixe vazio.')
    void salvar({ nome: campo('nome'), limite, dia_fechamento: Number(campo('fecha')), dia_vencimento: Number(campo('vence')) })
  }

  return (
    <Janela titulo={cartao ? 'Editar cartão' : 'Novo cartão'} aoFechar={aoFechar}>
      <form className="corpo" onSubmit={enviar}>
        <label>
          Nome
          <input name="nome" defaultValue={cartao?.nome} maxLength={40} required data-foco />
        </label>
        <div className="dois">
          <label>
            Dia que fecha
            <input name="fecha" type="number" inputMode="numeric" min={1} max={31} defaultValue={cartao?.dia_fechamento} required />
          </label>
          <label>
            Dia que vence
            <input name="vence" type="number" inputMode="numeric" min={1} max={31} defaultValue={cartao?.dia_vencimento} required />
          </label>
        </div>
        <label>
          Limite (R$)
          <input name="limite" inputMode="decimal" autoComplete="off" defaultValue={cartao?.limite ? paraCampo(cartao.limite) : ''} placeholder="0,00" />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          {cartao && <button type="button" disabled={salvando} onClick={() => salvar({ arquivado: !cartao.arquivado })}>{cartao.arquivado ? 'Desarquivar' : 'Arquivar'}</button>}
          <button className="principal" disabled={salvando}>Salvar</button>
        </div>
      </form>
    </Janela>
  )
}
