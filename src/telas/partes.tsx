import { diaCurto, nomeDoMes, somarMeses } from '../datas'
import { COR_EMPRESTIMO, corDoLancamento, textoSobre, VERDE_ENTRADA } from '../cores'
import { formatarReais } from '../dinheiro'
import type { Emprestimo } from '../emprestimos'
import type { Item, Opcoes } from '../lancamentos'

export function Mes({ mes, aoMudar }: { mes: string; aoMudar: (mes: string) => void }) {
  return (
    <div className="mes">
      <button aria-label="Mês anterior" onClick={() => aoMudar(somarMeses(mes, -1))}>‹</button>
      <h2 aria-live="polite">{nomeDoMes(mes)}</h2>
      <button aria-label="Próximo mês" onClick={() => aoMudar(somarMeses(mes, 1))}>›</button>
    </div>
  )
}

export function Resumo({ entrou, saiu, sobrou }: { entrou: number; saiu: number; sobrou: number }) {
  return (
    <dl className="resumo">
      <div><dt>Entrou</dt><dd>{formatarReais(entrou)}</dd></div>
      <div><dt>Saiu</dt><dd>{formatarReais(saiu)}</dd></div>
      <div><dt>{sobrou < 0 ? 'Faltou' : 'Sobrou'}</dt><dd>{formatarReais(Math.abs(sobrou))}</dd></div>
    </dl>
  )
}

type PropsLinha = {
  item: Item; opcoes: Opcoes; hoje: string; comData?: boolean; ocupado: boolean
  aoAbrir: (i: Item) => void; aoPagar: (id: string) => void
}

export function Linha({ item, opcoes, hoje, comData, ocupado, aoAbrir, aoPagar }: PropsLinha) {
  const conta = (id: string | null) => opcoes.contas.find((c) => c.id === id)?.nome ?? ''
  if (item.especie === 'transferencia') {
    return (
      <li className="linha">
        <button onClick={() => aoAbrir(item)}>
          <span className="descricao">Transferência</span>
          <span className="detalhe">{conta(item.conta_origem_id)} para {conta(item.conta_destino_id)}</span>
          <span className="valor">{formatarReais(item.valor)}</span>
        </button>
      </li>
    )
  }
  const categoria = opcoes.categorias.find((c) => c.id === item.categoria_id)
  const receita = item.tipo === 'receita'
  const cor = corDoLancamento(item.tipo, categoria?.cor)
  return (
    <li className="linha" style={cor ? { background: cor, color: textoSobre(cor) } : undefined}>
      <button onClick={() => aoAbrir(item)}>
        <span className="descricao">{item.descricao}</span>
        <span className="categoria">{categoria?.nome ?? 'Sem categoria'}</span>
        <span className="detalhe">{comData && `${diaCurto(item.data)}, `}{conta(item.conta_id)}</span>
        <span className="valor">{receita ? '+' : '-'}{formatarReais(item.valor)}</span>
      </button>
      {!item.pago && (
        <div className="pendente">
          <span className={item.data < hoje ? 'atrasado' : undefined}>{item.data < hoje ? 'Atrasado' : 'Pendente'}</span>
          <button disabled={ocupado} aria-label={`Marcar ${item.descricao} como ${receita ? 'recebido' : 'pago'}`} onClick={() => aoPagar(item.id)}>
            {receita ? 'Marcar como recebido' : 'Marcar como pago'}
          </button>
        </div>
      )}
    </li>
  )
}

export function LinhaEmprestimo({ item, hoje, aoAbrir, aoPagar }: {
  item: Emprestimo; hoje: string; aoAbrir: (e: Emprestimo) => void; aoPagar: (e: Emprestimo) => void
}) {
  const pedi = item.sentido === 'pedi'
  const cor = pedi ? COR_EMPRESTIMO : VERDE_ENTRADA
  const atrasado = item.vence_em < hoje
  return (
    <li className="linha" style={{ background: cor, color: textoSobre(cor) }}>
      <button onClick={() => aoAbrir(item)}>
        <span className="descricao">{item.pessoa}</span>
        <span className="categoria">{pedi ? 'Você pediu emprestado' : 'Você emprestou'}</span>
        <span className="detalhe">{item.pago_em ? `Pago em ${diaCurto(item.pago_em)}` : `Pagamento em ${diaCurto(item.vence_em)}`}</span>
        <span className="valor">{pedi ? '-' : '+'}{formatarReais(item.valor)}</span>
      </button>
      {!item.pago_em && (
        <div className="pendente">
          <span className={atrasado ? 'atrasado' : undefined}>{atrasado ? 'Atrasado' : 'Em aberto'}</span>
          <button aria-label={`Marcar empréstimo de ${item.pessoa} como ${pedi ? 'pago' : 'recebido'}`} onClick={() => aoPagar(item)}>
            {pedi ? 'Marcar como pago' : 'Marcar como recebido'}
          </button>
        </div>
      )}
    </li>
  )
}
