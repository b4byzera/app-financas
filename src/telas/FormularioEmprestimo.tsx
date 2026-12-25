import { useState, type FormEvent } from 'react'
import { diaCurto, hoje } from '../datas'
import { formatarReais, lerReais, paraCampo } from '../dinheiro'
import type { Emprestimo } from '../emprestimos'
import { Janela } from '../Janela'
import type { Opcoes } from '../lancamentos'
import { explicarErro, supabase } from '../supabase'

type Props = { opcoes: Opcoes; aoFechar: () => void; aoSalvar: () => void }

function useGravar(aoSalvar: () => void) {
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  async function gravar(pedido: PromiseLike<{ error: { code?: string; message?: string } | null }>) {
    setSalvando(true)
    const { error } = await pedido
    setSalvando(false)
    if (error) setErro(explicarErro(error))
    else aoSalvar()
  }
  return { erro, setErro, salvando, gravar }
}

export function FormularioEmprestimo({ emprestimo, opcoes, aoFechar, aoSalvar }: Props & { emprestimo: Emprestimo | null }) {
  const [sentido, setSentido] = useState(emprestimo?.sentido ?? 'pedi')
  const [confirmando, setConfirmando] = useState(false)
  const { erro, setErro, salvando, gravar } = useGravar(aoSalvar)
  const contas = opcoes.contas.filter((c) => !c.arquivada || c.id === emprestimo?.conta_id)
  const tabela = () => supabase.from('emprestimos')

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    const campo = (nome: string) => String(campos.get(nome) ?? '').trim()
    const valor = lerReais(campo('valor'))
    if (!campo('pessoa')) return setErro('Escreva o nome da pessoa.')
    if (valor === null || valor <= 0) return setErro('Escreva um valor maior que zero, como 1.234,56.')
    if (campo('vence_em') < campo('data')) return setErro('A data de pagamento não pode ser antes do dia do empréstimo.')
    const dados = {
      sentido, valor, pessoa: campo('pessoa'), data: campo('data'), vence_em: campo('vence_em'),
      conta_id: campo('conta') || null, observacao: campo('observacao') || null,
    }
    void gravar(emprestimo ? tabela().update(dados).eq('id', emprestimo.id) : tabela().insert(dados))
  }

  return (
    <Janela titulo={emprestimo ? 'Editar empréstimo' : 'Novo empréstimo'} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <div className="tipos" role="radiogroup" aria-label="Tipo">
          <label><input type="radio" name="sentido" checked={sentido === 'pedi'} onChange={() => setSentido('pedi')} />Pedi emprestado</label>
          <label><input type="radio" name="sentido" checked={sentido === 'emprestei'} onChange={() => setSentido('emprestei')} />Emprestei</label>
        </div>
        <label>
          {sentido === 'pedi' ? 'De quem' : 'Para quem'}
          <input name="pessoa" defaultValue={emprestimo?.pessoa} maxLength={60} required autoFocus />
        </label>
        <label>
          Valor a pagar (R$)
          <input name="valor" inputMode="decimal" defaultValue={emprestimo ? paraCampo(emprestimo.valor) : ''} placeholder="0,00" required />
        </label>
        <label>
          Dia do empréstimo
          <input name="data" type="date" defaultValue={emprestimo?.data ?? hoje()} required />
        </label>
        <label>
          Data de pagamento
          <input name="vence_em" type="date" defaultValue={emprestimo?.vence_em} required />
        </label>
        <label>
          {sentido === 'pedi' ? 'O dinheiro entrou em' : 'O dinheiro saiu de'}
          <select name="conta" defaultValue={emprestimo ? emprestimo.conta_id ?? '' : contas[0]?.id ?? ''}>
            {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            <option value="">Não mudar o saldo de hoje</option>
          </select>
        </label>
        <label>
          Observação (opcional)
          <input name="observacao" defaultValue={emprestimo?.observacao ?? ''} maxLength={200} />
        </label>
        {emprestimo?.pago_em && (
          <p className="pago">
            Pago em {diaCurto(emprestimo.pago_em)}.{' '}
            <button type="button" disabled={salvando}
              onClick={() => gravar(tabela().update({ pago_em: null, conta_pagamento_id: null }).eq('id', emprestimo.id))}>
              Voltar para em aberto
            </button>
          </p>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          {emprestimo && (
            <button type="button" className="discreto" disabled={salvando}
              onClick={() => confirmando ? gravar(tabela().delete().eq('id', emprestimo.id)) : setConfirmando(true)}>
              {confirmando ? 'Confirmar: apagar de vez' : 'Apagar'}
            </button>
          )}
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <button className="principal" disabled={salvando}>Salvar</button>
        </div>
      </form>
    </Janela>
  )
}

export function PagarEmprestimo({ emprestimo, opcoes, aoFechar, aoSalvar }: Props & { emprestimo: Emprestimo }) {
  const { erro, salvando, gravar } = useGravar(aoSalvar)
  const contas = opcoes.contas.filter((c) => !c.arquivada)
  const pedi = emprestimo.sentido === 'pedi'

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    void gravar(supabase.from('emprestimos')
      .update({ pago_em: campos.get('pago_em'), conta_pagamento_id: campos.get('conta') }).eq('id', emprestimo.id))
  }

  return (
    <Janela titulo={pedi ? 'Pagar empréstimo' : 'Receber empréstimo'} aoFechar={aoFechar}>
      <form onSubmit={enviar}>
        <p className="pago">{pedi ? `Você paga ${formatarReais(emprestimo.valor)} a ${emprestimo.pessoa}.` : `${emprestimo.pessoa} paga ${formatarReais(emprestimo.valor)} a você.`}</p>
        <label>
          {pedi ? 'O dinheiro saiu de' : 'O dinheiro entrou em'}
          <select name="conta" required defaultValue={contas.find((c) => c.id === emprestimo.conta_id)?.id ?? contas[0]?.id}>
            {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        {contas.length === 0 && <p>Cadastre uma conta em Ajustes para registrar o pagamento.</p>}
        <label>
          Data
          <input name="pago_em" type="date" defaultValue={hoje()} required />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="acoes">
          <button type="button" onClick={aoFechar}>Cancelar</button>
          <button className="principal" disabled={salvando || contas.length === 0}>{pedi ? 'Marcar como pago' : 'Marcar como recebido'}</button>
        </div>
      </form>
    </Janela>
  )
}
