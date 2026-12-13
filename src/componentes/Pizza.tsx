import { reais } from '../lib/dinheiro'

// Gráfico de pizza (rosquinha) feito à mão com SVG, sem biblioteca.
// Cada fatia é um círculo com a borda "pintada" só num pedaço (stroke-dasharray).

type Fatia = { nome: string; valor: number; cor: string }

type Props = { fatias: Fatia[] }

export default function Pizza({ fatias }: Props) {
  const total = fatias.reduce((soma, f) => soma + f.valor, 0)
  const raio = 70
  const volta = 2 * Math.PI * raio // o tamanho da borda do círculo inteiro
  let jaDesenhado = 0 // quanto da volta as fatias anteriores já ocuparam

  return (
    <div className="relative w-56 h-56 mx-auto">
      <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
        {/* Fundo: o círculo vazio */}
        <circle cx="90" cy="90" r={raio} fill="none" stroke="#2B1A12" strokeWidth="26" />
        {total > 0 &&
          fatias.map(fatia => {
            const tamanho = (fatia.valor / total) * volta
            const circulo = (
              <circle
                key={fatia.nome}
                cx="90"
                cy="90"
                r={raio}
                fill="none"
                stroke={fatia.cor}
                strokeWidth="26"
                strokeDasharray={`${tamanho} ${volta - tamanho}`}
                strokeDashoffset={-jaDesenhado}
              />
            )
            jaDesenhado += tamanho
            return circulo
          })}
      </svg>
      {/* O texto no meio da rosquinha */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs text-creme/60">Gasto no mês</span>
        <span className="text-xl font-extrabold text-dourado-claro">R$ {reais(total)}</span>
      </div>
    </div>
  )
}
