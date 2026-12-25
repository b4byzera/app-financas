// Imita, na memória, a parte do Supabase que o app usa. Só entra na versão de demonstração (VITE_DEMO=1).
import { hoje, mesDe, somarDias, somarMeses } from './datas'
import { gerarParcelas } from './emprestimos'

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
    ['Moradia', '#6527B6'], ['Mercado', '#D2800C'], ['Restaurantes', '#E21409'], ['Transporte', '#0E9CE3'], ['Saúde', '#E05EA9'], ['Lazer', '#683B00'],
  ].map(([nome, cor]) => cat(nome, 'despesa', cor))
  const salario = cat('Salário', 'receita', '#007E42')
  const extras = cat('Outras receitas', 'receita', '#007E42')

  const lancamentos: Linha[] = []
  const transferencias: Linha[] = []
  const atual = mesDe(hoje())
  for (let m = -2; m <= 1; m++) {
    const mes = somarMeses(atual, m)
    const por = (dia: number, tipo: string, descricao: string, valor: number, c: Linha, daConta = banco, comercio: string | null = null) => {
      const data = `${mes}-${String(dia).padStart(2, '0')}`
      // O mês que vem só mostra as contas fixas, ainda pendentes
      if (m === 1 && ![moradia, salario].includes(c)) return
      if (data > hoje() && ![moradia, salario, saude].includes(c)) return
      lancamentos.push(novo({ tipo, descricao, valor, data, pago: data <= hoje(), categoria_id: c.id, conta_id: daConta.id, comercio, observacao: null }))
    }
    por(5, 'receita', 'Salário', 5200, salario)
    por(6, 'despesa', 'Aluguel', 1650, moradia)
    por(10, 'despesa', 'Conta de luz', 187.4 + m * 9, moradia)
    por(12, 'despesa', 'Internet', 109.9, moradia)
    por(3, 'despesa', 'Feira', 86.35, mercado, carteira)
    por(8, 'despesa', 'Compra do mês', 642.18 + m * 35, mercado, banco, 'Supermercado Central')
    por(18, 'despesa', 'Supermercado', 214.7, mercado)
    por(9, 'despesa', 'Almoço', 38.5, restaurantes, carteira, 'Padaria do Bairro')
    por(15, 'despesa', 'Pizza com amigos', 96, restaurantes, banco, 'Cantina da Praça')
    por(7, 'despesa', 'Recarga do bilhete', 120, transporte)
    por(16, 'despesa', 'Corrida de aplicativo', 27.9, transporte)
    por(28, 'despesa', 'Plano de saúde', 389, saude)
    por(14, 'despesa', 'Cinema', 54, lazer)
    por(17, 'receita', 'Venda de usados', 180 + m * 40, extras)
    if (`${mes}-06` <= hoje()) transferencias.push(novo({ conta_origem_id: banco.id, conta_destino_id: reserva.id, valor: 500, data: `${mes}-06` }))
    if (`${mes}-02` <= hoje()) transferencias.push(novo({ conta_origem_id: banco.id, conta_destino_id: carteira.id, valor: 150, data: `${mes}-02` }))
  }
  lancamentos.push(novo({ tipo: 'despesa', descricao: 'Dentista', valor: 220, data: somarDias(hoje(), -2), pago: false, categoria_id: saude.id, conta_id: banco.id, comercio: null, observacao: null }))
  const emprestimos: Linha[] = []
  const parcelas_emprestimo: Linha[] = []
  // Cada parcela é [vencimento, dia do pagamento ou null]
  const emprestimo = (sentido: string, pessoa: string, valor: number, diasAtras: number, conta: Linha, parcelas: [string, string | null][]) => {
    const e = novo({ sentido, pessoa, valor, data: somarDias(hoje(), -diasAtras), conta_id: conta.id, observacao: null })
    emprestimos.push(e)
    parcelas.forEach(([vence_em, pago_em], i) => parcelas_emprestimo.push(novo({
      emprestimo_id: e.id, numero: i + 1, valor: valor / parcelas.length, vence_em, pago_em, conta_pagamento_id: pago_em && conta.id,
    })))
  }
  const em = (dias: number) => somarDias(hoje(), dias)
  emprestimo('pedi', 'Marcos', 600, 50, banco, [[em(-25), em(-26)], ...gerarParcelas(1, 3, em(5)).map((p): [string, null] => [p.vence_em, null])])
  emprestimo('emprestei', 'Júlia', 250, 12, banco, [[em(3), null]])
  emprestimo('emprestei', 'Rafael', 180, 45, carteira, [[em(-15), em(-16)]])
  return {
    contas: [banco, carteira, reserva],
    categorias: [moradia, mercado, restaurantes, transporte, saude, lazer, salario, extras],
    lancamentos, transferencias, emprestimos, parcelas_emprestimo,
  }
}

const saldos = (b: Banco) => b.contas.map((c) => {
  const soma = (linhas: Linha[], campo: string, sinal: (l: Linha) => number) =>
    linhas.reduce((t, l) => (l[campo] === c.id ? t + sinal(l) * Math.round(Number(l.valor) * 100) : t), 0)
  const centavos = Math.round(Number(c.saldo_inicial) * 100)
    + soma(b.lancamentos, 'conta_id', (l) => (!l.pago ? 0 : l.tipo === 'receita' ? 1 : -1))
    + soma(b.transferencias, 'conta_destino_id', () => 1) + soma(b.transferencias, 'conta_origem_id', () => -1)
    + soma(b.emprestimos, 'conta_id', (e) => (e.sentido === 'pedi' ? 1 : -1))
    + soma(b.parcelas_emprestimo, 'conta_pagamento_id', (p) => (b.emprestimos.find((e) => e.id === p.emprestimo_id)?.sentido === 'pedi' ? -1 : 1))
  return { conta_id: c.id, saldo: centavos / 100 }
})

/** Imita a função salvar_emprestimo do banco: confere tudo antes de mudar qualquer linha. */
function salvarEmprestimo(b: Banco, { p_id, p_dados, p_parcelas }: { p_id: string | null; p_dados: object; p_parcelas: Linha[] }) {
  const recusar = (message: string) => responder(400, { code: 'P0001', message })
  if (p_parcelas.length < 1 || p_parcelas.length > 99) return recusar('Um empréstimo precisa ter de 1 a 99 parcelas.')
  if (p_id && !b.emprestimos.some((e) => e.id === p_id)) return recusar('Empréstimo não encontrado.')
  const antigas = b.parcelas_emprestimo.filter((p) => p.emprestimo_id === p_id)
  const mudou = (a: Linha) => !p_parcelas.some((p) => p.id === a.id && p.valor === a.valor && p.vence_em === a.vence_em)
  if (antigas.some((a) => a.pago_em && mudou(a))) return recusar('Uma parcela já paga não pode ser alterada. Volte a parcela para em aberto primeiro.')
  if (p_parcelas.some((p) => p.id && !antigas.some((a) => a.id === p.id))) return recusar('Parcela não encontrada. Feche e abra o empréstimo de novo.')

  const id = p_id ?? crypto.randomUUID()
  b.emprestimos = p_id
    ? b.emprestimos.map((e) => (e.id === id ? { ...e, ...p_dados } : e))
    : [...b.emprestimos, { ...p_dados, id, criado_em: new Date().toISOString() }]
  const novas = [...p_parcelas].sort((x, y) => String(x.vence_em).localeCompare(String(y.vence_em)))
    .map((p, i) => ({ pago_em: null, conta_pagamento_id: null, ...antigas.find((a) => a.id === p.id), ...p, id: p.id ?? crypto.randomUUID(), emprestimo_id: id, numero: i + 1 }))
  b.parcelas_emprestimo = [...b.parcelas_emprestimo.filter((p) => p.emprestimo_id !== id), ...novas]
  return responder(200, id)
}

const responder = (status: number, corpo?: unknown) =>
  new Response(corpo === undefined ? null : JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } })

const comparar: Record<string, (a: string, b: string) => boolean> = {
  eq: (a, b) => a === b, gte: (a, b) => a >= b, lte: (a, b) => a <= b, lt: (a, b) => a < b, gt: (a, b) => a > b, is: (a, b) => a === b,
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
    if (ordem) linhas.sort((x, y) => String(x[ordem]).localeCompare(String(y[ordem]), 'pt-BR', { numeric: true }))
    return responder(200, linhas)
  }

  if (opcoes.method === 'DELETE') {
    b[tabela] = b[tabela].filter((l) => !serve(l))
    if (tabela === 'emprestimos') b.parcelas_emprestimo = b.parcelas_emprestimo.filter((p) => b.emprestimos.some((e) => e.id === p.emprestimo_id))
    return responder(204)
  }
  if (tabela === 'salvar_emprestimo') return salvarEmprestimo(b, JSON.parse(String(opcoes.body)))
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
