import { useState, type FormEvent } from 'react'
import { hoje, mesDe } from '../datas'
import { formatarReais, lerReais, letrasDe, paraCampo } from '../dinheiro'
import { avisar } from '../avisos'
import { inicialPara } from '../formas'
import { buscarMes, buscarOpcoes, type Item } from '../lancamentos'
import { supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { useGravar } from '../useGravar'
import { FormularioLancamento } from './FormularioLancamento'
import { Card, Topo } from './partes'

type Carteira = { id: string; nome: string; saldo_inicial: number; saldo: number }

async function buscarDinheiro() {
  const [opcoes, itens, contas, saldos] = await Promise.all([
    buscarOpcoes(),
    buscarMes(mesDe(hoje())),
    supabase.from('contas').select('id, nome, saldo_inicial').eq('tipo', 'dinheiro').eq('arquivada', false).order('nome'),
    supabase.from('saldos_contas').select('conta_id, saldo'),
  ])
  if (contas.error) throw contas.error
  if (saldos.error) throw saldos.error
  const porConta = new Map(saldos.data.map((s) => [s.conta_id, Number(s.saldo)]))
  const carteiras: Carteira[] = contas.data.map((c) => ({ ...c, saldo_inicial: Number(c.saldo_inicial), saldo: porConta.get(c.id) ?? 0 }))
  const ids = new Set(carteiras.map((c) => c.id))
  const movimentos = itens.filter((i) => i.especie === 'lancamento'
    ? i.conta_id !== null && ids.has(i.conta_id)
    : ids.has(i.conta_origem_id) || ids.has(i.conta_destino_id))
  return { opcoes, carteiras, movimentos }
}

export function Dinheiro() {
  const { dados, erro, recarregar } = useCarregar(buscarDinheiro, 'dinheiro')
  const [aberto, setAberto] = useState<Item | null>(null)
  const fechar = () => setAberto(null)
  return (
    <>
      <Topo titulo="Dinheiro" voltar />
      {erro && <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>}
      {!dados && !erro && <p className="carregando">Carregando…</p>}
      {dados && (
        <div className="dinheiro">
          {/* A chave refaz o campo quando o saldo muda */}
          {(dados.carteiras.length > 0 ? dados.carteiras : [null]).map((c) => (
            <Contagem key={c ? `${c.id} ${c.saldo}` : 'nova'} carteira={c} comNome={dados.carteiras.length > 1} aoSalvar={recarregar} />
          ))}
          <section className="secao">
            <h2>Neste mês</h2>
            {dados.movimentos.length === 0
              ? <p className="vazio">Nada em dinheiro neste mês. Ao fazer um lançamento, escolha Dinheiro. Para um saque, use Transferência do banco para o dinheiro.</p>
              : <ul className="movimentos">{dados.movimentos.map((i) => <Card key={i.id} item={i} opcoes={dados.opcoes} hoje={hoje()} aoAbrir={setAberto} />)}</ul>}
          </section>
        </div>
      )}
      {aberto && dados && <FormularioLancamento item={aberto} opcoes={dados.opcoes} aoFechar={fechar} aoSalvar={() => { fechar(); recarregar() }} />}
    </>
  )
}

function Contagem({ carteira, comNome, aoSalvar }: { carteira: Carteira | null; comNome: boolean; aoSalvar: () => void }) {
  const { erro, setErro, salvando, gravar } = useGravar()
  const saldo = formatarReais(carteira?.saldo ?? 0)

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campo = evento.currentTarget.elements.namedItem('valor') as HTMLInputElement
    const contado = lerReais(campo.value)
    if (contado === null || contado < 0) {
      campo.focus()
      return setErro('Escreva quanto você tem, como 150,00.')
    }
    void gravar(
      carteira
        ? supabase.from('contas').update({ saldo_inicial: inicialPara(contado, carteira.saldo, carteira.saldo_inicial) }).eq('id', carteira.id)
        : supabase.from('contas').insert({ nome: 'Dinheiro', tipo: 'dinheiro', saldo_inicial: contado }),
      () => { avisar({ texto: `Agora você tem ${formatarReais(contado)} em dinheiro` }); aoSalvar() },
    )
  }

  return (
    <form className="corpo contagem" onSubmit={enviar}>
      <p className="total">{comNome ? carteira!.nome : 'Você tem em dinheiro'} <strong className="num" style={letrasDe(saldo)}>{saldo}</strong></p>
      <label>
        Quanto você tem agora (R$)
        <input name="valor" inputMode="decimal" autoComplete="off" placeholder="0,00" defaultValue={carteira && carteira.saldo >= 0 ? paraCampo(carteira.saldo) : ''} />
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="principal" disabled={salvando}>Salvar valor</button>
    </form>
  )
}
