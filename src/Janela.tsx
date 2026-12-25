import { useEffect, useRef, type ReactNode } from 'react'

export function Janela({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const janela = ref.current!
    janela.showModal()
    return () => janela.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={(e) => { e.preventDefault(); aoFechar() }}>
      <h2>{titulo}</h2>
      {children}
    </dialog>
  )
}
