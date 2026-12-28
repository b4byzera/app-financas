import { useState, type FormEvent } from 'react'
import { pintar, TOM_DIVIDA, TOM_NEUTRO, tomDoLancamento } from '../cores'
import { mesNaFrase } from '../datas'
import { formatarReais, lerReais, letrasDe, paraCampo, somar } from '../dinheiro'
import { Icone, iconeDaCategoria } from '../Icone'
import { Janela } from '../Janela'
import { buscarMes, buscarOpcoes, gastosPorCategoria } from '../lancamentos'
import { buscarLimites, limitesDoMes } from '../orcamento'
import { supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { useGravar } from '../useGravar'
import { CampoValor } from './FormularioLancamento'
import { Mes, Topo } from './partes'

const buscar = async (mes: string) => {
  const [opcoes, limites, itens] = await Promise.all([buscarOpcoes(), buscarLimites(), buscarMes(mes)])
  const valendo = limitesDoMes(limites, mes)
  const gastos = new Map(gastosPorCategoria(itens).map((g) => [g.categoria_id, g.total]))
  return opcoes.categorias
    .filter((c) => c.tipo === 'despesa' && (!c.arquivada || gastos.has(c.id)))
    .map((categoria) => ({ categoria, limite: valendo.get(categoria.id), gasto: gastos.get(categoria.id) ?? 0 }))
}
type Linha = Awaited<ReturnType<typeof buscar>>[number]

export function Orcamento({ mes, aoMudarMes }: { mes: string; aoMudarMes: (mes: string) => void }) {
  const { dados, erro, recarregar } = useCarregar(() => buscar(mes), mes)
  const [editando, setEditando] = useState<Linha | null>(null)
  const com = dados?.filter((l) => l.limite) ?? []
  const sem = dados?.filter((l) => !l.limite) ?? []
  const total = formatarReais(somar(com.map((l) => l.limite!.limite)))
  const gasto = formatarReais(somar(com.map((l) => l.gasto)))
  const lista = (linhas: Linha[]) => <ul className="limites">{linhas.map((l) => <li key={l.categoria.id}><UmLimite {...l} aoAbrir={() => setEditando(l)} /></li>)}</ul>

  return (
    <>
      <Topo titulo="Orçamento" voltar />
      <Mes mes={mes} aoMudar={aoMudarMes}><small>Limite de gastos</small></Mes>
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {!dados && !erro && <p className="carregando">Carregando…</p>}
      {dados?.length === 0 && (
        <div className="vazio"><p>O limite é por categoria. Crie as categorias de saída primeiro.</p><a className="botao" href="#categorias">Ir para Categorias</a></div>
      )}
      {com.length > 0 && (
        <section className="secao">
          <dl className="placar sem-margem">
            <div style={pintar(TOM_DIVIDA)}><dt>Gastou</dt><dd className="num" style={letrasDe(gasto)}>{gasto}</dd></div>
            <div style={pintar(TOM_NEUTRO)}><dt>Limite</dt><dd className="num" style={letrasDe(total)}>{total}</dd></div>
          </dl>
        </section>
      )}
      {com.length > 0 && <section className="secao"><h2>Com limite</h2>{lista(com)}</section>}
      {sem.length > 0 && (
        <section className="secao">
          <h2>Sem limite</h2>
          {com.length === 0 && <p className="nota">Toque em uma categoria e diga quanto quer gastar nela por mês.</p>}
          {lista(sem)}
        </section>
      )}
      {editando && <Formulario linha={editando} mes={mes} aoFechar={() => setEditando(null)} aoSalvar={() => { setEditando(null); recarregar() }} />}
    </>
  )
}

function UmLimite({ categoria, limite, gasto, aoAbrir }: Linha & { aoAbrir: () => void }) {
  const falta = limite && somar([limite.limite, -gasto])
  return (
    <button style={pintar(tomDoLancamento('despesa', categoria.cor))} onClick={aoAbrir}>
      <span className="selo"><Icone nome={iconeDaCategoria(categoria.nome, false)} /></span>
      <span>
        <strong>{categoria.nome}</strong><br />
        {limite ? `${formatarReais(gasto)} de ${formatarReais(limite.limite)}` : `Gastou ${formatarReais(gasto)}`}
      </span>
      {limite && (
        <>
          <span className="barra"><span style={{ width: `${Math.min(100, (gasto / limite.limite) * 100)}%` }} /></span>
          <span className="soma">
            {falta! < 0
              ? <strong className="passou"><Icone nome="alerta" tamanho={18} />Passou {formatarReais(-falta!)}</strong>
              : falta === 0 ? 'Chegou no limite' : `Ainda pode gastar ${formatarReais(falta!)}`}
          </span>
        </>
      )}
    </button>
  )
}

function Formulario({ linha: { categoria, limite, gasto }, mes, aoFechar, aoSalvar }: { linha: Linha; mes: string; aoFechar: () => void; aoSalvar: () => void }) {
  const { erro, setErro, salvando, gravar } = useGravar()
  const nome = mesNaFrase(mes)

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const valor = lerReais(String(new FormData(evento.currentTarget).get('limite')))
    if (valor === null || valor <= 0) return setErro('Escreva um valor maior que zero, como 500,00.')
    // Um limite que já valia de um mês anterior continua valendo naqueles meses
    void gravar(limite?.mes === mes
      ? supabase.from('orcamentos').update({ limite: valor }).eq('id', limite.id)
      : supabase.from('orcamentos').insert({ categoria_id: categoria.id, mes: `${mes}-01`, limite: valor }), aoSalvar)
  }

  return (
    <Janela titulo={categoria.nome} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <div className="azul janela-valor">
          <CampoValor name="limite" rotulo="Limite por mês" defaultValue={limite ? paraCampo(limite.limite) : ''} data-foco />
        </div>
        <div className="corpo">
          <p>Você gastou {formatarReais(gasto)} em {nome}. O limite vale de {nome} em diante.</p>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <div className="acoes">
            {limite && <button type="button" disabled={salvando} onClick={() => gravar(supabase.from('orcamentos').delete().eq('categoria_id', categoria.id), aoSalvar)}>Tirar limite</button>}
            <button className="principal" disabled={salvando}>Salvar</button>
          </div>
        </div>
      </form>
    </Janela>
  )
}
