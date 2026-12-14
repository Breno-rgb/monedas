import type { Categoria } from './tipos'

// As categorias que toda carteira nova ganha (o banco cria igualzinho, no schema.sql).
// Aqui é usado no modo demonstração, que não tem banco.
export const CATEGORIAS_PADRAO: Omit<Categoria, 'id' | 'venceDia' | 'mesSeguinte'>[] = [
  { nome: 'Mercado', limite: 300, cor: '#D4A64A', fixa: false },
  { nome: 'Transporte', limite: 150, cor: '#5B8DB8', fixa: false },
  { nome: 'Comida fora', limite: 100, cor: '#C8643B', fixa: false },
  { nome: 'Lazer', limite: 150, cor: '#9B6BD3', fixa: false },
  { nome: 'Outros', limite: 100, cor: '#9C8A7A', fixa: true },
]

// Cores disponíveis pra novas categorias
export const CORES = ['#D4A64A', '#5B8DB8', '#C8643B', '#9B6BD3', '#8A9A5B', '#C75B7A', '#4FA3A5', '#E0A458', '#9C8A7A']

// Escolhe a primeira cor que ainda ninguém usa
export function proximaCor(categorias: Categoria[]) {
  const usadas = categorias.map(c => c.cor)
  return CORES.find(cor => !usadas.includes(cor)) ?? CORES[categorias.length % CORES.length]
}

// A categoria "Outros" (pra onde vão os gastos de uma categoria apagada)
export function categoriaOutros(categorias: Categoria[]) {
  return categorias.find(c => c.fixa) ?? categorias[categorias.length - 1]
}
