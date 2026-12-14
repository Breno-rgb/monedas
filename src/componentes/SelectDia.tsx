// Campo "vence dia" de uma CATEGORIA (o vencimento só existe na categoria, não em cada gasto).
// Sem opção vazia de "sem vencimento": a pessoa tem que escolher um dia.
import { DIAS } from '../lib/datas'

type Props = { valor: number | null; onMudar: (dia: number) => void; className: string; rotulo?: string }

export default function SelectDia({ valor, onMudar, className, rotulo = 'Dia do vencimento' }: Props) {
  return (
    <select value={valor ?? ''} onChange={e => onMudar(Number(e.target.value))} className={className} aria-label={rotulo}>
      {!valor && (
        <option value="" disabled>
          Escolha o dia que vence…
        </option>
      )}
      {DIAS.map(d => (
        <option key={d} value={d}>
          Vence dia {d}
        </option>
      ))}
    </select>
  )
}
