// Imita, na memória, a parte do Supabase que o app usa. Só entra na versão de demonstração (VITE_DEMO=1).
import { datasDaFatura, mesDaFatura } from './cartoes'
import { diaNoMes, hoje, mesDe, somarDias, somarMeses } from './datas'
import { gerarParcelas } from './emprestimos'

type Linha = Record<string, unknown> & { id: string }
type Banco = Record<string, Linha[]>
let banco: Banco | undefined
const novoId = () => crypto.randomUUID()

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
  const vazios = { fatura_id: null, compra_parcelada_id: null, parcela: null, recorrencia_id: null, forma: null }
  const b: Banco = {
    contas: [banco, carteira, reserva],
    categorias: [moradia, mercado, restaurantes, transporte, saude, lazer, salario, extras],
    lancamentos: lancamentos.map((l) => ({ ...vazios, ...l })), transferencias, emprestimos, parcelas_emprestimo,
    cartoes: [novo({ nome: 'Cartão azul', limite: 3000, dia_fechamento: 25, dia_vencimento: 5, arquivado: false })],
    faturas: [], compras_parceladas: [], pagamentos_fatura: [], recorrencias: [],
    orcamentos: [[mercado, 1000], [restaurantes, 120], [transporte, 300]].map(([c, limite]) => novo({ categoria_id: (c as Linha).id, mes: `${somarMeses(atual, -2)}-01`, limite })),
  }
  const cartao = b.cartoes[0].id
  const comprar = (dias: number, descricao: string, valor: number, parcelas: number, c: Linha) =>
    salvarCompra(b, { p_item: null, p_dados: { cartao_id: cartao, data: somarDias(hoje(), dias), descricao, valor, parcelas, categoria_id: c.id, comercio: null, observacao: null } })
  comprar(-50, 'Tênis', 360, 4, lazer)
  comprar(-20, 'Farmácia', 74.9, 1, saude)
  comprar(-6, 'Jantar', 132, 1, restaurantes)
  for (const f of totais(b).filter((f) => f.vence_em < hoje())) b.pagamentos_fatura.push(novo({ fatura_id: f.fatura_id, conta_id: banco.id, valor: f.total, data: f.vence_em }))
  // A conta de telefone já se repete há alguns meses; as outras vieram dos lançamentos acima
  const repetir = (descricao: string, valor: number, dia: number, c: Linha, noCartao = false) => {
    const mes = somarMeses(atual, noCartao ? 0 : -4)
    b.recorrencias.push(novo({ tipo: c.tipo, descricao, valor, categoria_id: c.id, conta_id: noCartao ? null : banco.id, cartao_id: noCartao ? cartao : null, dia, inicio: diaNoMes(mes, dia), fim: null, gerado_ate: null }))
  }
  repetir('Telefone', 70, 20, moradia)
  repetir('Streaming', 39.9, 12, lazer, true)
  gerar(b, `${somarMeses(atual, 1)}-28`)
  b.lancamentos = b.lancamentos.map((l) => (l.recorrencia_id && String(l.data) < hoje() ? { ...l, pago: true } : l))
  return b
}

const totais = (b: Banco) => b.faturas.map((f) => {
  const soma = (linhas: Linha[]) => linhas.filter((l) => l.fatura_id === f.id).reduce((t, l) => t + Math.round(Number(l.valor) * 100), 0) / 100
  const total = soma(b.lancamentos)
  const pago = soma(b.pagamentos_fatura)
  const { id, ...resto } = f
  return { ...resto, fatura_id: id, total, pago, em_aberto: Math.round((total - pago) * 100) / 100 } as unknown as Record<string, unknown> & { fatura_id: string; vence_em: string; total: number }
})

type Cartao = { dia_fechamento: number; dia_vencimento: number }
const cartaoDe = (b: Banco, id: unknown) => b.cartoes.find((c) => c.id === id) as unknown as Cartao
function garantirFatura(b: Banco, cartao_id: unknown, mes: string) {
  const achada = b.faturas.find((f) => f.cartao_id === cartao_id && f.mes === `${mes}-01`)
  if (achada) return achada.id
  const nova = { id: novoId(), cartao_id, mes: `${mes}-01`, ...datasDaFatura(mes, cartaoDe(b, cartao_id)) }
  b.faturas.push(nova)
  return nova.id
}

/** Imita salvar_compra. */
function salvarCompra(b: Banco, { p_item, p_dados }: { p_item: string | null; p_dados: Record<string, unknown> }) {
  const { cartao_id, parcelas, valor, data, ...resto } = p_dados as { cartao_id: string; parcelas: number; valor: number; data: string }
  if (Math.round(valor * 100) < parcelas) return responder(400, { code: 'P0001', message: 'O valor é pequeno demais para tantas parcelas.' })
  const mes = mesDaFatura(data, cartaoDe(b, cartao_id))
  const antigo = b.lancamentos.find((l) => l.id === p_item)
  const base = { ...resto, tipo: 'despesa', pago: true, conta_id: null, criado_em: new Date().toISOString(), compra_parcelada_id: null, parcela: null, recorrencia_id: null, forma: null }
  if (antigo && parcelas === 1 && !antigo.compra_parcelada_id) {
    b.lancamentos = b.lancamentos.map((l) => (l === antigo ? { ...l, ...resto, tipo: 'despesa', pago: true, conta_id: null, valor, data, fatura_id: garantirFatura(b, cartao_id, mes) } : l))
    return responder(204)
  }
  if (antigo) {
    b.lancamentos = b.lancamentos.filter((l) => l !== antigo && !(antigo.compra_parcelada_id && l.compra_parcelada_id === antigo.compra_parcelada_id))
    b.compras_parceladas = b.compras_parceladas.filter((c) => c.id !== antigo.compra_parcelada_id)
  }
  const compra = parcelas > 1 ? novoId() : null
  if (compra) b.compras_parceladas.push({ id: compra, valor_total: valor, parcelas, comprado_em: data })
  gerarParcelas(valor, parcelas, data).forEach((p, i) => b.lancamentos.push({
    ...base, id: novoId(), valor: p.valor, data: p.vence_em, fatura_id: garantirFatura(b, cartao_id, somarMeses(mes, i)), compra_parcelada_id: compra, parcela: compra && i + 1,
  }))
  return responder(204)
}

const faturaDoDia = (b: Banco, cartao_id: unknown, data: string) => (cartao_id ? garantirFatura(b, cartao_id, mesDaFatura(data, cartaoDe(b, cartao_id))) : null)

/** Imita gerar_recorrencias. */
function gerar(b: Banco, ate: string) {
  let criados = 0
  for (const r of b.recorrencias) {
    let mes = r.gerado_ate ? somarMeses(mesDe(String(r.gerado_ate)), 1) : mesDe(String(r.inicio))
    for (; mes <= mesDe(ate); mes = somarMeses(mes, 1)) {
      const data = diaNoMes(mes, Number(r.dia))
      if (r.fim && data > String(r.fim)) break
      r.gerado_ate = `${mes}-01`
      if (b.lancamentos.some((l) => l.recorrencia_id === r.id && l.data === data)) continue
      b.lancamentos.push({
        id: novoId(), criado_em: new Date().toISOString(), tipo: r.tipo, descricao: r.descricao, valor: r.valor, data, pago: Boolean(r.cartao_id), categoria_id: r.categoria_id,
        conta_id: r.conta_id, fatura_id: faturaDoDia(b, r.cartao_id, data), compra_parcelada_id: null, parcela: null, recorrencia_id: r.id, forma: null, comercio: null, observacao: null,
      })
      criados++
    }
  }
  return criados
}
const aindaVence = (l: Linha, id: string, dia: string) => l.recorrencia_id === id && String(l.data) >= dia && (!l.pago || Boolean(l.fatura_id))

/** Imita salvar_recorrencia. */
function salvarRecorrencia(b: Banco, { p_id, p_dados: { todos, ...dados }, p_hoje, p_ate }: { p_id: string | null; p_dados: Record<string, unknown>; p_hoje: string; p_ate: string }) {
  if (!p_id) b.recorrencias.push({ ...dados, id: novoId(), gerado_ate: null })
  else {
    const r = b.recorrencias.find((x) => x.id === p_id)!
    Object.assign(r, dados)
    let cortado = ''
    b.lancamentos = b.lancamentos.flatMap((l) => {
      if (!aindaVence(l, p_id, p_hoje)) return [l]
      const data = diaNoMes(mesDe(String(l.data)), Number(r.dia))
      if (r.fim && data > String(r.fim)) {
        if (!cortado || String(l.data) < cortado) cortado = String(l.data)
        return []
      }
      return [{ ...l, descricao: r.descricao, valor: r.valor, categoria_id: r.categoria_id, data, conta_id: r.conta_id, pago: Boolean(r.cartao_id), fatura_id: faturaDoDia(b, r.cartao_id, data) }]
    })
    if (todos) b.lancamentos = b.lancamentos.map((l) => (l.recorrencia_id === p_id ? { ...l, valor: r.valor } : l))
    if (cortado) r.gerado_ate = `${somarMeses(mesDe(cortado), -1)}-01`
  }
  gerar(b, p_ate)
  return responder(204)
}

/** Imita mudar_valor_recorrente. */
function mudarValor(b: Banco, { p_item, p_valor, p_onde }: { p_item: string; p_valor: number; p_onde: string }) {
  const item = b.lancamentos.find((l) => l.id === p_item)!
  const [id, dia] = [item.recorrencia_id, String(item.data)]
  b.lancamentos = b.lancamentos.map((l) => (l.recorrencia_id === id
    && (p_onde === 'todos' || (p_onde === 'frente' ? String(l.data) >= dia : String(l.data) <= dia)) ? { ...l, valor: p_valor } : l))
  if (p_onde !== 'tras') b.recorrencias = b.recorrencias.map((r) => (r.id === id ? { ...r, valor: p_valor } : r))
  return responder(204)
}

function apagarRecorrencia(b: Banco, { p_id, p_hoje }: { p_id: string; p_hoje: string }) {
  b.lancamentos = b.lancamentos.filter((l) => !aindaVence(l, p_id, p_hoje)).map((l) => (l.recorrencia_id === p_id ? { ...l, recorrencia_id: null } : l))
  b.recorrencias = b.recorrencias.filter((r) => r.id !== p_id)
  return responder(204)
}

const saldos = (b: Banco) => b.contas.map((c) => {
  const soma = (linhas: Linha[], campo: string, sinal: (l: Linha) => number) =>
    linhas.reduce((t, l) => (l[campo] === c.id ? t + sinal(l) * Math.round(Number(l.valor) * 100) : t), 0)
  const centavos = Math.round(Number(c.saldo_inicial) * 100)
    + soma(b.lancamentos, 'conta_id', (l) => (!l.pago ? 0 : l.tipo === 'receita' ? 1 : -1))
    + soma(b.transferencias, 'conta_destino_id', () => 1) + soma(b.transferencias, 'conta_origem_id', () => -1)
    + soma(b.pagamentos_fatura, 'conta_id', () => -1)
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
    const linhas = (tabela === 'saldos_contas' ? saldos(b) : tabela === 'totais_faturas' ? totais(b) : b[tabela]).filter(serve) as Record<string, unknown>[]
    const ordem = url.searchParams.get('order')?.split('.')[0]
    if (ordem) linhas.sort((x, y) => String(x[ordem]).localeCompare(String(y[ordem]), 'pt-BR', { numeric: true }))
    return responder(200, linhas)
  }

  if (opcoes.method === 'DELETE') {
    b[tabela] = b[tabela].filter((l) => !serve(l))
    if (tabela === 'emprestimos') b.parcelas_emprestimo = b.parcelas_emprestimo.filter((p) => b.emprestimos.some((e) => e.id === p.emprestimo_id))
    if (tabela === 'compras_parceladas') b.lancamentos = b.lancamentos.filter((l) => !l.compra_parcelada_id || b.compras_parceladas.some((c) => c.id === l.compra_parcelada_id))
    return responder(204)
  }
  const corpo = JSON.parse(String(opcoes.body))
  if (tabela === 'salvar_emprestimo') return salvarEmprestimo(b, corpo)
  if (tabela === 'salvar_compra') return salvarCompra(b, corpo)
  if (tabela === 'gerar_recorrencias') return responder(200, gerar(b, corpo.p_ate))
  if (tabela === 'salvar_recorrencia') return salvarRecorrencia(b, corpo)
  if (tabela === 'apagar_recorrencia') return apagarRecorrencia(b, corpo)
  if (tabela === 'mudar_valor_recorrente') return mudarValor(b, corpo)
  const dados = corpo as Linha | Linha[]
  const repetido = (nova: Record<string, unknown>, id?: string) => 'nome' in nova
    && b[tabela].some((l) => l.id !== id && l.nome === nova.nome && (tabela !== 'categorias' || l.tipo === nova.tipo))
  if (opcoes.method === 'PATCH') {
    const alvo = b[tabela].filter(serve)
    if (alvo.some((l) => repetido({ ...l, ...dados }, l.id))) return responder(409, { code: '23505' })
    b[tabela] = b[tabela].map((l) => (alvo.includes(l) ? { ...l, ...dados } : l))
    if (tabela === 'cartoes') b.faturas = b.faturas.map((f) => (alvo.some((c) => c.id === f.cartao_id) && String(f.fecha_em) >= hoje() ? { ...f, ...datasDaFatura(mesDe(String(f.mes)), cartaoDe(b, f.cartao_id)) } : f))
    return responder(204)
  }
  const novas = [dados].flat()
  if (novas.some((l) => repetido(l))) return responder(409, { code: '23505' })
  b[tabela] = [...b[tabela], ...novas.map((l) => ({ ...(tabela === 'cartoes' ? { arquivado: false } : { arquivada: false }), ...(tabela === 'lancamentos' && { fatura_id: null, compra_parcelada_id: null, parcela: null, recorrencia_id: null, forma: null }), ...l, id: l.id ?? crypto.randomUUID(), criado_em: new Date().toISOString() }))]
  return responder(201)
}
