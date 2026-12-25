import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Icone } from './Icone'

/** Sobe do rodapé no celular e fica no centro no computador. Com capa, o conteúdo desenha o próprio título. */
export function Janela({ titulo, capa, aoFechar, children }: {
  titulo: string; capa?: boolean; aoFechar: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // useLayoutEffect fecha antes de a janela sair da página, e o foco volta para o botão que a abriu
  useLayoutEffect(() => {
    const janela = ref.current!
    janela.showModal()
    janela.querySelector<HTMLElement>('[data-foco=true]')?.focus()
    return () => janela.close()
  }, [])
  return (
    <dialog
      ref={ref} aria-label={titulo} onCancel={(e) => { e.preventDefault(); aoFechar() }}
      // Tocar fora só fecha o que não tem nada digitado
      onClick={capa ? (e) => { if (e.target === ref.current) aoFechar() } : undefined}
    >
      {!capa && (
        <header className="azul janela-topo">
          <h2>{titulo}</h2>
          <button type="button" className="redondo" aria-label="Fechar" onClick={aoFechar}><Icone nome="fechar" /></button>
        </header>
      )}
      {children}
    </dialog>
  )
}
