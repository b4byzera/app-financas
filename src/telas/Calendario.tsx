import { diasDoMes, mesDe, nomeDoDia, nomeDoMes } from '../datas'
import './calendario.css'

export type Marca = { dia: string; cor: string; atrasado?: boolean }
const semana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const FAIXAS = 3

/** Sempre o mês atual. O dia com vencimento é preenchido com a cor de cada item. */
export function Calendario({ hoje, marcas, escolhido, aoEscolher }: {
  hoje: string; marcas: Marca[]; escolhido: string | null; aoEscolher: (dia: string | null) => void
}) {
  const { vazias, dias } = diasDoMes(mesDe(hoje))
  return (
    <section className="calendario" aria-label="Calendário de vencimentos">
      <h2>{nomeDoMes(mesDe(hoje))}</h2>
      <div className="semanas">
        {semana.map((d) => <span key={d} aria-hidden="true">{d}</span>)}
        {dias.map((dia, i) => {
          const doDia = marcas.filter((m) => m.dia === dia)
          const ehHoje = dia === hoje
          const atrasado = doDia.some((m) => m.atrasado)
          const mais = doDia.length - FAIXAS
          const props = {
            className: ehHoje ? 'hoje' : undefined,
            style: i === 0 ? { gridColumnStart: vazias + 1 } : undefined,
            'aria-current': ehHoje ? 'date' as const : undefined,
          }
          const numero = (
            <>
              <span className="numero">{i + 1}</span>
              {ehHoje && <span className="rotulo">hoje</span>}
            </>
          )
          if (doDia.length === 0) return <span key={dia} {...props}>{numero}</span>
          const quantos = `${doDia.length} ${doDia.length === 1 ? 'vencimento' : 'vencimentos'}`
          return (
            <button type="button" key={dia} {...props} aria-pressed={escolhido === dia}
              aria-label={`${nomeDoDia(dia)}${ehHoje ? ', hoje' : ''}: ${quantos}${atrasado ? ', em atraso' : ''}`}
              onClick={() => aoEscolher(escolhido === dia ? null : dia)}>
              <span className="faixas-do-dia" aria-hidden="true">
                {doDia.slice(0, FAIXAS).map((m, n) => <i key={n} style={{ background: m.cor }} />)}
              </span>
              {numero}
              {(atrasado || mais > 0) && (
                <span className="avisos">
                  {atrasado && <b className="alerta">!</b>}
                  {mais > 0 && <b>+{mais}</b>}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
