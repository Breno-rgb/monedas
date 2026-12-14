// É época de Natal? De 1º de dezembro a 6 de janeiro (Dia de Reis).
// Fora disso, a neve, a touca e as luzinhas somem sozinhas.
export function ehNatal(data = new Date()) {
  const mes = data.getMonth() // 0 = janeiro, 11 = dezembro
  return mes === 11 || (mes === 0 && data.getDate() <= 6)
}

