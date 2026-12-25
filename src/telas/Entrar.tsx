import { useState, type FormEvent } from 'react'
import { diaDaSemana, hoje, mesDe, nomeCurtoDoMes, numeroDoDia } from '../datas'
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
      <div className="azul" aria-hidden="true">
        <p className="num">{nomeCurtoDoMes(mesDe(hoje()))}</p>
        <p className="gigante">{numeroDoDia(hoje())}</p>
        <p className="dia-semana">{diaDaSemana(hoje())}</p>
      </div>
      <form onSubmit={entrar}>
        <h1>Entrar</h1>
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
