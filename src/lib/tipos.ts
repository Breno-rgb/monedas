// Os "moldes" das fichas do app. Só existem pro TypeScript conferir o código.

export type Categoria = {
  id: string
  nome: string
  limite: number // quanto pode gastar nessa categoria por mês
  cor: string // cor usada no gráfico e nas bolinhas
}

export type Gasto = {
  id: number
  descricao: string
  valor: number
  categoriaId: string // liga o gasto a uma Categoria (como uma chave estrangeira)
  data: string // formato AAAA-MM-DD, ex: 2026-12-13
}

export type Tela = 'inicio' | 'gastos' | 'categorias'
