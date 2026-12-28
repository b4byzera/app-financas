import { useState } from 'react'
import { explicarErro } from './supabase'

/** Grava, mostra o erro em português e só segue adiante se deu certo. */
export function useGravar() {
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  async function gravar(pedido: PromiseLike<{ error: { code?: string; message?: string } | null }>, aoConcluir: () => void) {
    setSalvando(true)
    const { error } = await pedido
    setSalvando(false)
    // P0001 são os avisos em português escritos nas funções do banco
    setErro(!error ? '' : error.code === 'P0001' && error.message ? error.message : explicarErro(error))
    if (!error) aoConcluir()
  }
  return { erro, setErro, salvando, gravar }
}
