import { useState } from 'react'
import type { Categoria, Gasto } from '../lib/tipos'
import { reais } from '../lib/dinheiro'
import { DIAS } from '../lib/datas'
import Pizza from '../componentes/Pizza'

// Tela de categorias: "pra onde foi o dinheiro" no mês (pizza + lista).
// Categoria nova nasce na hora de anotar o gasto (tela Gastos). Aqui dá pra renomear
// (toque no nome) e apagar escolhendo pra qual categoria vão os gastos dela.

type Props = {
  gastosDoMes: Gasto[]
  categorias: Categoria[]
  onApagar: (id: string, moverPara: string) => void
  onRenomear: (id: string, nome: string) => void
  onVencimento: (id: string, venceDia: number | null, mesSeguinte: boolean) => void
}

export default function Categorias({ gastosDoMes, categorias, onApagar, onRenomear, onVencimento }: Props) {
  const [editandoId, setEditandoId] = useState<string | null>(null) // categoria com o nome em edição
  const [apagandoId, setApagandoId] = useState<string | null>(null) // categoria perguntando "pra onde vão os gastos?"
  const [vencimentoId, setVencimentoId] = useState<string | null>(null) // categoria com o vencimento aberto

  // CONTAS: quanto foi gasto em cada categoria (as fatias da pizza), do maior pro menor
  const total = gastosDoMes.reduce((soma, g) => soma + g.valor, 0)
  const linhas = categorias
    .map(c => ({ ...c, valor: gastosDoMes.filter(g => g.categoriaId === c.id).reduce((soma, g) => soma + g.valor, 0) }))
    .sort((a, b) => b.valor - a.valor)
  const fatias = linhas.filter(l => l.valor > 0)

  return (
    <div className="flex flex-col gap-5">
      <section className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5">
        <h2 className="font-bold text-lg mb-4">Pra onde foi o dinheiro</h2>
        <Pizza fatias={fatias} />
        {fatias.length === 0 && <p className="text-sm text-creme/50 text-center mt-3">Anote um gasto pra ver o gráfico.</p>}
      </section>

      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-1">Categorias</h3>
        <p className="text-xs text-creme/50 mb-4">
          Toque no nome pra renomear. Pra criar uma nova, escolha "+ Nova categoria" ao anotar um gasto. Com vencimento, os gastos da
          categoria viram uma conta só (tipo a fatura do cartão).
        </p>
        <ul className="flex flex-col gap-3">
          {linhas.map(c => (
            <li key={c.id}>
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.cor }} />
                {editandoId === c.id ? (
                  <NomeEditavel
                    nome={c.nome}
                    onSalvar={nome => {
                      if (nome && nome !== c.nome) onRenomear(c.id, nome)
                      setEditandoId(null)
                    }}
                  />
                ) : (
                  <button onClick={() => setEditandoId(c.id)} className="flex-1 truncate text-left" aria-label={`Renomear ${c.nome}`}>
                    {c.nome} <span className="text-creme/40 text-sm">✎</span>
                  </button>
                )}
                <span className="text-creme/50 text-sm">{total > 0 && c.valor > 0 ? `${Math.round((c.valor / total) * 100)}%` : ''}</span>
                <span className="w-24 text-right">R$ {reais(c.valor)}</span>
                {!c.fixa ? (
                  <button onClick={() => setApagandoId(c.id)} className="text-creme/40 px-1" aria-label={`Apagar ${c.nome}`}>
                    ✕
                  </button>
                ) : (
                  <span className="w-5" />
                )}
              </div>
              {/* Vencimento da categoria (opcional): ex. Cartão de crédito vence dia 10 */}
              {vencimentoId === c.id ? (
                <EditarVencimento
                  categoria={c}
                  onSalvar={(dia, mesSeguinte) => {
                    onVencimento(c.id, dia, mesSeguinte)
                    setVencimentoId(null)
                  }}
                  onCancelar={() => setVencimentoId(null)}
                />
              ) : (
                <button onClick={() => setVencimentoId(c.id)} className="ml-6 mt-1 text-xs text-creme/50 underline underline-offset-4">
                  {c.venceDia ? `📅 Vence dia ${c.venceDia}${c.mesSeguinte ? ' · fatura do mês seguinte' : ''}` : '+ vencimento (opcional)'}
                </button>
              )}
              {apagandoId === c.id && (
                <MoverEApagar
                  categoria={c}
                  outras={categorias.filter(o => o.id !== c.id)}
                  onConfirmar={para => {
                    onApagar(c.id, para)
                    setApagandoId(null)
                  }}
                  onCancelar={() => setApagandoId(null)}
                />
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

// Campo de nome: salva quando aperta Enter ou sai do campo
function NomeEditavel({ nome, onSalvar }: { nome: string; onSalvar: (nome: string) => void }) {
  const [texto, setTexto] = useState(nome)
  return (
    <input
      value={texto}
      autoFocus
      maxLength={40}
      onChange={e => setTexto(e.target.value)}
      onBlur={() => onSalvar(texto.trim())}
      onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
      aria-label="Nome da categoria"
      className="flex-1 min-w-0 bg-couro-claro rounded-lg px-2 py-1"
    />
  )
}

// "Apagar Lazer: os gastos dela vão para [Outros ▾]"
function MoverEApagar(props: { categoria: Categoria; outras: Categoria[]; onConfirmar: (para: string) => void; onCancelar: () => void }) {
  const { categoria, outras, onConfirmar, onCancelar } = props
  const [para, setPara] = useState(outras.find(o => o.fixa)?.id ?? outras[0]?.id ?? '')
  return (
    <div className="flex flex-wrap items-center gap-2 mt-2 text-sm bg-couro-escuro/60 rounded-xl p-3">
      <span className="w-full text-creme/80">Apagar {categoria.nome}. Os gastos dela vão para:</span>
      <select value={para} onChange={e => setPara(e.target.value)} className="bg-couro-claro rounded-lg px-2 py-2 flex-1">
        {outras.map(o => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
      <button onClick={() => onConfirmar(para)} className="bg-perigo/80 rounded-lg px-3 py-2 font-bold">Apagar</button>
      <button onClick={onCancelar} className="px-2 py-2 text-creme/60">Cancelar</button>
    </div>
  )
}

// "Cartão de crédito: vence dia [10] · [x] fatura do mês seguinte"
function EditarVencimento(props: { categoria: Categoria; onSalvar: (dia: number | null, mesSeguinte: boolean) => void; onCancelar: () => void }) {
  const { categoria, onSalvar, onCancelar } = props
  const [dia, setDia] = useState<number | null>(categoria.venceDia)
  const [mesSeguinte, setMesSeguinte] = useState(categoria.mesSeguinte)
  return (
    <div className="flex flex-col gap-2 mt-2 text-sm bg-couro-escuro/60 rounded-xl p-3">
      <span className="text-creme/80">Vencimento de {categoria.nome}</span>
      <select value={dia ?? ''} onChange={e => setDia(e.target.value ? Number(e.target.value) : null)} className="bg-couro-claro rounded-lg px-2 py-2">
        <option value="">Sem vencimento</option>
        {DIAS.map(d => (
          <option key={d} value={d}>
            Vence dia {d}
          </option>
        ))}
      </select>
      {dia && (
        <label className="flex items-start gap-2 cursor-pointer">
          <input type="checkbox" checked={mesSeguinte} onChange={e => setMesSeguinte(e.target.checked)} className="w-5 h-5 mt-0.5 accent-dourado" />
          <span>
            É cartão de crédito <span className="text-creme/60">(o que comprar em um mês vence na fatura do mês seguinte)</span>
          </span>
        </label>
      )}
      <div className="flex gap-2">
        <button onClick={() => onSalvar(dia, mesSeguinte)} className="bg-dourado text-couro-escuro rounded-lg px-3 py-2 font-bold">Salvar</button>
        <button onClick={onCancelar} className="px-2 py-2 text-creme/60">Cancelar</button>
      </div>
    </div>
  )
}
