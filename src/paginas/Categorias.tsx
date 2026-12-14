import type { Categoria, Gasto } from '../lib/tipos'
import { reais } from '../lib/dinheiro'
import Pizza from '../componentes/Pizza'

// Tela de categorias: "pra onde foi o dinheiro" no mês (pizza + lista).
// Categoria nova agora nasce na hora de anotar o gasto (tela Gastos). Aqui dá pra apagar.

type Props = {
  gastosDoMes: Gasto[]
  categorias: Categoria[]
  onApagar: (id: string) => void
}

export default function Categorias({ gastosDoMes, categorias, onApagar }: Props) {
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
        <p className="text-xs text-creme/50 mb-4">Pra criar uma nova, escolha "+ Nova categoria" na hora de anotar um gasto.</p>
        <ul className="flex flex-col gap-3">
          {linhas.map(c => (
            <li key={c.id} className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.cor }} />
              <span className="flex-1 truncate">{c.nome}</span>
              <span className="text-creme/50 text-sm">{total > 0 && c.valor > 0 ? `${Math.round((c.valor / total) * 100)}%` : ''}</span>
              <span className="w-24 text-right">R$ {reais(c.valor)}</span>
              {!c.fixa ? (
                <button onClick={() => onApagar(c.id)} className="text-creme/40 px-1" aria-label={`Apagar ${c.nome}`}>
                  ✕
                </button>
              ) : (
                <span className="w-5" />
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
