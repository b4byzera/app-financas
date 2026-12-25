import { useState, type FormEvent } from 'react'
import { explicarErro, supabase } from '../supabase'

export function Entrar() {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const campos = new FormData(evento.currentTarget)
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({
      email: String(campos.get('email')).trim(),
      password: String(campos.get('senha')),
    })
    setEnviando(false)
    if (error) setErro(explicarErro(error))
  }

  return (
    <main className="entrar">
      <div className="faixas" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <form onSubmit={entrar}>
        <h1>Finanças</h1>
        <label>
          E-mail
          <input name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label>
          Senha
          <input name="senha" type="password" autoComplete="current-password" required />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="principal" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}
