import { useState } from 'react'
import { hoje } from '../datas'
import { formatarReais, somar } from '../dinheiro'
import { buscarEmprestimos, type Emprestimo } from '../emprestimos'
import { buscarOpcoes } from '../lancamentos'
import { useCarregar } from '../useCarregar'
import { FormularioEmprestimo, PagarEmprestimo } from './FormularioEmprestimo'
import { LinhaEmprestimo } from './partes'

const buscar = async () => {
  const [emprestimos, opcoes] = await Promise.all([buscarEmprestimos(), buscarOpcoes()])
  return { emprestimos, opcoes }
}

export function Emprestimos() {
  const { dados, erro, recarregar } = useCarregar(buscar, 'emprestimos')
  const [editando, setEditando] = useState<Emprestimo | 'novo' | null>(null)
  const [pagando, setPagando] = useState<Emprestimo | null>(null)
  const fechar = () => { setEditando(null); setPagando(null) }
  const salvou = () => { fechar(); recarregar() }

  const abertos = dados?.emprestimos.filter((e) => !e.pago_em) ?? []
  const pagos = dados?.emprestimos.filter((e) => e.pago_em) ?? []
  const lista = (itens: Emprestimo[]) => (
    <ul>
      {itens.map((e) => <LinhaEmprestimo key={e.id} item={e} hoje={hoje()} aoAbrir={setEditando} aoPagar={setPagando} />)}
    </ul>
  )
  const grupos = [
    { titulo: 'Você pediu', rotulo: 'Você deve', vazio: 'Você não deve nada a ninguém.', itens: abertos.filter((e) => e.sentido === 'pedi') },
    { titulo: 'Você emprestou', rotulo: 'Devem a você', vazio: 'Ninguém deve a você.', itens: abertos.filter((e) => e.sentido === 'emprestei') },
  ]

  return (
    <>
      <header className="topo">
        <h1>Empréstimos</h1>
        <button className="principal novo" disabled={!dados} onClick={() => setEditando('novo')}>Novo empréstimo</button>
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
                  <p className="devido">{g.rotulo} <strong>{formatarReais(somar(g.itens.map((e) => e.valor)))}</strong></p>
                  {lista(g.itens)}
                </>
              )}
            </section>
          ))}
        </div>
      )}
      {pagos.length > 0 && <details className="dia"><summary>Já pagos ({pagos.length})</summary>{lista(pagos)}</details>}
      {editando && dados && (
        <FormularioEmprestimo emprestimo={editando === 'novo' ? null : editando} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={salvou} />
      )}
      {pagando && dados && <PagarEmprestimo emprestimo={pagando} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={salvou} />}
    </>
  )
}
