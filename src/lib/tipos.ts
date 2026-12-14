// Os "formatos" dos dados do app. Não roda nada: só diz o que cada coisa tem.

export type Categoria = {
  id: string
  nome: string
  limite: number
  cor: string
  fixa: boolean // true = "Outros", que não pode ser apagada
}

export type Gasto = {
  id: string
  descricao: string
  valor: number
  categoriaId: string
  data: string // "AAAA-MM-DD"
  criadoPor: string | null // id de quem anotou
  // Só nos parcelados: "parcela 3 de 12", e o grupo junta as 12
  grupo: string | null
  parcela: number | null
  parcelas: number | null
}

// Gasto que ainda vai pro banco (o banco é quem cria o id)
export type NovoGasto = Omit<Gasto, 'id' | 'criadoPor'>

export type Membro = { usuarioId: string; nome: string }

export type Carteira = {
  id: string
  membros: Membro[]
  categorias: Categoria[]
  gastos: Gasto[]
}

export type Usuario = { id: string; email: string; nome: string }

export type Tela = 'inicio' | 'gastos' | 'categorias' | 'conta'
