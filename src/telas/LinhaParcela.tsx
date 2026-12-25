import { COR_EMPRESTIMO, textoSobre, VERDE_ENTRADA } from '../cores'
import { diaCurto } from '../datas'
import { formatarReais } from '../dinheiro'
import type { Parcela } from '../emprestimos'

export function LinhaParcela({ item, hoje, aoAbrir, aoPagar }: {
  item: Parcela; hoje: string; aoAbrir: (p: Parcela) => void; aoPagar: (p: Parcela) => void
}) {
  const pedi = item.sentido === 'pedi'
  const cor = pedi ? COR_EMPRESTIMO : VERDE_ENTRADA
  const atrasado = item.vence_em < hoje
  const parcela = item.total > 1 ? `Parcela ${item.numero} de ${item.total}` : ''
  // Parcelas podem ir até outros anos: fora do ano atual, o ano aparece
  const dia = (data: string) => diaCurto(data) + (data.slice(0, 4) === hoje.slice(0, 4) ? '' : `/${data.slice(0, 4)}`)
  return (
    <li className="linha" style={{ background: cor, color: textoSobre(cor) }}>
      <button onClick={() => aoAbrir(item)}>
        <span className="descricao">{item.pessoa}</span>
        <span className="categoria">{pedi ? 'Você pediu emprestado' : 'Você emprestou'}</span>
        <span className="detalhe">
          {parcela && <>{parcela}<br /></>}
          {item.pago_em ? `Pago em ${dia(item.pago_em)}` : `Pagamento em ${dia(item.vence_em)}`}
        </span>
        <span className="valor">{pedi ? '-' : '+'}{formatarReais(item.valor)}</span>
      </button>
      {!item.pago_em && (
        <div className="pendente">
          <span className={atrasado ? 'atrasado' : undefined}>{atrasado ? 'Atrasado' : 'Em aberto'}</span>
          <button onClick={() => aoPagar(item)}
            aria-label={`Marcar ${parcela ? `${parcela.toLowerCase()} do ` : ''}empréstimo de ${item.pessoa} como ${pedi ? 'pago' : 'recebido'}`}>
            {pedi ? 'Marcar como pago' : 'Marcar como recebido'}
          </button>
        </div>
      )}
    </li>
  )
}
