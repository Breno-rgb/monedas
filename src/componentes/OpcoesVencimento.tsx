// As opções do campo "vencimento" de um gasto (usado no formulário e na edição).
// Valor vazio = segue a categoria · 0 = sem vencimento · 1 a 31 = vencimento só deste gasto
import type { Categoria } from '../lib/tipos'
import { DIAS } from '../lib/datas'

export default function OpcoesVencimento({ categoria }: { categoria?: Categoria }) {
  const daCategoria = categoria?.venceDia
  return (
    <>
      {daCategoria ? (
        <>
          <option value="">
            {categoria.mesSeguinte ? `Na fatura de ${categoria.nome} (dia ${daCategoria}, mês seguinte)` : `Vence com ${categoria.nome} (dia ${daCategoria})`}
          </option>
          <option value="0">Sem vencimento (já paguei)</option>
        </>
      ) : (
        <option value="">Sem vencimento (já paguei)</option>
      )}
      {DIAS.map(d => (
        <option key={d} value={d}>
          Conta a pagar: vence dia {d}
        </option>
      ))}
    </>
  )
}
