import { useState } from 'react'
import type { Categoria, Gasto } from '../lib/tipos'
import { paraNumero, reais } from '../lib/dinheiro'
import { dataCurta, hoje } from '../lib/datas'

// Tela de gastos: formulário pra anotar e lista do mês com botão de apagar.

type Props = {
  gastosDoMes: Gasto[]
  categorias: Categoria[]
  onAdicionar: (gasto: Gasto) => void
  onApagar: (id: number) => void
}

export default function Gastos({ gastosDoMes, categorias, onAdicionar, onApagar }: Props) {
  // MEMÓRIA desta tela: só o que está sendo digitado no formulário
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [categoriaId, setCategoriaId] = useState(categorias[0]?.id ?? 'outros')
  const [data, setData] = useState(hoje())

  // AÇÃO: confere o formulário e entrega o gasto novo pro App guardar
  function adicionar() {
    const numero = paraNumero(valor)
    if (descricao.trim() === '' || isNaN(numero) || numero <= 0) return
    onAdicionar({ id: Date.now(), descricao: descricao.trim(), valor: numero, categoriaId, data })
    setDescricao('')
    setValor('')
  }

  // CONTAS: lista do mais recente pro mais antigo, e um "mapa" de id → categoria
  const ordenados = [...gastosDoMes].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id)
  const porId = new Map(categorias.map(c => [c.id, c]))

  const campo = 'bg-couro-claro rounded-xl px-4 py-3 placeholder:text-creme/50 w-full'

  return (
    <div className="flex flex-col gap-5">
      <form
        onSubmit={e => {
          e.preventDefault()
          adicionar()
        }}
        className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5 flex flex-col gap-3"
      >
        <h2 className="font-bold text-lg">Anotar gasto</h2>
        <input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Com o quê? (ex: Mercado)" className={campo} />
        <div className="grid grid-cols-2 gap-3">
          <input value={valor} onChange={e => setValor(e.target.value)} placeholder="R$ 0,00" inputMode="decimal" className={campo} />
          <input type="date" value={data} onChange={e => setData(e.target.value)} className={campo} />
        </div>
        <select value={categoriaId} onChange={e => setCategoriaId(e.target.value)} className={campo}>
          {categorias.map(c => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <button className="bg-roxo rounded-xl py-3 font-bold">Adicionar gasto</button>
      </form>

      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-3">Gastos do mês</h3>
        {ordenados.length === 0 && <p className="text-sm text-creme/50 text-center py-4">Nenhum gasto neste mês 👛</p>}
        <ul className="flex flex-col gap-2">
          {ordenados.map(gasto => {
            const categoria = porId.get(gasto.categoriaId)
            return (
              <li key={gasto.id} className="flex items-center gap-3 bg-couro-escuro/60 rounded-xl px-4 py-3">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: categoria?.cor ?? '#9C8A7A' }} />
                <div className="flex-1 min-w-0">
                  <p className="truncate">{gasto.descricao}</p>
                  <p className="text-xs text-creme/50">
                    {dataCurta(gasto.data)} · {categoria?.nome ?? 'Outros'}
                  </p>
                </div>
                <span className="font-bold whitespace-nowrap">R$ {reais(gasto.valor)}</span>
                <button onClick={() => onApagar(gasto.id)} className="text-creme/40 px-1" aria-label="Apagar gasto">
                  ✕
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
