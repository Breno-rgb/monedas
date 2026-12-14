// Janela de EDITAR um gasto ou uma entrada (nome, valor, data, categoria, vencimento).
// Serve pros dois: os campos de categoria e vencimento só aparecem se a tela mandar.
// Pra parcelado e fixo, pergunta até onde a mudança vale ("alcance").
import { useState } from 'react'
import type { Categoria } from '../lib/tipos'
import { paraNumero, reais } from '../lib/dinheiro'
import { DIAS } from '../lib/datas'

export type Campos = { descricao: string; valor: number; data: string; categoriaId?: string; venceDia?: number | null }
export type Alcance = 'este' | 'todos'

type Props = {
  titulo: string
  inicial: Campos
  categorias?: Categoria[] // veio = mostra o campo de categoria (só gasto)
  comVencimento?: boolean // mostra o campo "vence dia" (só gasto)
  mostrarData: boolean // fixo e "todas as parcelas" não mudam a data
  alcance?: { pergunta: string; este: string; todos: string } // parcelado/fixo
  onSalvar: (campos: Campos, alcance: Alcance) => Promise<void>
  onFechar: () => void
}


export default function Editar({ titulo, inicial, categorias, comVencimento, mostrarData, alcance, onSalvar, onFechar }: Props) {
  const [descricao, setDescricao] = useState(inicial.descricao)
  const [valor, setValor] = useState(reais(inicial.valor))
  const [data, setData] = useState(inicial.data)
  const [categoriaId, setCategoriaId] = useState(inicial.categoriaId ?? '')
  const [venceDia, setVenceDia] = useState(inicial.venceDia ?? null)
  const [qual, setQual] = useState<Alcance>('este')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    const numero = paraNumero(valor)
    if (descricao.trim() === '') return setErro('O nome não pode ficar vazio.')
    if (isNaN(numero) || numero <= 0) return setErro('Coloque um valor maior que zero.')
    setSalvando(true)
    try {
      await onSalvar({ descricao: descricao.trim(), valor: numero, data, categoriaId: categorias ? categoriaId : undefined, venceDia: comVencimento ? venceDia : undefined }, qual)
      onFechar()
    } catch (falha) {
      setErro((falha as Error).message)
      setSalvando(false)
    }
  }

  const campo = 'bg-couro-claro rounded-xl px-4 py-3 placeholder:text-creme/50 w-full'
  const rotulo = 'text-xs text-creme/60 -mb-2'

  return (
    <div className="fixed inset-0 z-40 bg-black/55 flex items-end justify-center p-4 pb-28" onClick={onFechar}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={e => e.stopPropagation()}
        onSubmit={e => {
          e.preventDefault()
          salvar()
        }}
        className="entra-de-baixo w-full max-w-md bg-couro border-2 border-dourado rounded-3xl p-5 flex flex-col gap-3 max-h-[80vh] overflow-y-auto"
      >
        <h2 className="text-xl font-extrabold">{titulo}</h2>

        <p className={rotulo}>Nome</p>
        <input value={descricao} onChange={e => setDescricao(e.target.value)} maxLength={80} className={campo} />
        <div className={`grid gap-3 ${mostrarData ? 'grid-cols-2' : ''}`}>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-creme/60">Valor</span>
            <input value={valor} onChange={e => setValor(e.target.value)} inputMode="decimal" className={campo} />
          </div>
          {mostrarData && (
            <div className="flex flex-col gap-1">
              <span className="text-xs text-creme/60">Data</span>
              <input type="date" value={data} onChange={e => setData(e.target.value)} className={campo} />
            </div>
          )}
        </div>
        {categorias && (
          <>
            <p className={rotulo}>Categoria</p>
            <select value={categoriaId} onChange={e => setCategoriaId(e.target.value)} className={campo}>
              {categorias.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </>
        )}
        {comVencimento && (
          <>
            <p className={rotulo}>Vencimento</p>
            <select value={venceDia ?? ''} onChange={e => setVenceDia(e.target.value ? Number(e.target.value) : null)} className={campo}>
              <option value="">Sem vencimento (já pago)</option>
              {DIAS.map(d => (
                <option key={d} value={d}>
                  Vence dia {d}
                </option>
              ))}
            </select>
          </>
        )}

        {alcance && (
          <div className="flex flex-col gap-2 mt-1">
            <p className="text-sm text-creme/80">{alcance.pergunta}</p>
            {(['este', 'todos'] as const).map(op => (
              <label key={op} className={`rounded-xl px-4 py-2.5 cursor-pointer ${qual === op ? 'bg-dourado text-couro-escuro font-bold' : 'bg-couro-claro'}`}>
                <input type="radio" name="alcance" checked={qual === op} onChange={() => setQual(op)} className="sr-only" />
                {alcance[op]}
              </label>
            ))}
          </div>
        )}

        {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
        <button disabled={salvando} className="bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
        <button type="button" onClick={onFechar} className="text-creme/60 underline underline-offset-4">
          Cancelar
        </button>
      </form>
    </div>
  )
}
