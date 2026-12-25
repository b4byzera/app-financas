import { createClient } from '@supabase/supabase-js'
import { fetchDemo } from './demo'
import { CHAVE_PADRAO, URL_PADRAO } from './projeto'

const URL_PROJETO = import.meta.env.VITE_SUPABASE_URL ?? URL_PADRAO
const CHAVE_PUBLICAVEL = import.meta.env.VITE_SUPABASE_KEY ?? CHAVE_PADRAO

/** Versão de demonstração: dados inventados na memória do navegador, sem falar com o banco. */
export const DEMO = import.meta.env.VITE_DEMO === '1'

export const supabase = DEMO
  ? createClient('https://demo.invalid', 'demo', { global: { fetch: fetchDemo }, auth: { persistSession: false, autoRefreshToken: false } })
  : createClient(URL_PROJETO, CHAVE_PUBLICAVEL)

if (DEMO) void supabase.auth.signInWithPassword({ email: 'demo@exemplo.com', password: 'demo' })

type ErroDoBanco = { code?: string; message?: string }

/** Transforma um erro técnico em uma frase que diz o que fazer. */
export function explicarErro(erro: ErroDoBanco): string {
  if (erro.code === 'invalid_credentials') return 'E-mail ou senha incorretos. Confira e tente de novo.'
  if (erro.code === 'user_banned') return 'Este usuário está bloqueado. Fale com quem administra o app.'
  if (erro.code === 'over_request_rate_limit') return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
  if (erro.code === 'weak_password') return 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.'
  if (erro.code === 'same_password') return 'A nova senha precisa ser diferente da atual.'
  if (erro.code === '23505') return 'Já existe um item com esse nome. Escolha outro.'
  if (/fetch|network/i.test(erro.message ?? '')) return 'Sem internet. Confira sua conexão e tente de novo.'
  return 'Não foi possível concluir. Tente de novo em instantes.'
}
