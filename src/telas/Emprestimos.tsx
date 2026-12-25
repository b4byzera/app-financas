import { useState } from 'react'
import { hoje } from '../datas'
import { formatarReais, somar } from '../dinheiro'
import { buscarParcelas, type Parcela } from '../emprestimos'
import { buscarOpcoes } from '../lancamentos'
import { useCarregar } from '../useCarregar'
import { FormularioEmprestimo, PagarParcela } from './FormularioEmprestimo'
import { LinhaParcela } from './LinhaParcela'

const buscar = async () => {
  const [parcelas, opcoes] = await Promise.all([buscarParcelas(), buscarOpcoes()])
  return { parcelas, opcoes }
}

export function Emprestimos() {
  const { dados, erro, recarregar } = useCarregar(buscar, 'emprestimos')
  // null fecha a janela; { id: null } é um empréstimo novo
  const [editando, setEditando] = useState<{ id: string | null } | null>(null)
  const [pagando, setPagando] = useState<Parcela | null>(null)
  const fechar = () => { setEditando(null); setPagando(null) }
  const salvou = () => { fechar(); recarregar() }

  const abertas = dados?.parcelas.filter((p) => !p.pago_em) ?? []
  const pagas = (dados?.parcelas.filter((p) => p.pago_em) ?? []).sort((a, b) => b.pago_em!.localeCompare(a.pago_em!))
  const lista = (itens: Parcela[]) => (
    <ul>
      {itens.map((p) => (
        <LinhaParcela key={p.id} item={p} hoje={hoje()} aoAbrir={() => setEditando({ id: p.emprestimo_id })} aoPagar={setPagando} />
      ))}
    </ul>
  )
  const grupos = [
    { titulo: 'Você pediu', rotulo: 'Você deve', vazio: 'Você não deve nada a ninguém.', itens: abertas.filter((p) => p.sentido === 'pedi') },
    { titulo: 'Você emprestou', rotulo: 'Devem a você', vazio: 'Ninguém deve a você.', itens: abertas.filter((p) => p.sentido === 'emprestei') },
  ]

  return (
    <>
      <header className="topo">
        <h1>Empréstimos</h1>
        <button className="principal novo" disabled={!dados} onClick={() => setEditando({ id: null })}>Novo empréstimo</button>
      </header>
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {!dados && !erro && <p className="carregando">Carregando…</p>}
      {dados && (
        <div className="grupos">
          {grupos.map((g) => (
            <section className="dia" key={g.titulo}>
              <h2>{g.titulo}</h2>
              {g.itens.length === 0 ? <p>{g.vazio}</p> : (
                <>
                  <p className="devido">{g.rotulo} <strong>{formatarReais(somar(g.itens.map((p) => p.valor)))}</strong></p>
                  {lista(g.itens)}
                </>
              )}
            </section>
          ))}
        </div>
      )}
      {pagas.length > 0 && <details className="dia"><summary>Já pagos ({pagas.length})</summary>{lista(pagas)}</details>}
      {editando && dados && <FormularioEmprestimo id={editando.id} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
      {pagando && dados && <PagarParcela parcela={pagando} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
    </>
  )
}
