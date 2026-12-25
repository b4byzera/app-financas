import { useLayoutEffect, useRef, useState } from 'react'
import { formatarReais, letrasDe, somar } from '../dinheiro'
import { caminho, pontoNaVolta, posicionar, type Fatia, type FatiaPosta } from '../pizza'

const porcento = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const cortar = (nome: string, letras: number) => (nome.length > letras ? `${nome.slice(0, letras - 1).trimEnd()}…` : nome)

/** Pizza cheia, com uma linha de cada fatia até o nome e o valor dela. */
export function Pizza({ sobrou, fatias }: { sobrou: number; fatias: Fatia[] }) {
  const caixa = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(0)
  useLayoutEffect(() => {
    const medir = new ResizeObserver(([e]) => setLargura(Math.round(e.contentRect.width)))
    medir.observe(caixa.current!)
    return () => medir.disconnect()
  }, [])
  const total = somar(fatias.map((f) => f.valor))
  const parte = (valor: number) => (valor / total < 0.001 ? '<0,1%' : porcento.format(valor / total))
  return (
    <div className="pizza">
      <div ref={caixa}>
        {largura > 0 && (
          <Desenho largura={largura} fatias={posicionar(fatias)} parte={parte}
            fala={fatias.map((f) => `${f.nome}: ${formatarReais(f.valor)}, ${parte(f.valor)}`).join('; ')} />
        )}
      </div>
      <p className="sobra">{sobrou < 0 ? 'Faltou no mês' : 'Sobrou no mês'} <span className="num" style={letrasDe(formatarReais(Math.abs(sobrou)))}>{formatarReais(Math.abs(sobrou))}</span></p>
    </div>
  )
}

function Desenho({ largura, fatias, parte, fala }: { largura: number; fatias: FatiaPosta[]; parte: (v: number) => string; fala: string }) {
  const folgado = largura > 480
  const linha = folgado ? 46 : 40
  const nomes = folgado ? 190 : 118
  const vao = folgado ? 50 : 22
  const raio = Math.min(folgado ? 165 : 130, (largura - nomes - vao) / 2)
  const meio = (f: FatiaPosta) => (f.inicio + f.fim) / 2
  // Só fatias grandes têm espaço para o nome dentro delas
  const cabe = (f: FatiaPosta) => f.fim - f.inicio >= (folgado ? 0.3 : 0.42)
  const fora = fatias.filter((f) => !cabe(f))
  // As linhas só ajudam quando todas saem pela direita, de frente para os nomes; senão bastam as cores
  const comLinhas = fora.every((f) => meio(f) > 0.97 && meio(f) < 1.53)
  const altura = Math.max(2 * raio + 4, fora.length * linha)
  const cy = altura / 2
  const cx = folgado ? Math.max(raio + 2, (largura - nomes - vao) / 2) : raio + 1
  const x = cx + raio + vao
  const em = (volta: number, r: number) => pontoNaVolta(volta, { cx, cy, raio: r })
  return (
    <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-label={fala}>
      {fatias.map((f) => <path key={f.chave} d={caminho(f, { cx, cy, raio })} fill={f.tom.forte} stroke="#fff" strokeWidth={2} strokeLinejoin="round" />)}
      {fatias.filter(cabe).map((f) => {
        const [px, py] = f.fim - f.inicio > 0.99999 ? [cx, cy] : em(meio(f), raio * 0.46)
        // No celular o R$ fica em uma linha própria, para o número continuar grande
        const valor = folgado ? formatarReais(f.valor) : formatarReais(f.valor).replace(/^R\$\s/, '')
        const corpo = Math.min(folgado ? 22 : 17, (raio * 0.9) / (valor.length * 0.72))
        return (
          <g key={f.chave} textAnchor="middle" fill={f.tom.textoForte}>
            <text x={px} y={py - (folgado ? 8 : 9)} className="dentro">{cortar(f.nome, 14)}</text>
            {!folgado && <text x={px} y={py + 9}>R$</text>}
            <text x={px} y={py + (folgado ? 14 : 28)} style={{ font: `400 ${corpo}px var(--numeros)` }}>{valor}</text>
            <text x={px} y={py + (folgado ? 34 : 46)}>{parte(f.valor)}</text>
          </g>
        )
      })}
      {fora.map((f, i) => {
        const y = cy + (i - (fora.length - 1) / 2) * linha
        const [ax, ay] = em(meio(f), raio - 5)
        const borda = em(meio(f), raio + (folgado ? 14 : 7)).join(' ')
        return (
          <g key={f.chave}>
            {comLinhas && <path className="guia" d={`M${ax} ${ay}L${borda}L${x - 6} ${y}`} />}
            {comLinhas && <circle cx={ax} cy={ay} r={3} />}
            <rect x={x - 4} y={y - 16} width={10} height={32} rx={2} fill={f.tom.forte} />
            <text x={x + 13} y={y - 3}>{cortar(f.nome, folgado ? 22 : 15)}</text>
            <text x={x + 13} y={y + 14} className="valor">{formatarReais(f.valor)}{folgado && <tspan className="parte" dx={8}>{parte(f.valor)}</tspan>}</text>
          </g>
        )
      })}
    </svg>
  )
}
