// Imita, na memória, a parte do Supabase que o app usa. Só entra na versão de demonstração (VITE_DEMO=1).
import { hoje, mesDe, somarDias, somarMeses } from './datas'

type Linha = Record<string, unknown> & { id: string }
type Banco = Record<string, Linha[]>
let banco: Banco | undefined

const USUARIO = { id: '00000000-0000-4000-8000-000000000001', email: 'demo@exemplo.com', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' }

function criar(): Banco {
  let n = 0
  const novo = (dados: object) => ({ id: `d${++n}`, criado_em: String(n).padStart(6, '0'), ...dados }) as Linha
  const conta = (nome: string, tipo: string, saldo_inicial: number) => novo({ nome, tipo, saldo_inicial, arquivada: false })
  const cat = (nome: string, tipo: string, cor: string) => novo({ nome, tipo, cor, arquivada: false })
  const banco = conta('Banco principal', 'corrente', 2150)
  const carteira = conta('Carteira', 'dinheiro', 120)
  const reserva = conta('Reserva', 'poupanca', 6000)
  const [moradia, mercado, restaurantes, transporte, saude, lazer] = [
    ['Moradia', '#1F6F9F'], ['Mercado', '#B03A78'], ['Restaurantes', '#C2463A'], ['Transporte', '#D99A1C'], ['Saúde', '#7B4F9D'], ['Lazer', '#A8642A'],
  ].map(([nome, cor]) => cat(nome, 'despesa', cor))
  const salario = cat('Salário', 'receita', '#3B7F5C')
  const extras = cat('Outras receitas', 'receita', '#3B7F5C')

  const lancamentos: Linha[] = []
  const transferencias: Linha[] = []
  const atual = mesDe(hoje())
  for (let m = -2; m <= 1; m++) {
    const mes = somarMeses(atual, m)
    const por = (dia: number, tipo: string, descricao: string, valor: number, c: Linha, daConta = banco) => {
      const data = `${mes}-${String(dia).padStart(2, '0')}`
      // O mês que vem só mostra as contas fixas, ainda pendentes
      if (m === 1 && ![moradia, salario].includes(c)) return
      if (data > hoje() && ![moradia, salario, saude].includes(c)) return
      lancamentos.push(novo({ tipo, descricao, valor, data, pago: data <= hoje(), categoria_id: c.id, conta_id: daConta.id, observacao: null }))
    }
    por(5, 'receita', 'Salário', 5200, salario)
    por(6, 'despesa', 'Aluguel', 1650, moradia)
    por(10, 'despesa', 'Conta de luz', 187.4 + m * 9, moradia)
    por(12, 'despesa', 'Internet', 109.9, moradia)
    por(3, 'despesa', 'Feira', 86.35, mercado, carteira)
    por(8, 'despesa', 'Compra do mês', 642.18 + m * 35, mercado)
    por(18, 'despesa', 'Supermercado', 214.7, mercado)
    por(9, 'despesa', 'Almoço', 38.5, restaurantes, carteira)
    por(15, 'despesa', 'Pizza com amigos', 96, restaurantes)
    por(7, 'despesa', 'Recarga do bilhete', 120, transporte)
    por(16, 'despesa', 'Corrida de aplicativo', 27.9, transporte)
    por(28, 'despesa', 'Plano de saúde', 389, saude)
    por(14, 'despesa', 'Cinema', 54, lazer)
    por(17, 'receita', 'Venda de usados', 180 + m * 40, extras)
    if (`${mes}-06` <= hoje()) transferencias.push(novo({ conta_origem_id: banco.id, conta_destino_id: reserva.id, valor: 500, data: `${mes}-06` }))
    if (`${mes}-02` <= hoje()) transferencias.push(novo({ conta_origem_id: banco.id, conta_destino_id: carteira.id, valor: 150, data: `${mes}-02` }))
  }
  lancamentos.push(novo({ tipo: 'despesa', descricao: 'Dentista', valor: 220, data: somarDias(hoje(), -2), pago: false, categoria_id: saude.id, conta_id: banco.id, observacao: null }))
  return {
    contas: [banco, carteira, reserva],
    categorias: [moradia, mercado, restaurantes, transporte, saude, lazer, salario, extras],
    lancamentos, transferencias,
    emprestimos: [
      novo({ sentido: 'pedi', pessoa: 'Marcos', valor: 600, data: somarDias(hoje(), -20), vence_em: somarDias(hoje(), 5), conta_id: banco.id, pago_em: null, conta_pagamento_id: null, observacao: null }),
      novo({ sentido: 'emprestei', pessoa: 'Júlia', valor: 250, data: somarDias(hoje(), -12), vence_em: somarDias(hoje(), 3), conta_id: banco.id, pago_em: null, conta_pagamento_id: null, observacao: null }),
      novo({ sentido: 'emprestei', pessoa: 'Rafael', valor: 180, data: somarDias(hoje(), -45), vence_em: somarDias(hoje(), -15), conta_id: carteira.id, pago_em: somarDias(hoje(), -16), conta_pagamento_id: carteira.id, observacao: null }),
    ],
  }
}

const saldos = (b: Banco) => b.contas.map((c) => {
  const soma = (linhas: Linha[], campo: string, sinal: (l: Linha) => number) =>
    linhas.reduce((t, l) => (l[campo] === c.id ? t + sinal(l) * Math.round(Number(l.valor) * 100) : t), 0)
  const centavos = Math.round(Number(c.saldo_inicial) * 100)
    + soma(b.lancamentos, 'conta_id', (l) => (!l.pago ? 0 : l.tipo === 'receita' ? 1 : -1))
    + soma(b.transferencias, 'conta_destino_id', () => 1) + soma(b.transferencias, 'conta_origem_id', () => -1)
    + soma(b.emprestimos, 'conta_id', (e) => (e.sentido === 'pedi' ? 1 : -1))
    + soma(b.emprestimos, 'conta_pagamento_id', (e) => (e.sentido === 'pedi' ? -1 : 1))
  return { conta_id: c.id, saldo: centavos / 100 }
})

const responder = (status: number, corpo?: unknown) =>
  new Response(corpo === undefined ? null : JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })

const comparar: Record<string, (a: string, b: string) => boolean> = {
  eq: (a, b) => a === b, gte: (a, b) => a >= b, lte: (a, b) => a <= b, lt: (a, b) => a < b, is: (a, b) => a === b,
}

export async function fetchDemo(entrada: RequestInfo | URL, opcoes: RequestInit = {}): Promise<Response> {
  const url = new URL(String(entrada))
  if (url.pathname.startsWith('/auth/')) {
    const base64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '')
    const exp = Math.floor(Date.now() / 1000) + 31_536_000
    return responder(200, {
      access_token: `${base64({ alg: 'HS256' })}.${base64({ sub: USUARIO.id, exp })}.x`,
      token_type: 'bearer', expires_in: 31_536_000, expires_at: exp, refresh_token: 'demo', user: USUARIO,
    })
  }

  const b = (banco ??= criar())
  const tabela = url.pathname.split('/').pop()!
  const filtros = [...url.searchParams].filter(([campo]) => !['select', 'order', 'columns'].includes(campo))
  const serve = (l: Record<string, unknown>) => filtros.every(([campo, regra]) => {
    const ponto = regra.indexOf('.')
    return comparar[regra.slice(0, ponto)](String(l[campo]), regra.slice(ponto + 1))
  })
  if (!opcoes.method || opcoes.method === 'GET') {
    const linhas = (tabela === 'saldos_contas' ? saldos(b) : b[tabela]).filter(serve) as Record<string, unknown>[]
    const ordem = url.searchParams.get('order')?.split('.')[0]
    if (ordem) linhas.sort((x, y) => String(x[ordem]).localeCompare(String(y[ordem]), 'pt-BR'))
    return responder(200, linhas)
  }

  if (opcoes.method === 'DELETE') {
    b[tabela] = b[tabela].filter((l) => !serve(l))
    return responder(204)
  }
  const dados = JSON.parse(String(opcoes.body)) as Linha | Linha[]
  const repetido = (nova: Record<string, unknown>, id?: string) => 'nome' in nova
    && b[tabela].some((l) => l.id !== id && l.nome === nova.nome && (tabela !== 'categorias' || l.tipo === nova.tipo))
  if (opcoes.method === 'PATCH') {
    const alvo = b[tabela].filter(serve)
    if (alvo.some((l) => repetido({ ...l, ...dados }, l.id))) return responder(409, { code: '23505' })
    b[tabela] = b[tabela].map((l) => (alvo.includes(l) ? { ...l, ...dados } : l))
    return responder(204)
  }
  const novas = [dados].flat()
  if (novas.some((l) => repetido(l))) return responder(409, { code: '23505' })
  b[tabela] = [...b[tabela], ...novas.map((l) => ({ arquivada: false, ...l, id: crypto.randomUUID(), criado_em: new Date().toISOString() }))]
  return responder(201)
}
