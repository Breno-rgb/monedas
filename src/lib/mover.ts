import type { Carteira } from './tipos'
import { mesDe } from './datas'

// "Lançamos tudo no mês errado!": quais lançamentos pertencem a um mês, pra mover juntos.
//  - gasto comum e entrada comum: os que estão NESTE mês
//  - parcelado: a compra INTEIRA, se a 1ª parcela está neste mês (as outras vão junto)
//  - fixo (aluguel, salário): os que COMEÇARAM neste mês
// Parcelamentos e fixos que começaram antes não mexem: são de outro mês.
export function lancamentosDoMes(carteira: Carteira, mes: string) {
  const gruposDoMes = new Set(carteira.gastos.filter(g => g.grupo && g.parcela === 1 && mesDe(g.data) === mes).map(g => g.grupo))
  const gastoIds = carteira.gastos
    .filter(g => (g.grupo ? gruposDoMes.has(g.grupo) : mesDe(g.data) === mes))
    .map(g => g.id)
  const entradaIds = carteira.entradas.filter(e => mesDe(e.data) === mes).map(e => e.id)
  return { gastoIds, entradaIds, compras: gastoIds.length - countParcelasExtras(carteira, gruposDoMes) }

  // Pra mostrar "5 gastos" em vez de "16" quando tem parcelado: conta a compra parcelada uma vez só
  function countParcelasExtras(c: Carteira, grupos: Set<string | null>) {
    return c.gastos.filter(g => g.grupo && grupos.has(g.grupo) && g.parcela !== 1).length
  }
}
