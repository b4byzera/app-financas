import { useState, type FormEvent } from 'react'
import { diaCurto, hoje } from '../datas'
import { formatarReais, lerReais, paraCampo, somar } from '../dinheiro'
import { buscarEmprestimo, gerarParcelas, type Emprestimo, type Parcela } from '../emprestimos'
import { Janela } from '../Janela'
import type { Opcoes } from '../lancamentos'
import { explicarErro, supabase } from '../supabase'
import { useCarregar } from '../useCarregar'
import { CampoValor } from './FormularioLancamento'

type Props = { opcoes: Opcoes; aoFechar: () => void; aoSalvar: () => void }
/** Parcela como está no formulário: o valor é o texto digitado e id nulo é parcela nova. */
type Rascunho = { id: string | null; valor: string; vence_em: string; pago_em: string | null }

function useGravar() {
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  async function gravar(pedido: PromiseLike<{ error: { code?: string; message?: string } | null }>, aoConcluir: () => void) {
    setSalvando(true)
    const { error } = await pedido
    setSalvando(false)
    // P0001 são os avisos em português escritos em salvar_emprestimo
    setErro(!error ? '' : error.code === 'P0001' && error.message ? error.message : explicarErro(error))
    if (!error) aoConcluir()
  }
  return { erro, setErro, salvando, gravar }
}

export function FormularioEmprestimo({ id, opcoes, aoFechar, aoSalvar }: Props & { id: string | null }) {
  const { dados, erro, recarregar } = useCarregar(async () => (id ? await buscarEmprestimo(id) : null), id ?? 'novo')
  // Reabrir uma parcela já grava no banco: ao fechar, a tela de trás precisa se atualizar
  const [reabriu, setReabriu] = useState(false)
  const fechar = reabriu ? aoSalvar : aoFechar
  const pronto = id === null || dados
  return (
    <Janela titulo={id ? 'Editar empréstimo' : 'Novo empréstimo'} aoFechar={fechar}>
      {pronto ? (
        <Formulario emprestimo={dados?.emprestimo ?? null} salvas={dados?.parcelas ?? []} opcoes={opcoes}
          aoSalvar={aoSalvar} aoReabrir={() => setReabriu(true)} />
      ) : (
        <div className="corpo">
          {erro ? <p className="erro" role="alert">{erro} <button onClick={recarregar}>Tentar de novo</button></p>
            : <p className="carregando">Carregando…</p>}
        </div>
      )}
    </Janela>
  )
}

const totalDe = (parcelas: Rascunho[]) => somar(parcelas.map((p) => lerReais(p.valor) ?? 0))

/** Refaz as parcelas em aberto para fechar o total. As pagas ficam como estão. */
function refazer(parcelas: Rascunho[], total: number, quantas: number, primeira: string): Rascunho[] {
  const pagas = parcelas.filter((p) => p.pago_em)
  const abertas = quantas - pagas.length
  if (abertas < 1) return pagas
  const resto = Math.max(0, somar([total, -totalDe(pagas)]))
  const novas = gerarParcelas(resto, abertas, primeira || hoje())
    .map((p) => ({ valor: paraCampo(p.valor), vence_em: primeira && p.vence_em }))
  let i = 0
  const mantidas = parcelas.flatMap((p) => (p.pago_em ? [p] : i < novas.length ? [{ ...p, ...novas[i++] }] : []))
  return [...mantidas, ...novas.slice(i).map((n) => ({ ...n, id: null, pago_em: null }))]
}

function Formulario({ emprestimo, salvas, opcoes, aoSalvar, aoReabrir }: Omit<Props, 'aoFechar'> & {
  emprestimo: Emprestimo | null; salvas: Parcela[]; aoReabrir: () => void
}) {
  const [sentido, setSentido] = useState(emprestimo?.sentido ?? 'pedi')
  const [valor, setValor] = useState(emprestimo ? paraCampo(emprestimo.valor) : '')
  const [quantas, setQuantas] = useState(String(salvas.length || 1))
  const [parcelas, setParcelas] = useState<Rascunho[]>(() => (emprestimo
    ? salvas.map((p) => ({ id: p.id, valor: paraCampo(p.valor), vence_em: p.vence_em, pago_em: p.pago_em }))
    : [{ id: null, valor: '', vence_em: '', pago_em: null }]))
  // Quando a soma já não é o valor emprestado (juros), mudar o valor não mexe mais nas parcelas
  const [combinado, setCombinado] = useState(emprestimo !== null && totalDe(parcelas) !== emprestimo.valor)
  const [confirmando, setConfirmando] = useState(false)
  const { erro, setErro, salvando, gravar } = useGravar()
  const contas = opcoes.contas.filter((c) => !c.arquivada || c.id === emprestimo?.conta_id)

  const pagas = parcelas.filter((p) => p.pago_em).length
  const primeiraAberta = parcelas.findIndex((p) => !p.pago_em)
  const primeira = parcelas[primeiraAberta]?.vence_em ?? ''
  const diferenca = somar([totalDe(parcelas), -(lerReais(valor) ?? totalDe(parcelas))])
  const simples = parcelas.length === 1 && pagas === 0

  function mudarValor(texto: string) {
    setValor(texto)
    if (combinado) return
    const novas = refazer(parcelas, lerReais(texto) ?? 0, parcelas.length, primeira)
    setParcelas(parcelas.map((p, i) => (p.pago_em ? p : { ...p, valor: lerReais(texto) === null ? '' : novas[i].valor })))
  }
  function mudarQuantas(texto: string) {
    setQuantas(texto)
    const n = Number(texto)
    if (!Number.isInteger(n) || n < Math.max(1, pagas) || n > 99) return
    // Sem parcela em aberto, as novas começam um mês depois da última
    const ultima = parcelas.reduce((maior, p) => (p.vence_em > maior ? p.vence_em : maior), '')
    const inicio = primeira || (pagas === parcelas.length ? gerarParcelas(1, 2, ultima)[1].vence_em : '')
    const total = combinado ? totalDe(parcelas) : lerReais(valor) ?? 0
    const novas = refazer(parcelas, total, n, inicio)
    setParcelas(total > 0 ? novas : novas.map((p) => (p.pago_em ? p : { ...p, valor: '' })))
  }
  function mudarPrimeira(data: string) {
    const novas = refazer(parcelas, 0, parcelas.length, data)
    setParcelas(parcelas.map((p, i) => ({ ...p, vence_em: novas[i].vence_em })))
  }
  function mudarUma(indice: number, mudanca: Partial<Rascunho>) {
    setParcelas(parcelas.map((p, i) => (i === indice ? { ...p, ...mudanca } : p)))
    if ('valor' in mudanca) setCombinado(true)
  }
  function reabrir(indice: number) {
    void gravar(
      supabase.from('parcelas_emprestimo').update({ pago_em: null, conta_pagamento_id: null }).eq('id', parcelas[indice].id!),
      () => { mudarUma(indice, { pago_em: null }); aoReabrir() },
    )
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const campo = (nome: string) => String(campos.get(nome) ?? '').trim()
    const emprestado = lerReais(valor)
    const focar = (seletor: string, qual = 0) => evento.currentTarget.querySelectorAll<HTMLElement>(seletor)[qual]?.focus()
    if (!campo('pessoa')) { focar('[name=pessoa]'); return setErro('Escreva o nome da pessoa.') }
    if (emprestado === null || emprestado <= 0) { focar('.campo-valor input'); return setErro('Escreva um valor maior que zero, como 1.234,56.') }
    if (Number(quantas) < pagas) return setErro(`Este empréstimo já tem ${pagas} ${pagas === 1 ? 'parcela paga' : 'parcelas pagas'}. Escolha uma quantidade igual ou maior.`)
    if (Number(quantas) !== parcelas.length) return setErro('Escolha de 1 a 99 parcelas.')
    const lista: { id: string | null; valor: number; vence_em: string }[] = []
    for (const [i, p] of parcelas.entries()) {
      const qual = simples ? '' : ` da parcela ${i + 1}`
      const aPagar = lerReais(p.valor)
      if (aPagar === null || aPagar <= 0) return setErro(`Confira o valor a pagar${qual}: precisa ser maior que zero, como 1.234,56.`)
      if (!p.pago_em && p.vence_em < campo('data')) return setErro(`A data de pagamento${qual} não pode ser antes do dia do empréstimo.`)
      lista.push({ id: p.id, valor: aPagar, vence_em: p.vence_em })
    }
    void gravar(supabase.rpc('salvar_emprestimo', {
      p_id: emprestimo?.id ?? null,
      p_dados: {
        sentido, valor: emprestado, pessoa: campo('pessoa'), data: campo('data'),
        conta_id: campo('conta') || null, observacao: campo('observacao') || null,
      },
      p_parcelas: lista,
    }), aoSalvar)
  }

  return (
    <form onSubmit={enviar}>
      <div className="azul janela-valor">
        <div className="escolha" role="radiogroup" aria-label="Tipo">
          <label><input type="radio" name="sentido" checked={sentido === 'pedi'} onChange={() => setSentido('pedi')} />Peguei</label>
          <label><input type="radio" name="sentido" checked={sentido === 'emprestei'} onChange={() => setSentido('emprestei')} />Emprestei</label>
        </div>
        <CampoValor rotulo="Valor emprestado" value={valor} onChange={(e) => mudarValor(e.target.value)} required data-foco={!emprestimo} />
      </div>
      <div className="corpo">
      <label>
        {sentido === 'pedi' ? 'De quem' : 'Para quem'}
        <input name="pessoa" defaultValue={emprestimo?.pessoa} maxLength={60} autoComplete="off" required />
      </label>
      <div className="dois">
      <label>
        Dia do empréstimo
        <input name="data" type="date" defaultValue={emprestimo?.data ?? hoje()} required />
      </label>
      <label>
        {sentido === 'pedi' ? 'O dinheiro entrou em' : 'O dinheiro saiu de'}
        <select name="conta" defaultValue={emprestimo ? emprestimo.conta_id ?? '' : contas[0]?.id ?? ''}>
          {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          <option value="">Não mudar o saldo de hoje</option>
        </select>
      </label>
      </div>
      <div className="dois">
      <label>
        Parcelas
        <input type="number" inputMode="numeric" min={1} max={99} value={quantas} onChange={(e) => mudarQuantas(e.target.value)} required />
      </label>
      {primeiraAberta >= 0 && (
        <label>
          {simples ? 'Data de pagamento' : pagas > 0 ? 'Data do próximo pagamento' : 'Data do primeiro pagamento'}
          <input type="date" value={primeira} onChange={(e) => mudarPrimeira(e.target.value)} required />
        </label>
      )}
      </div>
      {simples ? (
        <label>
          Valor a pagar (R$)
          <input inputMode="decimal" value={parcelas[0].valor} onChange={(e) => mudarUma(0, { valor: e.target.value })} placeholder="0,00" required />
        </label>
      ) : (
        <>
          <ol className="lista-parcelas" aria-label="Parcelas">
            {parcelas.map((p, i) => (
              <li key={i}>
                <strong>Parcela {i + 1}</strong>
                {p.pago_em ? (
                  <p className="pago">
                    {formatarReais(lerReais(p.valor) ?? 0)}, pago em {diaCurto(p.pago_em)}{p.pago_em.slice(0, 4) !== hoje().slice(0, 4) && `/${p.pago_em.slice(0, 4)}`}.{' '}
                    <button type="button" disabled={salvando} aria-label={`Desfazer pagamento da parcela ${i + 1}`} onClick={() => reabrir(i)}>
                      Desfazer pagamento
                    </button>
                  </p>
                ) : (
                  <>
                    <input type="date" aria-label={`Data da parcela ${i + 1}`} value={p.vence_em} required
                      onChange={(e) => mudarUma(i, { vence_em: e.target.value })} />
                    <input inputMode="decimal" aria-label={`Valor da parcela ${i + 1} (R$)`} value={p.valor} placeholder="0,00" required
                      onChange={(e) => mudarUma(i, { valor: e.target.value })} />
                  </>
                )}
              </li>
            ))}
          </ol>
          <p className="devido">Total a pagar <strong>{formatarReais(totalDe(parcelas))}</strong></p>
          {diferenca !== 0 && <p>{formatarReais(Math.abs(diferenca))} {diferenca > 0 ? 'a mais' : 'a menos'} que o valor emprestado.</p>}
        </>
      )}
      <label>
        Observação
        <input name="observacao" defaultValue={emprestimo?.observacao ?? ''} maxLength={200} />
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes">
        {emprestimo && (
          <button type="button" disabled={salvando}
            onClick={() => confirmando ? gravar(supabase.from('emprestimos').delete().eq('id', emprestimo.id), aoSalvar) : setConfirmando(true)}>
            {confirmando ? 'Apagar mesmo?' : 'Apagar'}
          </button>
        )}
        <button className="principal" disabled={salvando}>Salvar</button>
      </div>
      </div>
    </form>
  )
}

export function PagarParcela({ parcela, opcoes, aoFechar, aoSalvar }: Props & { parcela: Parcela }) {
  const { erro, salvando, gravar } = useGravar()
  const { dados } = useCarregar(() => buscarEmprestimo(parcela.emprestimo_id), parcela.emprestimo_id)
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const contas = opcoes.contas.filter((c) => !c.arquivada)
  // Sugere a mesma conta em que o dinheiro entrou ou de onde saiu
  const sugerida = contas.find((c) => c.id === dados?.emprestimo.conta_id) ?? contas[0]
  const pedi = parcela.sentido === 'pedi'
  const qual = parcela.total > 1 ? ` (parcela ${parcela.numero} de ${parcela.total})` : ''

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    void gravar(supabase.from('parcelas_emprestimo')
      .update({ pago_em: campos.get('pago_em'), conta_pagamento_id: campos.get('conta') }).eq('id', parcela.id), aoSalvar)
  }

  return (
    <Janela titulo={pedi ? 'Pagar empréstimo' : 'Receber empréstimo'} aoFechar={aoFechar}>
      <form className="corpo" onSubmit={enviar}>
        <p className="pago">
          {pedi ? `Você paga ${formatarReais(parcela.valor)} a ${parcela.pessoa}` : `${parcela.pessoa} paga ${formatarReais(parcela.valor)} a você`}{qual}.
        </p>
        <label>
          {pedi ? 'O dinheiro saiu de' : 'O dinheiro entrou em'}
          <select name="conta" required value={escolhida ?? sugerida?.id ?? ''} onChange={(e) => setEscolhida(e.target.value)}>
            {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        {contas.length === 0 && <p>Cadastre uma conta em Ajustes para registrar o pagamento.</p>}
        <label>
          Data
          <input name="pago_em" type="date" defaultValue={hoje()} min={dados?.emprestimo.data} required />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          <button className="principal" disabled={salvando || contas.length === 0}>{pedi ? 'Marcar como pago' : 'Marcar como recebido'}</button>
        </div>
      </form>
    </Janela>
  )
}
