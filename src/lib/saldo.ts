import type { Categoria, Entrada, Fechamento, Gasto } from './tipos'
import { mesDe, mesesEntre, mudarMes, somarMeses } from './datas'

// AS CONTAS DO DINHEIRO. Só funções "puras": recebem listas, devolvem números.
//
// A regra:  quanto tenho = o que sobrou do mês passado + o que entrou − o que saiu
// No fim de cada mês, o que a pessoa disse que GUARDOU (pop-up de fechamento) não passa adiante.
// A conta começa no mês da PRIMEIRA entrada (gastos de antes disso não contam,
// senão quem só anotava gastos começaria no negativo).

// Entradas e gastos podem "repetir todo mês" (salário, aluguel). Aqui a gente descobre
// o que cai num mês e em que dia (o fixo ganha a mesma data, só que "desse" mês).
export type EntradaNoMes = Entrada & { dataNoMes: string }
export type GastoNoMes = Gasto & { dataNoMes: string }

export const entradasDoMes = (entradas: Entrada[], mes: string): EntradaNoMes[] => doMes(entradas, e => e.fixa, mes)
export const gastosDoMes = (gastos: Gasto[], mes: string): GastoNoMes[] => doMes(gastos, g => g.fixo, mes)

// Serve pros dois: o que é fixo vale do mês dele em diante, até "paraEm"; o resto só no próprio mês
function doMes<T extends { data: string; paraEm: string | null }>(lista: T[], repete: (x: T) => boolean, mes: string) {
  const doMes: (T & { dataNoMes: string })[] = []
  for (const item of lista) {
    const inicio = mesDe(item.data)
    if (!repete(item)) {
      if (inicio === mes) doMes.push({ ...item, dataNoMes: item.data })
    } else if (inicio <= mes && (!item.paraEm || mes < item.paraEm)) {
      doMes.push({ ...item, dataNoMes: somarMeses(item.data, mesesEntre(inicio, mes)) })
    }
  }
  return doMes
}

const somar = (lista: { valor: number }[]) => lista.reduce((soma, x) => soma + x.valor, 0)

export type Resumo = {
  comecou: boolean // já tem alguma entrada até este mês?
  sobraAnterior: number // o que veio do mês passado (pode ser negativo)
  entrou: number
  gastou: number
  saldo: number // quanto tenho no fim deste mês
}

export function resumoDoMes(entradas: Entrada[], gastos: Gasto[], fechamentos: Fechamento[], mes: string): Resumo {
  const gastou = somar(gastosDoMes(gastos, mes))
  const primeiro = entradas.length ? entradas.map(e => mesDe(e.data)).sort()[0] : null
  if (!primeiro || mes < primeiro) return { comecou: false, sobraAnterior: 0, entrou: 0, gastou, saldo: -gastou }

  // Anda mês a mês, da primeira entrada até o mês passado, acumulando a sobra
  let sobra = 0
  for (let m = primeiro; m < mes; m = mudarMes(m, 1)) {
    sobra += somar(entradasDoMes(entradas, m)) - somar(gastosDoMes(gastos, m))
    sobra -= fechamentos.find(f => f.mes === m)?.guardado ?? 0 // o que foi guardado sai da conta
  }
  const entrou = somar(entradasDoMes(entradas, mes))
  return { comecou: true, sobraAnterior: arredondar(sobra), entrou, gastou, saldo: arredondar(sobra + entrou - gastou) }
}

// Evita 0,30000000000000004 (conta com vírgula do computador)
const arredondar = (n: number) => Math.round(n * 100) / 100

// Quanto já foi guardado no total (só as vezes que sobrou e guardou)
export const totalGuardado = (fechamentos: Fechamento[]) =>
  arredondar(fechamentos.reduce((soma, f) => soma + Math.max(f.guardado, 0), 0))

// ---------- contas a pagar ----------
// Um gasto vira CONTA quando tem vencimento: o dele (1 a 31) ou o da categoria (se o dele estiver vazio).
// Gasto com vencimento 0, ou sem nada, é gasto comum: já conta como pago.
//
// Categoria com vencimento junta seus gastos numa conta só ("Cartão de crédito: 5 compras, dia 10").
// Se a categoria é "mês seguinte" (cartão), as compras de dezembro aparecem na fatura de JANEIRO.

export type Conta = {
  chave: string
  nome: string
  valor: number
  venceDia: number
  mesPagamento: string // mês em que vence (e em que ganha o ✓)
  gastos: Gasto[] // o que tem dentro (1 gasto, ou as compras da fatura)
  pago: boolean
  fatura: boolean // true = junta os gastos de uma categoria
}

export const vencimentoProprio = (g: Gasto) => (g.venceDia ?? 0) > 0

export function contasDoMes(gastos: Gasto[], categorias: Categoria[], mes: string): Conta[] {
  const contas: Conta[] = []
  // 1. Gastos com vencimento só deles: uma conta cada
  for (const g of gastosDoMes(gastos, mes).filter(vencimentoProprio)) {
    contas.push({ chave: g.id, nome: g.descricao, valor: g.valor, venceDia: g.venceDia!, mesPagamento: mes, gastos: [g], pago: g.pagoEm.includes(mes), fatura: false })
  }
  // 2. Categorias com vencimento: juntam os gastos delas (cartão: os do mês anterior)
  for (const c of categorias.filter(k => k.venceDia)) {
    const mesDasCompras = c.mesSeguinte ? mudarMes(mes, -1) : mes
    const itens = gastosDoMes(gastos, mesDasCompras).filter(g => g.categoriaId === c.id && g.venceDia === null)
    if (itens.length === 0) continue
    contas.push({
      chave: `${c.id}-${mes}`,
      nome: c.mesSeguinte ? `Fatura ${c.nome}` : c.nome,
      valor: Math.round(somar(itens) * 100) / 100,
      venceDia: c.venceDia!,
      mesPagamento: mes,
      gastos: itens,
      pago: itens.every(g => g.pagoEm.includes(mes)),
      fatura: true,
    })
  }
  // Em aberto primeiro (pelo dia), depois as pagas
  return contas.sort((a, b) => Number(a.pago) - Number(b.pago) || a.venceDia - b.venceDia)
}

export const contasEmAberto = (gastos: Gasto[], categorias: Categoria[], mes: string) =>
  contasDoMes(gastos, categorias, mes).filter(c => !c.pago)

// Situação de UM gasto na lista de gastos do mês
export type Situacao =
  | { tipo: 'comum' } // sem vencimento
  | { tipo: 'conta'; pago: boolean; venceDia: number } // vencimento próprio: tem ✓ ali mesmo
  | { tipo: 'categoria'; pago: boolean; venceDia: number; mesPagamento: string } // vai na conta/fatura da categoria

export function situacao(g: Gasto, categorias: Categoria[], mes: string): Situacao {
  if (vencimentoProprio(g)) return { tipo: 'conta', pago: g.pagoEm.includes(mes), venceDia: g.venceDia! }
  const c = categorias.find(k => k.id === g.categoriaId)
  if (g.venceDia === null && c?.venceDia) {
    const mesPagamento = c.mesSeguinte ? mudarMes(mes, 1) : mes
    return { tipo: 'categoria', pago: g.pagoEm.includes(mesPagamento), venceDia: c.venceDia, mesPagamento }
  }
  return { tipo: 'comum' }
}
