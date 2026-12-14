import type { Carteira } from './tipos'
import { mesDe } from './datas'

// "Lançamos no mês errado!": o que pode ser movido de um mês, cada coisa como um item da lista.
//  - gasto comum e entrada comum: os que estão NESTE mês
//  - parcelado: a compra INTEIRA (todas as parcelas), se a 1ª parcela está neste mês
//  - fixo (aluguel, salário): os que COMEÇARAM neste mês
// Parcelamentos e fixos que começaram antes não aparecem: são de outro mês.

export type ItemMover = {
  chave: string
  nome: string
  detalhe: string // "12x", "todo mês", "entrada"...
  valor: number
  gastoIds: string[]
  entradaIds: string[]
}

export function lancamentosDoMes(carteira: Carteira, mes: string): ItemMover[] {
  const itens: ItemMover[] = []
  const grupos = new Map<string, typeof carteira.gastos>()
  for (const g of carteira.gastos) {
    if (g.grupo) grupos.set(g.grupo, [...(grupos.get(g.grupo) ?? []), g])
    else if (mesDe(g.data) === mes)
      itens.push({ chave: g.id, nome: g.descricao, detalhe: g.fixo ? 'todo mês' : '', valor: g.valor, gastoIds: [g.id], entradaIds: [] })
  }
  for (const [grupo, parcelas] of grupos) {
    const primeira = parcelas.find(p => p.parcela === 1)
    if (!primeira || mesDe(primeira.data) !== mes) continue
    const total = parcelas.reduce((soma, p) => soma + p.valor, 0)
    itens.push({ chave: grupo, nome: primeira.descricao, detalhe: `${primeira.parcelas}x`, valor: Math.round(total * 100) / 100, gastoIds: parcelas.map(p => p.id), entradaIds: [] })
  }
  for (const e of carteira.entradas.filter(x => mesDe(x.data) === mes)) {
    itens.push({ chave: e.id, nome: e.descricao, detalhe: e.fixa ? 'entrada · todo mês' : 'entrada', valor: e.valor, gastoIds: [], entradaIds: [e.id] })
  }
  return itens
}
