import type { Role } from './tipos'

// AS CONTAS DO ROLÊ. Tudo em CENTAVOS (número inteiro) pra não errar vírgula.
//
// Pra cada pessoa:
//   pagou = o que ela tirou do bolso (as compras que ela pagou)
//   parte = a parte dela nas compras em que ela participa (cada compra dividida entre os participantes)
//   saldo = pagou − parte   →  positivo: tem que RECEBER · negativo: tem que PAGAR
//
// Acerto: quem deve paga quem tem a receber, com o menor número de Pix possível
// (o que mais deve paga o que mais tem a receber, e assim por diante).

export type Conta = { pessoaId: string; nome: string; pagou: number; parte: number; saldo: number }
export type Pix = { de: string; para: string; valor: number } // nomes e valor em reais

export function contasDoRole(role: Role): Conta[] {
  const centavos = new Map(role.pessoas.map(p => [p.id, { pagou: 0, parte: 0 }]))
  for (const g of role.gastos) {
    const valor = Math.round(g.valor * 100)
    const quem = centavos.get(g.pagouId)
    if (quem) quem.pagou += valor
    // divide entre os participantes (ou todo mundo); os centavos que sobram vão pros primeiros
    const entre = g.participantes.length ? g.participantes.filter(id => centavos.has(id)) : role.pessoas.map(p => p.id)
    if (entre.length === 0) continue
    const cada = Math.floor(valor / entre.length)
    let sobra = valor - cada * entre.length
    for (const id of entre) {
      centavos.get(id)!.parte += cada + (sobra > 0 ? 1 : 0)
      sobra--
    }
  }
  return role.pessoas.map(p => {
    const c = centavos.get(p.id)!
    return { pessoaId: p.id, nome: p.nome, pagou: c.pagou / 100, parte: c.parte / 100, saldo: (c.pagou - c.parte) / 100 }
  })
}

export function acerto(contas: Conta[]): Pix[] {
  const devem = contas.filter(c => c.saldo < 0).map(c => ({ nome: c.nome, falta: Math.round(-c.saldo * 100) }))
  const recebem = contas.filter(c => c.saldo > 0).map(c => ({ nome: c.nome, falta: Math.round(c.saldo * 100) }))
  devem.sort((a, b) => b.falta - a.falta)
  recebem.sort((a, b) => b.falta - a.falta)
  const pix: Pix[] = []
  let i = 0
  let j = 0
  while (i < devem.length && j < recebem.length) {
    const valor = Math.min(devem[i].falta, recebem[j].falta)
    if (valor > 0) pix.push({ de: devem[i].nome, para: recebem[j].nome, valor: valor / 100 })
    devem[i].falta -= valor
    recebem[j].falta -= valor
    if (devem[i].falta === 0) i++
    if (recebem[j].falta === 0) j++
  }
  return pix
}

export const totalDoRole = (role: Role) => Math.round(role.gastos.reduce((soma, g) => soma + g.valor * 100, 0)) / 100
