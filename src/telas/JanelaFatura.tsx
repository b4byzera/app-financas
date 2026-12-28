import { useState, type FormEvent } from 'react'
import { dadosMudaram } from '../avisos'
import type { Fatura } from '../cartoes'
import { diaCurto, hoje, mesNaFrase } from '../datas'
import { formatarReais, lerReais, paraCampo } from '../dinheiro'
import { Janela } from '../Janela'
import { buscarDaFatura, type Item, type Opcoes } from '../lancamentos'
import { supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { useGravar } from '../useGravar'
import { Card } from './partes'

/** O que entrou na fatura, o que já foi pago e o pagamento do que falta. */
export function JanelaFatura({ fatura: inicial, opcoes, aoFechar, aoSalvar, aoAbrir }: {
  fatura: Fatura; opcoes: Opcoes; aoFechar: () => void; aoSalvar: () => void; aoAbrir: (i: Item) => void
}) {
  // Depois de desfazer um pagamento, a tela de trás busca tudo de novo e a fatura vem atualizada dela
  const fatura = opcoes.faturas.find((f) => f.id === inicial.id) ?? inicial
  const { dados, erro: erroAoBuscar, recarregar } = useCarregar(() => buscarDaFatura(fatura.id), fatura.id)
  const { erro, setErro, salvando, gravar } = useGravar()
  const [valor, setValor] = useState<string | null>(null)
  const contas = opcoes.contas.filter((c) => !c.arquivada)
  const nomeDaConta = (id: string) => opcoes.contas.find((c) => c.id === id)?.nome ?? ''

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const pago = lerReais(String(campos.get('valor')))
    if (pago === null || pago <= 0) return setErro('Escreva um valor maior que zero, como 25,90.')
    if (pago > fatura.em_aberto) return setErro(`Falta pagar só ${formatarReais(fatura.em_aberto)}.`)
    void gravar(supabase.from('pagamentos_fatura')
      .insert({ fatura_id: fatura.id, conta_id: campos.get('conta'), valor: pago, data: campos.get('data') }), aoSalvar)
  }

  return (
    <Janela titulo={`Fatura de ${mesNaFrase(fatura.mes)}`} aoFechar={aoFechar}>
      <form className="corpo" onSubmit={enviar}>
        <p>
          <strong>{fatura.cartao}.</strong> {fatura.fecha_em > hoje() ? 'Fecha' : 'Fechou'} em {diaCurto(fatura.fecha_em)} e vence em {diaCurto(fatura.vence_em)}.
        </p>
        <p className="devido">Total <strong>{formatarReais(fatura.total)}</strong></p>
        {fatura.pago > 0 && <p className="devido">{fatura.em_aberto > 0 ? 'Falta pagar' : 'Tudo pago'} <strong>{formatarReais(Math.max(0, fatura.em_aberto))}</strong></p>}
        {fatura.em_aberto > 0 && (contas.length > 0 ? (
          <>
            <label>
              O dinheiro saiu de
              <select name="conta" required defaultValue={contas.length === 1 ? contas[0].id : ''}>
                {contas.length > 1 && <option value="" disabled>Escolha</option>}
                {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <div className="dois">
              <label>
                Valor pago (R$)
                <input name="valor" inputMode="decimal" autoComplete="off" value={valor ?? paraCampo(fatura.em_aberto)} onChange={(e) => setValor(e.target.value)} required />
              </label>
              <label>
                Data
                <input name="data" type="date" defaultValue={hoje()} required />
              </label>
            </div>
          </>
        ) : <p>Cadastre uma conta em Mais para registrar o pagamento.</p>)}
        {(erro || erroAoBuscar) && <p className="erro" role="alert">{erro || erroAoBuscar} {!erro && <button type="button" onClick={recarregar}>Tentar de novo</button>}</p>}
        {dados && dados.pagamentos.length > 0 && (
          <section>
            <h3>Pagamentos</h3>
            <ul className="cards">
              {dados.pagamentos.map((p) => (
                <li key={p.id} className="pagamento">
                  <span>{formatarReais(p.valor)} em {diaCurto(p.data)}, {nomeDaConta(p.conta_id)}</span>
                  <button type="button" disabled={salvando} onClick={() => gravar(supabase.from('pagamentos_fatura').delete().eq('id', p.id), dadosMudaram)}>
                    Desfazer<span className="sr"> pagamento de {formatarReais(p.valor)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h3>Compras</h3>
          {!dados && !erroAoBuscar && <p className="carregando">Carregando…</p>}
          {dados?.compras.length === 0 && <p>Nenhuma compra nesta fatura.</p>}
          <ul className="cards">{dados?.compras.map((l) => <Card key={l.id} item={l} opcoes={opcoes} hoje={hoje()} aoAbrir={aoAbrir} />)}</ul>
        </section>
        <div className="acoes">
          {fatura.em_aberto > 0
            ? <button className="principal" disabled={salvando || contas.length === 0}>Pagar fatura</button>
            : <button type="button" className="principal" onClick={aoFechar}>Fechar</button>}
        </div>
      </form>
    </Janela>
  )
}
