import { diaDaSemana, diasDoMes, mesDe, numeroDoDia } from '../datas'
import { pintar } from '../cores'
import { Icone } from '../Icone'
import type { Opcoes } from '../lancamentos'
import { retrato, venceEm, type Vencimento } from './partes'

const semana = [['Dom', 'ingo'], ['Seg', 'unda'], ['Ter', 'ça'], ['Qua', 'rta'], ['Qui', 'nta'], ['Sex', 'ta'], ['Sáb', 'ado']]
const numero = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
/** O valor que cabe na casa do celular: 99,90, depois 1.650, depois 12 mil. */
const curto = (v: number) => (v >= 1e6 ? `${inteiro.format(v / 1e6)} mi` : v >= 10_000 ? `${inteiro.format(v / 1000)} mil` : v >= 1000 || v % 1 === 0 ? inteiro.format(v) : numero.format(v))

/** Sempre o mês atual. Cada vencimento em aberto aparece dentro da casa do seu dia. */
export function Calendario({ hoje, vencimentos, pagas, opcoes, escolhido, aoEscolher }: {
  hoje: string; vencimentos: Vencimento[]; pagas: Vencimento[]; opcoes: Opcoes; escolhido: string | null; aoEscolher: (dia: string) => void
}) {
  const { vazias, dias } = diasDoMes(mesDe(hoje))
  return (
    <>
      <div className="semana azul" aria-hidden="true">{semana.map(([a, b]) => <span key={a}>{a}<i>{b}</i></span>)}</div>
      <div className="casas">
        {dias.map((dia, i) => {
          const doDia = vencimentos.filter((v) => venceEm(v) === dia)
          const feitas = pagas.filter((p) => venceEm(p) === dia)
          const visiveis = doDia.length > 2 ? 1 : 2
          const atrasado = doDia.length > 0 && dia < hoje
          const classe = ['casa', dia === hoje && 'azul', dia < hoje && 'passado', dia === escolhido && 'escolhida'].filter(Boolean).join(' ')
          return (
            <button key={dia} className={classe} style={i === 0 ? { gridColumnStart: vazias + 1 } : undefined}
              aria-current={dia === hoje ? 'date' : undefined} onClick={() => aoEscolher(dia)}
              aria-label={`${numeroDoDia(dia)}, ${diaDaSemana(dia)}${dia === hoje ? ', hoje' : ''}. ${doDia.length
                ? doDia.map((v) => { const r = retrato(v, opcoes); return `${r.titulo}, ${r.valor}` }).join('; ') + (atrasado ? '. Atrasado' : '')
                : 'Nada vence'}${feitas.map((p) => { const r = retrato(p, opcoes); return `. ${r.titulo}, ${r.entra ? 'recebido' : 'pago'}` }).join('')}`}>
              <span className="num">{i + 1}{atrasado && <Icone nome="alerta" tamanho={16} />}</span>
              {doDia.slice(0, visiveis).map((v) => {
                const { tom, titulo, entra } = retrato(v, opcoes)
                return (
                  <span className="marca" key={v.id} style={pintar(tom)}>
                    <span className="nome">{titulo}</span>
                    <span className="largo">{entra ? '+' : '−'}{numero.format(v.valor)}</span>
                    <span className="curto">{entra && '+'}{curto(v.valor)}</span>
                  </span>
                )
              })}
              {doDia.length < 2 && feitas.slice(0, 1).map((p) => (
                <span className="marca feito" key={p.id}><Icone nome="certo" tamanho={16} /><span className="nome">{retrato(p, opcoes).titulo}</span></span>
              ))}
              {doDia.length > visiveis && <span className="mais">mais {doDia.length - visiveis}</span>}
            </button>
          )
        })}
      </div>
    </>
  )
}
