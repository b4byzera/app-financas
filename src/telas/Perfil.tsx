import { useState, type FormEvent } from 'react'
import { DEMO, explicarErro, supabase } from '../supabase'

export function Perfil({ email }: { email: string }) {
  const [erro, setErro] = useState('')
  const [pronto, setPronto] = useState(false)
  const [salvando, setSalvando] = useState(false)

  async function trocarSenha(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const campos = new FormData(formulario)
    const senha = String(campos.get('nova'))
    setPronto(false)
    if (senha !== campos.get('repetida')) return setErro('As duas senhas estão diferentes. Digite de novo.')
    setErro('')
    setSalvando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setSalvando(false)
    if (error) return setErro(explicarErro(error))
    formulario.reset()
    setPronto(true)
  }

  if (DEMO) return <><header className="topo"><h1>Perfil</h1></header><p>No app de verdade, aqui dá para trocar a senha e sair. A prévia não usa login.</p></>

  return (
    <>
      <header className="topo">
        <h1>Perfil</h1>
        <button onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sair</button>
      </header>
      <p>Você entrou como <strong>{email}</strong>.</p>
      <form className="senha" onSubmit={trocarSenha}>
        <h2>Trocar senha</h2>
        <input type="hidden" name="email" autoComplete="username" value={email} readOnly />
        <label>
          Nova senha
          <input name="nova" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <label>
          Repita a nova senha
          <input name="repetida" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {pronto && <p role="status">Senha trocada.</p>}
        <button className="principal" disabled={salvando}>Trocar senha</button>
      </form>
    </>
  )
}
