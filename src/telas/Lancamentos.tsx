import { useState } from 'react'
import { avisar, dadosMudaram } from '../avisos'
import { hoje, mesDe } from '../datas'
import { formatarReais } from '../dinheiro'
import { Icone } from '../Icone'
import { agruparPorDia, buscarMes, buscarOpcoes, filtrar, marcarPago, SEM_CATEGORIA, type Filtro, type Item } from '../lancamentos'
import { explicarErro } from '../supabase'
import { useCarregar } from '../useCarregar'
import { FormularioLancamento } from './FormularioLancamento'
import { Card, focarTitulo, Folha, Mes, Topo } from './partes'

const semFiltro: Filtro = { busca: '', tipo: '', conta: '', categoria: '' }
const mostrar = [['', 'Tudo'], ['receita', 'Entradas'], ['despesa', 'Saídas']] as const

export function Lancamentos({ mes, aoMudarMes, aoCriar }: { mes: string; aoMudarMes: (mes: string) => void; aoCriar: () => void }) {
  const opcoes = useCarregar(buscarOpcoes, 'opcoes')
  const { dados: itens, erro: erroDaLista, recarregar } = useCarregar(() => buscarMes(mes), mes)
  const [filtro, setFiltro] = useState(semFiltro)
  const [editando, setEditando] = useState<Item | null>(null)
  const [erroAoPagar, setErroAoPagar] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const erro = opcoes.erro || erroDaLista
  const filtrando = Object.values(filtro).some(Boolean)

  async function pagar(item: Item) {
    if (item.especie !== 'lancamento') return
    focarTitulo()
    setOcupado(true)
    try {
      await marcarPago(item.id)
      setErroAoPagar('')
      recarregar()
      avisar({
        texto: `${item.descricao}: ${item.tipo === 'receita' ? 'recebido' : 'pago'}, ${formatarReais(item.valor)}`,
        desfazer: async () => { await marcarPago(item.id, false); dadosMudaram() },
      })
    } catch (falha) { setErroAoPagar(explicarErro(falha as Error)) }
    setOcupado(false)
  }

  const visiveis = itens && opcoes.dados ? filtrar(itens, filtro, opcoes.dados) : undefined
  return (
    <>
      <Topo titulo="Lançamentos" />
      <div className="controles">
        <Mes mes={mes} aoMudar={aoMudarMes}>
          <small>{visiveis ? `${visiveis.length} ${visiveis.length === 1 ? 'lançamento' : 'lançamentos'}` : 'Carregando…'}</small>
        </Mes>
        <div className="busca">
          <Icone nome="buscar" />
          <input type="search" aria-label="Buscar" placeholder="Buscar" value={filtro.busca} onChange={(e) => setFiltro({ ...filtro, busca: e.target.value })} />
        </div>
        <div className="escolha" role="radiogroup" aria-label="Mostrar">
          {mostrar.map(([valor, nome]) => (
            <label key={nome}><input type="radio" name="mostrar" checked={filtro.tipo === valor} onChange={() => setFiltro({ ...filtro, tipo: valor, categoria: '' })} />{nome}</label>
          ))}
        </div>
        {opcoes.dados && (
          <div className="dois">
            <select aria-label="Filtrar por conta" value={filtro.conta} onChange={(e) => setFiltro({ ...filtro, conta: e.target.value })}>
              <option value="">{opcoes.dados.cartoes.length ? 'Contas e cartões' : 'Contas'}</option>
              {opcoes.dados.contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              {opcoes.dados.cartoes.length > 0 && (
                <optgroup label="Cartões">{opcoes.dados.cartoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup>
              )}
            </select>
            <select aria-label="Filtrar por categoria" value={filtro.categoria} onChange={(e) => setFiltro({ ...filtro, categoria: e.target.value })}>
              <option value="">Categorias</option>
              {(['despesa', 'receita'] as const).filter((t) => !filtro.tipo || filtro.tipo === t).map((t) => (
                <optgroup key={t} label={t === 'despesa' ? 'Saídas' : 'Entradas'}>
                  {opcoes.dados!.categorias.filter((c) => c.tipo === t).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </optgroup>
              ))}
              <option value={SEM_CATEGORIA}>Sem categoria</option>
            </select>
          </div>
        )}
      </div>
      {erro && <p className="erro" role="alert">{erro} <button onClick={() => { opcoes.recarregar(); recarregar() }}>Tentar de novo</button></p>}
      {erroAoPagar && <p className="erro" role="alert">{erroAoPagar}</p>}
      {!visiveis && !erro && <p className="carregando">Carregando…</p>}
      {visiveis?.length === 0 && (
        <div className="vazio">
          <p>{filtrando ? 'Nada encontrado neste mês.' : 'Nenhum lançamento neste mês. Anote o que entrou e o que saiu para acompanhar o dinheiro.'}</p>
          {filtrando
            ? <button className="principal" onClick={() => setFiltro(semFiltro)}>Limpar filtros</button>
            : <button className="principal" onClick={aoCriar}>Novo lançamento</button>}
        </div>
      )}
      <div className="folhas rolo">
        {visiveis && agruparPorDia(visiveis).map(([dia, doDia]) => (
          <Folha key={dia} dia={dia} hoje={hoje()}>
            {doDia.map((i) => <Card key={i.id} item={i} opcoes={opcoes.dados!} hoje={hoje()} ocupado={ocupado} aoAbrir={setEditando} aoPagar={pagar} />)}
          </Folha>
        ))}
      </div>
      {editando && opcoes.dados && (
        <FormularioLancamento
          item={editando} opcoes={opcoes.dados} aoFechar={() => setEditando(null)}
          aoSalvar={(salvo) => { setEditando(null); if (salvo) aoMudarMes(mesDe(salvo.data)); opcoes.recarregar(); recarregar() }}
        />
      )}
    </>
  )
}
