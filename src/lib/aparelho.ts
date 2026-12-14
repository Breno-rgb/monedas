// Coisas que ficam guardadas só NESTE aparelho (no localStorage do navegador).
// Os gastos agora moram no banco (Supabase); aqui ficam só preferências pequenas.
// Se o navegador bloquear o localStorage, nada quebra: só não lembra.

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}
function gravar(chave: string, valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(chave)
    else localStorage.setItem(chave, valor)
  } catch {
    /* sem localStorage: segue sem lembrar */
  }
}

// ---------- sons ligados ou desligados ----------
export const sonsLigados = () => ler('monedas:sons') !== 'off'
export const ligarSons = (ligado: boolean) => gravar('monedas:sons', ligado ? null : 'off')

// ---------- tutorial (igual ao do Robô Currículo) ----------
const visto = (id: string) => `monedas:tutorial-visto:${id}`
/** Chamado na hora de criar a conta. */
export const marcarTutorialPendente = () => gravar('monedas:tutorial-pendente', '1')
/** Mostra pra quem acabou de criar a conta, ou pra carteira vazia que nunca viu o tutorial aqui. */
export const deveMostrarTutorial = (id: string, carteiraVazia: boolean) =>
  ler('monedas:tutorial-pendente') === '1' || (carteiraVazia && ler(visto(id)) !== '1')
export function tutorialVisto(id: string) {
  gravar('monedas:tutorial-pendente', null)
  gravar(visto(id), '1')
}

// ---------- convite que chegou pelo link (?convite=...) ----------
// Guarda até a pessoa entrar na conta, porque o link abre antes do login.
export const guardarConvite = (codigo: string | null) => gravar('monedas:convite', codigo)
export const conviteGuardado = () => ler('monedas:convite')

// ---------- gastos da versão antiga (antes de ter conta) ----------
// A versão 1 guardava tudo aqui. No 1º login a gente leva pro banco.

export type GastoAntigo = { descricao: string; valor: number; data: string; categoria: string }
export type CategoriaAntiga = { nome: string; limite: number; cor: string }

// Na versão 1, as categorias padrão tinham estes ids
const NOMES_ANTIGOS: Record<string, string> = {
  mercado: 'Mercado',
  transporte: 'Transporte',
  'comida-fora': 'Comida fora',
  lazer: 'Lazer',
  outros: 'Outros',
}

export function dadosAntigos(): { gastos: GastoAntigo[]; categorias: CategoriaAntiga[] } | null {
  try {
    const gastos = JSON.parse(ler('monedas:gastos') ?? 'null')
    if (!Array.isArray(gastos) || gastos.length === 0) return null
    const categorias = JSON.parse(ler('monedas:categorias') ?? 'null')
    const lista: { id: string; nome: string; limite: number; cor: string }[] = Array.isArray(categorias) ? categorias : []
    const nomeDe = (id: string) => lista.find(c => c.id === id)?.nome ?? NOMES_ANTIGOS[id] ?? 'Outros'
    return {
      gastos: gastos
        .filter(g => g && typeof g.descricao === 'string' && Number(g.valor) > 0)
        .map(g => ({
          descricao: String(g.descricao).slice(0, 80),
          valor: Number(g.valor),
          data: typeof g.data === 'string' ? g.data : new Date().toISOString().slice(0, 10),
          categoria: nomeDe(g.categoriaId ?? 'outros'),
        })),
      categorias: lista.map(c => ({ nome: c.nome, limite: Number(c.limite) || 0, cor: c.cor })),
    }
  } catch {
    return null
  }
}

/** Depois de levar pro banco: tira da gaveta (mas deixa uma cópia de segurança). */
export function esquecerDadosAntigos() {
  const g = ler('monedas:gastos')
  const c = ler('monedas:categorias')
  if (g) gravar('monedas:backup-gastos', g)
  if (c) gravar('monedas:backup-categorias', c)
  gravar('monedas:gastos', null)
  gravar('monedas:categorias', null)
}

// ---------- cadeado com Face ID ao abrir o app ----------
export const bloqueioLigado = () => ler('monedas:bloqueio') === '1'
export const ligarBloqueio = (ligado: boolean) => gravar('monedas:bloqueio', ligado ? '1' : null)
