import { useCallback, useEffect, useState } from 'react'
import { ouvirMudancas } from './avisos'
import { explicarErro } from './supabase'

/** Busca dados e ignora respostas atrasadas, como as de um mês que já não está na tela. */
export function useCarregar<T>(buscar: () => Promise<T>, chave: string) {
  const [estado, setEstado] = useState<{ chave: string; dados: T }>()
  const [erro, setErro] = useState('')
  const [vez, setVez] = useState(0)

  useEffect(() => {
    let atual = true
    buscar().then(
      (dados) => { if (atual) { setEstado({ chave, dados }); setErro('') } },
      (falha) => { if (atual) setErro(explicarErro(falha)) },
    )
    return () => { atual = false }
    // "buscar" muda a cada desenho da tela; quem manda é a chave
  }, [chave, vez])

  const recarregar = useCallback(() => setVez((v) => v + 1), [])
  useEffect(() => ouvirMudancas(recarregar), [recarregar])
  return { dados: estado?.chave === chave ? estado.dados : undefined, erro, recarregar }
}
