// Barrinha que enche conforme o gasto chega perto do limite.
// Dourada até 80%, laranja de 80% a 100%, vermelha quando estoura.

type Props = {
  gasto: number
  limite: number
  cor?: string // cor normal da barra (se não vier, usa o dourado)
  grossa?: boolean
}

export default function BarraLimite({ gasto, limite, cor = '#D4A64A', grossa = false }: Props) {
  const porcento = limite > 0 ? (gasto / limite) * 100 : gasto > 0 ? 100 : 0
  const corFinal = porcento > 100 ? '#E5674F' : porcento >= 80 ? '#F09A3E' : cor

  return (
    <div className={`w-full rounded-full bg-couro-escuro/70 overflow-hidden ${grossa ? 'h-4' : 'h-2'}`}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(porcento, 100)}%`, backgroundColor: corFinal }}
      />
    </div>
  )
}
