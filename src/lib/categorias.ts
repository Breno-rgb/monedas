import type { Categoria } from './tipos'

// As categorias que o app já traz na primeira vez que abre
export const CATEGORIAS_PADRAO: Categoria[] = [
  { id: 'mercado', nome: 'Mercado', limite: 300, cor: '#D4A64A' },
  { id: 'transporte', nome: 'Transporte', limite: 150, cor: '#5B8DB8' },
  { id: 'comida-fora', nome: 'Comida fora', limite: 100, cor: '#C8643B' },
  { id: 'lazer', nome: 'Lazer', limite: 150, cor: '#9B6BD3' },
  { id: 'outros', nome: 'Outros', limite: 100, cor: '#9C8A7A' },
]

// "Outros" nunca pode ser apagada: é pra onde vão os gastos sem categoria
export const ID_OUTROS = 'outros'

// Cores disponíveis pra novas categorias
export const CORES = ['#D4A64A', '#5B8DB8', '#C8643B', '#9B6BD3', '#8A9A5B', '#C75B7A', '#4FA3A5', '#E0A458', '#9C8A7A']

// Escolhe a primeira cor que ainda ninguém usa
export function proximaCor(categorias: Categoria[]) {
  const usadas = categorias.map(c => c.cor)
  return CORES.find(cor => !usadas.includes(cor)) ?? CORES[categorias.length % CORES.length]
}
