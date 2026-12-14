// Os "formatos" dos dados do app. Não roda nada: só diz o que cada coisa tem.

export type Categoria = {
  id: string
  nome: string
  limite: number
  cor: string
  fixa: boolean // true = "Outros", que não pode ser apagada
  // Vencimento da categoria (opcional): todo gasto dela vira conta a pagar nesse dia.
  // mesSeguinte = cartão de crédito: a compra de dezembro vence na fatura de janeiro.
  venceDia: number | null
  mesSeguinte: boolean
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
  // Só nos fixos (aluguel...): repete todo mês, do mês da data até "paraEm"
  fixo: boolean
  paraEm: string | null // 1º mês ("AAAA-MM") em que ele NÃO entra mais
  // Contas a pagar: dia em que vence e os meses que ganharam ✓.
  // null = segue a categoria (se ela tiver vencimento) · 0 = sem vencimento (já pago) · 1 a 31 = só dele
  venceDia: number | null
  pagoEm: string[]
}

// Gasto que ainda vai pro banco (o banco é quem cria o id)
export type NovoGasto = Omit<Gasto, 'id' | 'criadoPor' | 'paraEm' | 'pagoEm'>

// O que dá pra mudar na edição de um gasto
export type MudancaGasto = Partial<Pick<Gasto, 'descricao' | 'valor' | 'categoriaId' | 'data' | 'venceDia'>>
export type MudancaEntrada = Partial<Pick<Entrada, 'descricao' | 'valor' | 'data'>>

// Dinheiro que entrou (salário, freela, Pix...)
export type Entrada = {
  id: string
  descricao: string
  valor: number
  data: string // "AAAA-MM-DD"
  fixa: boolean // true = "Todo mês": entra sozinha nos meses seguintes
  paraEm: string | null // fixa parada: 1º mês ("AAAA-MM") em que ela NÃO entra mais
  criadoPor: string | null
}
export type NovaEntrada = Omit<Entrada, 'id' | 'criadoPor' | 'paraEm'>

// Resposta do pop-up "sobrou/faltou no mês passado".
// guardado = quanto NÃO passa pro mês seguinte (guardou; ou, se faltou e cobriu, fica negativo)
export type Fechamento = { mes: string; guardado: number }

export type Membro = { usuarioId: string; nome: string }

export type Carteira = {
  id: string
  membros: Membro[]
  categorias: Categoria[]
  gastos: Gasto[]
  entradas: Entrada[]
  fechamentos: Fechamento[]
}

export type Usuario = { id: string; email: string; nome: string }

export type Tela = 'inicio' | 'gastos' | 'entradas' | 'categorias' | 'conta' | 'roles'

// ---------- ROLÊ com amigos (racha) ----------
// Os amigos não têm conta: são só nomes. O rolê fica na carteira de quem organizou.
export type PessoaDoRole = { id: string; nome: string }
export type GastoDoRole = {
  id: string
  descricao: string
  valor: number
  pagouId: string // quem pagou (uma PessoaDoRole)
  participantes: string[] // entre quem divide; vazio = todo mundo
  data: string
}
export type Role = { id: string; nome: string; encerrado: boolean; criadoEm: string; pessoas: PessoaDoRole[]; gastos: GastoDoRole[] }
