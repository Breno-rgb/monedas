// Tudo que é sobre datas. As datas ficam guardadas como texto "AAAA-MM-DD".

function doisDigitos(n: number) {
  return String(n).padStart(2, '0')
}

// A data de hoje no formato "2026-12-13"
export function hoje() {
  const d = new Date()
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`
}

// "2026-12-13" vira o mês "2026-12"
export function mesDe(data: string) {
  return data.slice(0, 7)
}

// "2026-12" vira "dezembro de 2026"
export function nomeDoMes(mes: string) {
  const [ano, m] = mes.split('-').map(Number)
  const texto = new Date(ano, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return texto.charAt(0).toUpperCase() + texto.slice(1) // primeira letra maiúscula
}

// Anda um mês pra frente (+1) ou pra trás (-1): "2026-12" + 1 = "2027-01"
export function mudarMes(mes: string, quanto: number) {
  const [ano, m] = mes.split('-').map(Number)
  const d = new Date(ano, m - 1 + quanto, 1)
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}`
}

// Quantos meses de um mês pro outro: "2026-12" → "2027-03" = 3
export function mesesEntre(de: string, ate: string) {
  const [a1, m1] = de.split('-').map(Number)
  const [a2, m2] = ate.split('-').map(Number)
  return (a2 - a1) * 12 + (m2 - m1)
}

// "2026-12-13" vira "13/12"
export function dataCurta(data: string) {
  const [, m, d] = data.split('-')
  return `${d}/${m}`
}

// Quantos dias faltam pro mês acabar, contando hoje
export function diasRestantesNoMes() {
  const d = new Date()
  const ultimoDia = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return ultimoDia - d.getDate() + 1
}

// Mesma data, N meses depois. Se o dia não existir no mês (31/02), usa o último dia.
// "2026-01-31" + 1 = "2026-02-28"
export function somarMeses(data: string, quanto: number) {
  const [ano, m, dia] = data.split('-').map(Number)
  const primeiro = new Date(ano, m - 1 + quanto, 1)
  const ultimoDia = new Date(primeiro.getFullYear(), primeiro.getMonth() + 1, 0).getDate()
  return `${primeiro.getFullYear()}-${doisDigitos(primeiro.getMonth() + 1)}-${doisDigitos(Math.min(dia, ultimoDia))}`
}

// Dias do mês pro campo "vence dia" (1 a 31)
export const DIAS = Array.from({ length: 31 }, (_, i) => i + 1)
