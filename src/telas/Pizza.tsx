import { useState, type PointerEvent } from 'react'
import { formatarReais, somar } from '../dinheiro'
import { caminhos, type Fatia } from '../pizza'
import './pizza.css'

const porcento = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

export function Pizza({ entrou, saiu, fatias }: { entrou: number; saiu: number; fatias: Fatia[] }) {
  const [ativa, setAtiva] = useState<string | null>(null)
  const desenho = caminhos(fatias)
  if (desenho.length === 0) return <p className="pizza-vazia">Nada recebido ou pago neste mês.</p>

  // A porcentagem é a parte da pizza: entradas e saídas somadas
  const total = somar([entrou, saiu])
  const parte = (valor: number) => {
    const fracao = total > 0 ? valor / total : 0
    return fracao > 0 && fracao < 0.001 ? '<0,1%' : porcento.format(fracao)
  }
  const saldo = somar([entrou, -saiu])
  const situacao = saldo < 0 ? `Faltaram ${formatarReais(-saldo)}` : `Sobraram ${formatarReais(saldo)}`
  const escolhida = desenho.find((c) => c.fatia.chave === ativa)
  const entrada = fatias.find((f) => f.entrada)
  const saidas = fatias.filter((f) => !f.entrada)

  const destacar = (chave: string) => ({
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') setAtiva(chave) },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') setAtiva(null) },
    onClick: () => setAtiva(chave),
  })
  const item = (f: Fatia) => (
    <button
      type="button" className="pizza-item" aria-current={ativa === f.chave || undefined}
      {...destacar(f.chave)} onFocus={() => setAtiva(f.chave)} onBlur={() => setAtiva(null)}
    >
      <i style={{ background: f.cor }} aria-hidden="true" />
      <span className="pizza-nome">{f.nome}</span>
      <span className="pizza-numeros"><span>{formatarReais(f.valor)}</span> <small>{parte(f.valor)}</small></span>
    </button>
  )
  const grupo = (nome: string, valor: number) => (
    <p className="pizza-grupo">
      <span className="pizza-nome">{nome}</span>
      <span className="pizza-numeros"><span>{formatarReais(valor)}</span> <small>{parte(valor)}</small></span>
    </p>
  )

  return (
    <div className="pizza">
      <p className="pizza-situacao">{situacao}</p>
      <div className="pizza-corpo">
        <div className="pizza-desenho">
          <svg
            viewBox="0 0 100 100" role="img"
            aria-label={`Gráfico de pizza. Entradas: ${formatarReais(entrou)}. Saídas: ${formatarReais(saiu)}. ${situacao}.`}
          >
            {desenho.map(({ fatia, d }) => (
              <path
                key={fatia.chave} d={d} fill={fatia.cor} {...destacar(fatia.chave)}
                className={escolhida && escolhida.fatia !== fatia ? 'pizza-fora' : undefined}
              />
            ))}
            {/* O contorno é desenhado por cima para as fatias vizinhas não o cobrirem */}
            {escolhida && <path className="pizza-contorno" d={escolhida.d} />}
          </svg>
          <p className="pizza-destaque" aria-live="polite">
            {escolhida && (
              <>
                <span>{escolhida.fatia.nome}</span>
                <span><strong>{formatarReais(escolhida.fatia.valor)}</strong>{' '}<span>{parte(escolhida.fatia.valor)}</span></span>
              </>
            )}
          </p>
        </div>
        <ul className="pizza-legenda">
          <li>{entrada ? item(entrada) : grupo('Entradas', entrou)}</li>
          <li>
            {grupo('Saídas', saiu)}
            {saidas.length > 0 && <ul>{saidas.map((f) => <li key={f.chave}>{item(f)}</li>)}</ul>}
          </li>
        </ul>
      </div>
    </div>
  )
}
