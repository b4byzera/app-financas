import { useState } from 'react'
import { pintar, TOM_DIVIDA, TOM_ENTRADA } from '../cores'
import { hoje, mesAbreviado, numeroDoDia } from '../datas'
import { formatarReais, letrasDe, somar } from '../dinheiro'
import { buscarParcelas, type Parcela } from '../emprestimos'
import { Icone } from '../Icone'
import { buscarOpcoes } from '../lancamentos'
import { useCarregar } from '../useCarregar'
import { FormularioEmprestimo, PagarParcela } from './FormularioEmprestimo'
import { Topo } from './partes'

const buscar = async () => {
  const [parcelas, opcoes] = await Promise.all([buscarParcelas(), buscarOpcoes()])
  const emprestimos = new Map<string, Parcela[]>()
  for (const p of parcelas) emprestimos.set(p.emprestimo_id, [...(emprestimos.get(p.emprestimo_id) ?? []), p])
  return { emprestimos: [...emprestimos.values()], opcoes }
}
const emAberto = (parcelas: Parcela[]) => parcelas.filter((p) => !p.pago_em)
const totalDe = (parcelas: Parcela[]) => somar(parcelas.map((p) => p.valor))

export function Emprestimos() {
  const { dados, erro, recarregar } = useCarregar(buscar, 'emprestimos')
  // null fecha a janela; { id: null } é um empréstimo novo
  const [editando, setEditando] = useState<{ id: string | null } | null>(null)
  const [pagando, setPagando] = useState<Parcela | null>(null)
  const fechar = () => { setEditando(null); setPagando(null) }
  const salvou = () => { fechar(); recarregar() }

  const abertos = dados?.emprestimos.filter((e) => emAberto(e).length > 0) ?? []
  const quitados = dados?.emprestimos.filter((e) => emAberto(e).length === 0) ?? []
  const do_ = (sentido: Parcela['sentido']) => abertos.filter((e) => e[0].sentido === sentido)
  const falta = (sentido: Parcela['sentido']) => formatarReais(totalDe(do_(sentido).flatMap(emAberto)))
  const lista = (itens: Parcela[][]) => itens.map((e) => (
    <Emprestimo key={e[0].emprestimo_id} parcelas={e} aoAbrir={() => setEditando({ id: e[0].emprestimo_id })} aoPagar={setPagando} />
  ))

  return (
    <>
      <Topo titulo="Empréstimos">
        <button className="principal" disabled={!dados} onClick={() => setEditando({ id: null })}><Icone nome="mais" tamanho={20} />Novo<span className="sr"> empréstimo</span></button>
      </Topo>
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {!dados && !erro && <p className="carregando">Carregando…</p>}
      {dados && (
        <>
          <dl className="placar">
            <div style={pintar(TOM_DIVIDA)}><dt>Você deve</dt><dd className="num" style={letrasDe(falta('pedi'))}>{falta('pedi')}</dd></div>
            <div style={pintar(TOM_ENTRADA)}><dt>Devem a você</dt><dd className="num" style={letrasDe(falta('emprestei'))}>{falta('emprestei')}</dd></div>
          </dl>
          <div className="colunas">
            <section><h2>Peguei emprestado</h2>{do_('pedi').length ? lista(do_('pedi')) : <p className="vazio">Você não deve a ninguém.</p>}</section>
            <section><h2>Emprestei</h2>{do_('emprestei').length ? lista(do_('emprestei')) : <p className="vazio">Ninguém deve a você.</p>}</section>
          </div>
        </>
      )}
      {quitados.length > 0 && <details><summary>Já quitados ({quitados.length})</summary><div className="colunas">{lista(quitados)}</div></details>}
      {editando && dados && <FormularioEmprestimo id={editando.id} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
      {pagando && dados && <PagarParcela parcela={pagando} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
    </>
  )
}

function Emprestimo({ parcelas, aoAbrir, aoPagar }: { parcelas: Parcela[]; aoAbrir: () => void; aoPagar: (p: Parcela) => void }) {
  const [{ pessoa, sentido, total }] = parcelas
  const pedi = sentido === 'pedi'
  const falta = totalDe(emAberto(parcelas))
  return (
    <article className="emprestimo">
      <header>
        <div>
          <h3>{pessoa}</h3>
          <p>{falta > 0 ? <>Faltam <strong>{formatarReais(falta)}</strong> de {formatarReais(totalDe(parcelas))}</> : <>{formatarReais(totalDe(parcelas))}, tudo {pedi ? 'pago' : 'recebido'}</>}</p>
        </div>
        <button onClick={aoAbrir}>Editar<span className="sr"> empréstimo de {pessoa}</span></button>
      </header>
      <ul style={pintar(pedi ? TOM_DIVIDA : TOM_ENTRADA)}>
        {parcelas.map((p) => {
          const outroAno = p.vence_em.slice(0, 4) !== hoje().slice(0, 4)
          const atrasada = !p.pago_em && p.vence_em < hoje()
          return (
            <li key={p.id} className={p.pago_em ? 'parcela paga' : pedi ? 'parcela escuro' : 'parcela'}>
              <span className="num">{numeroDoDia(p.vence_em)}</span>
              <span>{mesAbreviado(p.vence_em)}{outroAno && ` de ${p.vence_em.slice(0, 4)}`}</span>
              <strong className="valor" style={letrasDe(formatarReais(p.valor))}>{formatarReais(p.valor)}</strong>
              <span>{total > 1 ? `${p.numero} de ${total}` : 'À vista'}</span>
              {atrasada && <strong className="atraso">Atrasada</strong>}
              {p.pago_em
                ? <span className="feita"><Icone nome="certo" tamanho={18} />{pedi ? 'Paga' : 'Recebida'}</span>
                : <button className="pagar" onClick={() => aoPagar(p)}>{pedi ? 'Já paguei' : 'Já recebi'}<span className="sr"> parcela {p.numero}, {pessoa}</span></button>}
            </li>
          )
        })}
      </ul>
    </article>
  )
}
