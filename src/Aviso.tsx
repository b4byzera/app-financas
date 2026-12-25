import { useEffect, useState } from 'react'
import { ouvirAvisos, type Recado } from './avisos'
import { explicarErro } from './supabase'

export function Aviso() {
  const [recado, setRecado] = useState<Recado | null>(null)
  useEffect(() => ouvirAvisos(setRecado), [])
  useEffect(() => {
    if (!recado) return
    const relogio = setTimeout(() => setRecado(null), 7000)
    return () => clearTimeout(relogio)
  }, [recado])

  async function desfazer() {
    setRecado(null)
    try { await recado!.desfazer!() }
    catch (falha) { setRecado({ texto: explicarErro(falha as Error) }) }
  }
  return (
    <div role="status">
      {recado && (
        <p className="recado escuro">
          <span>{recado.texto}</span>
          {recado.desfazer && <button onClick={desfazer}>Desfazer</button>}
        </p>
      )}
    </div>
  )
}
