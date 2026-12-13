import type { Categoria, Gasto } from './tipos'
import { CATEGORIAS_PADRAO, ID_OUTROS } from './categorias'
import { hoje } from './datas'

// A "gaveta" do navegador (localStorage). Ela só guarda TEXTO,
// por isso usamos JSON.stringify (lista → texto) e JSON.parse (texto → lista).

const CHAVE_GASTOS = 'monedas:gastos'
const CHAVE_CATEGORIAS = 'monedas:categorias'

function ler(chave: string): unknown {
  try {
    const texto = localStorage.getItem(chave)
    return texto ? JSON.parse(texto) : null
  } catch {
    return null // gaveta bloqueada ou texto estragado: finge que está vazia
  }
}

function escrever(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // navegador cheio ou bloqueado: segue sem salvar
  }
}

export function carregarGastos(): Gasto[] {
  const dados = ler(CHAVE_GASTOS)
  if (!Array.isArray(dados)) return []
  // Gastos antigos (da Fase 3) não tinham categoria nem data: completa com o padrão
  return dados.map(g => ({
    ...g,
    categoriaId: g.categoriaId ?? ID_OUTROS,
    data: g.data ?? hoje(),
  }))
}

export function salvarGastos(gastos: Gasto[]) {
  escrever(CHAVE_GASTOS, gastos)
}

export function carregarCategorias(): Categoria[] {
  const dados = ler(CHAVE_CATEGORIAS)
  return Array.isArray(dados) && dados.length > 0 ? dados : CATEGORIAS_PADRAO
}

export function salvarCategorias(categorias: Categoria[]) {
  escrever(CHAVE_CATEGORIAS, categorias)
}
