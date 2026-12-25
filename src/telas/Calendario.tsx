import { diasDoMes, mesDe, nomeDoDia, nomeDoMes } from '../datas'

export type Marca = { dia: string; cor: string }
const semana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** Sempre o mês atual, com uma faixa colorida para cada vencimento do dia. */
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
          const props = {
            className: dia === hoje ? 'hoje' : undefined,
            style: i === 0 ? { gridColumnStart: vazias + 1 } : undefined,
          }
          if (doDia.length === 0) return <span key={dia} {...props} aria-current={dia === hoje ? 'date' : undefined}>{i + 1}</span>
          return (
            <button key={dia} {...props} aria-pressed={escolhido === dia}
              aria-label={`${nomeDoDia(dia)}: ${doDia.length} ${doDia.length === 1 ? 'vencimento' : 'vencimentos'}`}
              onClick={() => aoEscolher(escolhido === dia ? null : dia)}>
              {i + 1}
              <span className="marcas">{doDia.slice(0, 3).map((m, n) => <i key={n} style={{ background: m.cor }} />)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
