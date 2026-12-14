import type { Entrada, Fechamento, Gasto } from './tipos'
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

// ---------- contas a pagar (gastos com vencimento) ----------
// Gasto SEM vencimento (mercado, lanche) já conta como pago.
// Gasto COM vencimento é uma "conta": fica em aberto até ganhar o ✓ daquele mês.
export const ehConta = (g: Gasto) => g.venceDia !== null
export const contaPaga = (g: Gasto, mes: string) => !ehConta(g) || g.pagoEm.includes(mes)
export const contasEmAberto = (gastos: Gasto[], mes: string) => gastosDoMes(gastos, mes).filter(g => !contaPaga(g, mes))
