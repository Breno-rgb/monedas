import type { NovoGasto } from './tipos'
import { somarMeses } from './datas'

// Transforma UMA compra parcelada em VÁRIOS gastos, um em cada mês.
// Ex: R$ 100 em 12x a partir de 13/12 → 12 gastos, de dez/2026 a nov/2027.
//
// As contas são feitas em CENTAVOS (números inteiros), porque o computador erra
// conta com vírgula (0,1 + 0,2 dá 0,30000000000000004).
// 100,00 ÷ 12 = 8,33 e sobram 4 centavos → a 1ª parcela fica 8,37 e as outras 8,33,
// igual loja faz. Assim a soma das parcelas dá exatamente o total.

type Compra = { descricao: string; total: number; categoriaId: string; data: string; venceDia: number | null }

export function dividirEmParcelas(compra: Compra, vezes: number, grupo: string): NovoGasto[] {
  const centavos = Math.round(compra.total * 100)
  const parcela = Math.floor(centavos / vezes)
  const sobra = centavos - parcela * vezes

  return Array.from({ length: vezes }, (_, i) => ({
    descricao: compra.descricao,
    valor: (i === 0 ? parcela + sobra : parcela) / 100,
    categoriaId: compra.categoriaId,
    data: somarMeses(compra.data, i),
    grupo,
    parcela: i + 1,
    parcelas: vezes,
    fixo: false,
    venceDia: compra.venceDia,
  }))
}
