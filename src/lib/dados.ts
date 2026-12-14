// CAMADA DE DADOS: as telas só falam com este arquivo, nunca direto com o banco.
// (Mesma ideia do Robô Currículo.)
//
// - Com VITE_SUPABASE_URL e a chave no .env.local → contas, e-mail e carteira a dois de verdade.
// - Sem isso → "modo demonstração": tudo fica no navegador. Serve pra testar as telas.
//
// Segurança: quem garante que uma pessoa não vê a carteira da outra é o banco
// (as regras RLS do supabase/schema.sql), não este arquivo.

import { createClient, type AuthError, type User } from '@supabase/supabase-js'
import type { Carteira, Categoria, Entrada, Fechamento, Gasto, Membro, NovaEntrada, NovoGasto, Usuario } from './tipos'
import { CATEGORIAS_PADRAO } from './categorias'

export type EventoDeSessao = 'entrou' | 'saiu' | 'recuperar-senha'

// Aviso de "alguém mexeu na carteira" (chega em tempo real)
export type Mudanca = {
  tabela: 'gastos' | 'entradas' | 'categorias' | 'membros' | 'fechamentos'
  tipo: 'INSERT' | 'UPDATE' | 'DELETE'
  id?: string // no DELETE só vem o id
  criadoPor?: string | null
  descricao?: string
}

// O "cardápio": tudo que as telas podem pedir
export type Servico = {
  modo: 'supabase' | 'demo'
  sessaoAtual(): Promise<Usuario | null>
  aoMudarSessao(cb: (u: Usuario | null, evento: EventoDeSessao) => void): () => void
  entrar(email: string, senha: string): Promise<void>
  cadastrar(nome: string, email: string, senha: string): Promise<{ precisaConfirmar: boolean }>
  sair(): Promise<void>
  esqueciSenha(email: string): Promise<void>
  trocarSenha(nova: string): Promise<void>

  abrirCarteira(nome: string): Promise<Carteira>
  ouvirCarteira(carteiraId: string, aoMudar: (m: Mudanca) => void): () => void

  anotar(carteiraId: string, novos: NovoGasto[]): Promise<Gasto[]>
  apagarGastos(ids: string[]): Promise<void>
  pararGasto(id: string, aPartirDe: string): Promise<void> // fixo: para de entrar a partir desse mês
  mudarLimite(categoriaId: string, limite: number): Promise<void>
  criarCategoria(carteiraId: string, c: { nome: string; limite: number; cor: string }): Promise<Categoria>
  apagarCategoria(id: string, moverGastosPara: string): Promise<void>

  anotarEntrada(carteiraId: string, nova: NovaEntrada): Promise<Entrada>
  apagarEntrada(id: string): Promise<void>
  pararEntrada(id: string, aPartirDe: string): Promise<void> // fixa: para de entrar a partir desse mês
  fecharMes(carteiraId: string, mes: string, guardado: number): Promise<void> // resposta do pop-up

  criarConvite(carteiraId: string): Promise<string>
  verConvite(codigo: string): Promise<string | null>
  aceitarConvite(codigo: string, nome: string): Promise<void>
  sairDaCarteira(carteiraId: string): Promise<void>
}

// ---------- mensagens de erro em português ----------

function traduzir(erro: AuthError | { message: string } | null): never {
  const m = erro?.message ?? 'Algo deu errado.'
  const mapa: [RegExp, string][] = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/already registered|already exists/i, 'Esse e-mail já tem conta. Tente entrar.'],
    [/email not confirmed/i, 'Confirme seu e-mail pelo link que enviamos antes de entrar.'],
    [/at least (\d+) characters/i, 'A senha precisa ter pelo menos 6 caracteres.'],
    [/rate limit|too many/i, 'Muitas tentativas seguidas. Espere um pouco e tente de novo.'],
    [/invalid.*email|unable to validate email/i, 'E-mail inválido.'],
    [/same.*password|different from the old/i, 'A senha nova precisa ser diferente da antiga.'],
    [/failed to fetch|network/i, 'Sem conexão com o servidor. Confira sua internet.'],
    [/jwt expired|session.*missing/i, 'Sua sessão expirou. Entre de novo.'],
    [/row-level security|permission denied/i, 'Você não tem permissão pra mexer nisso.'],
  ]
  throw new Error(mapa.find(([re]) => re.test(m))?.[1] ?? m)
}

// Código do convite: 22 letras/números sorteados (impossível de adivinhar)
function sortearCodigo() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const nomeDoEmail = (email: string) => email.split('@')[0]

// =====================================================================
// SUPABASE (de verdade)
// =====================================================================

// O banco escreve com_underline; o app usa camelCase. Estas funções traduzem.
type LinhaGasto = {
  id: string; descricao: string; valor: number | string; categoria_id: string; data: string
  criado_por: string | null; grupo: string | null; parcela: number | null; parcelas: number | null
  fixo: boolean; para_em: string | null
}
type LinhaCategoria = { id: string; nome: string; limite: number | string; cor: string; fixa: boolean }
type LinhaEntrada = {
  id: string; descricao: string; valor: number | string; data: string; fixa: boolean; para_em: string | null; criado_por: string | null
}

const gastoDoBanco = (r: LinhaGasto): Gasto => ({
  id: r.id, descricao: r.descricao, valor: Number(r.valor), categoriaId: r.categoria_id, data: r.data,
  criadoPor: r.criado_por, grupo: r.grupo, parcela: r.parcela, parcelas: r.parcelas,
  fixo: r.fixo ?? false, paraEm: r.para_em ?? null,
})
const categoriaDoBanco = (r: LinhaCategoria): Categoria => ({
  id: r.id, nome: r.nome, limite: Number(r.limite), cor: r.cor, fixa: r.fixa,
})
const entradaDoBanco = (r: LinhaEntrada): Entrada => ({
  id: r.id, descricao: r.descricao, valor: Number(r.valor), data: r.data, fixa: r.fixa, paraEm: r.para_em, criadoPor: r.criado_por,
})

function criarSupabase(url: string, chave: string): Servico {
  const sb = createClient(url, chave)
  const usuario = (u: User | null | undefined): Usuario | null =>
    u ? { id: u.id, email: u.email ?? '', nome: (u.user_metadata?.nome as string) || nomeDoEmail(u.email ?? '') } : null

  async function idAtual() {
    const { data } = await sb.auth.getSession()
    const id = data.session?.user.id
    if (!id) throw new Error('Sua sessão expirou. Entre de novo.')
    return id
  }

  // O Supabase entrega no máximo 1000 linhas por vez: busca de 1000 em 1000.
  async function buscarTudo<L, T>(tabela: string, carteiraId: string, converter: (linha: L) => T) {
    const lista: T[] = []
    for (let de = 0; ; de += 1000) {
      const { data, error } = await sb.from(tabela).select('*').eq('carteira_id', carteiraId)
        .order('data').order('criado_em').range(de, de + 999)
      if (error) traduzir(error)
      lista.push(...(data as L[]).map(converter))
      if (data.length < 1000) return lista
    }
  }

  return {
    modo: 'supabase',

    // ----- conta -----
    async sessaoAtual() {
      const { data } = await sb.auth.getSession()
      return usuario(data.session?.user)
    },
    aoMudarSessao(cb) {
      const { data } = sb.auth.onAuthStateChange((evento, sessao) => {
        if (evento === 'PASSWORD_RECOVERY') cb(usuario(sessao?.user), 'recuperar-senha')
        else if (evento === 'SIGNED_OUT') cb(null, 'saiu')
        else if (evento === 'SIGNED_IN') cb(usuario(sessao?.user), 'entrou')
      })
      return () => data.subscription.unsubscribe()
    },
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha })
      if (error) traduzir(error)
    },
    async cadastrar(nome, email, senha) {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password: senha,
        options: { data: { nome: nome.trim() }, emailRedirectTo: window.location.origin },
      })
      if (error) traduzir(error)
      // Com "Confirm email" ligado no Supabase, a conta só entra depois do link do e-mail.
      return { precisaConfirmar: !data.session }
    },
    async sair() {
      await sb.auth.signOut()
    },
    async esqueciSenha(email) {
      // O e-mail sai pelo SMTP configurado no Supabase (Resend). O link volta pro app.
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
      if (error) traduzir(error)
    },
    async trocarSenha(nova) {
      const { error } = await sb.auth.updateUser({ password: nova })
      if (error) traduzir(error)
    },

    // ----- carteira -----
    async abrirCarteira(nome) {
      const { data: id, error } = await sb.rpc('minha_carteira', { p_nome: nome })
      if (error) traduzir(error)
      const [membros, categorias, gastos, entradas, fechamentos] = await Promise.all([
        sb.from('membros').select('usuario_id, nome').eq('carteira_id', id).order('entrou_em'),
        sb.from('categorias').select('*').eq('carteira_id', id).order('ordem').order('nome'),
        buscarTudo('gastos', id, gastoDoBanco),
        buscarTudo('entradas', id, entradaDoBanco),
        sb.from('fechamentos').select('mes, guardado').eq('carteira_id', id),
      ])
      if (fechamentos.error) traduzir(fechamentos.error)
      if (membros.error) traduzir(membros.error)
      if (categorias.error) traduzir(categorias.error)
      return {
        id,
        membros: membros.data.map((m): Membro => ({ usuarioId: m.usuario_id, nome: m.nome })),
        categorias: (categorias.data as LinhaCategoria[]).map(categoriaDoBanco),
        gastos,
        entradas,
        fechamentos: fechamentos.data.map((f): Fechamento => ({ mes: f.mes, guardado: Number(f.guardado) })),
      }
    },

    // Tempo real: o banco avisa quando algo muda nesta carteira.
    ouvirCarteira(carteiraId, aoMudar) {
      const filtro = `carteira_id=eq.${carteiraId}`
      const canal = sb.channel(`carteira-${carteiraId}`)
      for (const tabela of ['gastos', 'entradas', 'categorias', 'membros', 'fechamentos'] as const) {
        for (const tipo of ['INSERT', 'UPDATE'] as const) {
          canal.on('postgres_changes', { event: tipo, schema: 'public', table: tabela, filter: filtro }, p => {
            const novo = p.new as { id?: string; criado_por?: string | null; descricao?: string }
            aoMudar({ tabela, tipo, id: novo.id, criadoPor: novo.criado_por, descricao: novo.descricao })
          })
        }
        // DELETE não aceita filtro: chega só o id, e o App confere se era desta carteira
        canal.on('postgres_changes', { event: 'DELETE', schema: 'public', table: tabela }, p => {
          const velho = p.old as { id?: string; carteira_id?: string }
          if (tabela === 'fechamentos') return // fechamento não é apagado
          if (tabela === 'membros' && velho.carteira_id !== carteiraId) return
          aoMudar({ tabela, tipo: 'DELETE', id: velho.id })
        })
      }
      canal.subscribe()
      return () => {
        sb.removeChannel(canal)
      }
    },

    // ----- gastos e categorias -----
    async anotar(carteiraId, novos) {
      const eu = await idAtual()
      const linhas = novos.map(g => ({
        carteira_id: carteiraId, categoria_id: g.categoriaId, descricao: g.descricao, valor: g.valor,
        data: g.data, criado_por: eu, grupo: g.grupo, parcela: g.parcela, parcelas: g.parcelas, fixo: g.fixo,
      }))
      const { data, error } = await sb.from('gastos').insert(linhas).select()
      if (error) traduzir(error)
      return (data as LinhaGasto[]).map(gastoDoBanco)
    },
    async apagarGastos(ids) {
      const { error } = await sb.from('gastos').delete().in('id', ids)
      if (error) traduzir(error)
    },
    async pararGasto(id, aPartirDe) {
      const { error } = await sb.from('gastos').update({ para_em: aPartirDe }).eq('id', id)
      if (error) traduzir(error)
    },
    async mudarLimite(categoriaId, limite) {
      const { error } = await sb.from('categorias').update({ limite }).eq('id', categoriaId)
      if (error) traduzir(error)
    },
    async criarCategoria(carteiraId, c) {
      const { data, error } = await sb.from('categorias').insert({ ...c, carteira_id: carteiraId, ordem: 50 }).select().single()
      if (error) traduzir(error)
      return categoriaDoBanco(data as LinhaCategoria)
    },
    async apagarCategoria(id, moverGastosPara) {
      const mover = await sb.from('gastos').update({ categoria_id: moverGastosPara }).eq('categoria_id', id)
      if (mover.error) traduzir(mover.error)
      const { error } = await sb.from('categorias').delete().eq('id', id)
      if (error) traduzir(error)
    },

    // ----- entradas -----
    async anotarEntrada(carteiraId, nova) {
      const { data, error } = await sb.from('entradas')
        .insert({ ...nova, carteira_id: carteiraId, criado_por: await idAtual() }).select().single()
      if (error) traduzir(error)
      return entradaDoBanco(data as LinhaEntrada)
    },
    async apagarEntrada(id) {
      const { error } = await sb.from('entradas').delete().eq('id', id)
      if (error) traduzir(error)
    },
    async pararEntrada(id, aPartirDe) {
      const { error } = await sb.from('entradas').update({ para_em: aPartirDe }).eq('id', id)
      if (error) traduzir(error)
    },

    async fecharMes(carteiraId, mes, guardado) {
      // upsert = cria, ou atualiza se o mês já tinha resposta
      const { error } = await sb.from('fechamentos')
        .upsert({ carteira_id: carteiraId, mes, guardado, decidido_por: await idAtual(), decidido_em: new Date().toISOString() })
      if (error) traduzir(error)
    },

    // ----- casal -----
    async criarConvite(carteiraId) {
      const codigo = sortearCodigo()
      const { error } = await sb.from('convites').insert({ codigo, carteira_id: carteiraId, criado_por: await idAtual() })
      if (error) traduzir(error)
      return codigo
    },
    async verConvite(codigo) {
      const { data, error } = await sb.rpc('ver_convite', { p_codigo: codigo })
      if (error) return null
      return (data as string | null) ?? null
    },
    async aceitarConvite(codigo, nome) {
      const { error } = await sb.rpc('aceitar_convite', { p_codigo: codigo, p_nome: nome })
      if (error) traduzir(error)
    },
    async sairDaCarteira(carteiraId) {
      const { error } = await sb.from('membros').delete().eq('carteira_id', carteiraId).eq('usuario_id', await idAtual())
      if (error) traduzir(error)
    },
  }
}

// =====================================================================
// MODO DEMONSTRAÇÃO (tudo no navegador, sem e-mail e sem casal)
// =====================================================================

type BancoDemo = {
  usuarios: { id: string; email: string; nome: string; senhaHash: string }[]
  sessao: string | null
  carteiras: Record<string, Carteira> // uma por pessoa (a chave é o id da pessoa)
}
const CHAVE_DEMO = 'monedas-demo-v1'

async function hash(texto: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function criarDemo(): Servico {
  let banco: BancoDemo = { usuarios: [], sessao: null, carteiras: {} }
  try {
    const salvo = localStorage.getItem(CHAVE_DEMO)
    if (salvo) banco = JSON.parse(salvo)
  } catch { /* começa vazio */ }
  const salvar = () => {
    try { localStorage.setItem(CHAVE_DEMO, JSON.stringify(banco)) } catch { /* fica só na memória */ }
  }
  const ouvintes = new Set<(u: Usuario | null, e: EventoDeSessao) => void>()
  const atual = (): Usuario | null => {
    const u = banco.usuarios.find(x => x.id === banco.sessao)
    return u ? { id: u.id, email: u.email, nome: u.nome } : null
  }
  const avisar = (e: EventoDeSessao) => ouvintes.forEach(cb => cb(atual(), e))
  const carteiraPorId = (id: string) => {
    const c = Object.values(banco.carteiras).find(x => x.id === id)
    if (!c) throw new Error('Carteira não encontrada.')
    return c
  }
  const semCasal = () => {
    throw new Error('A carteira a dois só funciona com o Supabase ligado (veja o PASSO-A-PASSO.md).')
  }

  return {
    modo: 'demo',
    async sessaoAtual() { return atual() },
    aoMudarSessao(cb) {
      ouvintes.add(cb)
      return () => { ouvintes.delete(cb) }
    },
    async entrar(email, senha) {
      const u = banco.usuarios.find(x => x.email === email.trim().toLowerCase())
      if (!u || u.senhaHash !== (await hash(u.id + senha))) throw new Error('E-mail ou senha incorretos.')
      banco.sessao = u.id; salvar(); avisar('entrou')
    },
    async cadastrar(nome, email, senha) {
      const e = email.trim().toLowerCase()
      if (!/^\S+@\S+\.\S+$/.test(e)) throw new Error('E-mail inválido.')
      if (senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
      if (banco.usuarios.some(x => x.email === e)) throw new Error('Esse e-mail já tem conta. Tente entrar.')
      const id = crypto.randomUUID()
      banco.usuarios.push({ id, email: e, nome: nome.trim() || nomeDoEmail(e), senhaHash: await hash(id + senha) })
      banco.sessao = id; salvar(); avisar('entrou')
      return { precisaConfirmar: false }
    },
    async sair() { banco.sessao = null; salvar(); avisar('saiu') },
    async esqueciSenha() {
      throw new Error('No modo demonstração não dá pra mandar e-mail. Ligue o Supabase (veja o PASSO-A-PASSO.md).')
    },
    async trocarSenha(nova) {
      const u = banco.usuarios.find(x => x.id === banco.sessao)
      if (!u) throw new Error('Sua sessão expirou. Entre de novo.')
      u.senhaHash = await hash(u.id + nova); salvar()
    },

    async abrirCarteira(nome) {
      const eu = atual()
      if (!eu) throw new Error('Sua sessão expirou. Entre de novo.')
      banco.carteiras[eu.id] ??= {
        id: crypto.randomUUID(),
        membros: [{ usuarioId: eu.id, nome: nome || eu.nome }],
        categorias: CATEGORIAS_PADRAO.map(c => ({ ...c, id: crypto.randomUUID() })),
        gastos: [],
        entradas: [],
        fechamentos: [],
      }
      banco.carteiras[eu.id].entradas ??= [] // carteira de demonstração criada antes das entradas
      banco.carteiras[eu.id].fechamentos ??= []
      salvar()
      return structuredClone(banco.carteiras[eu.id])
    },
    ouvirCarteira() { return () => {} },

    async anotar(carteiraId, novos) {
      const c = carteiraPorId(carteiraId)
      const criados = novos.map(g => ({ ...g, id: crypto.randomUUID(), criadoPor: banco.sessao, paraEm: null }))
      c.gastos.push(...criados); salvar()
      return criados
    },
    async apagarGastos(ids) {
      for (const c of Object.values(banco.carteiras)) c.gastos = c.gastos.filter(g => !ids.includes(g.id))
      salvar()
    },
    async pararGasto(id, aPartirDe) {
      for (const c of Object.values(banco.carteiras)) c.gastos.forEach(g => { if (g.id === id) g.paraEm = aPartirDe })
      salvar()
    },
    async mudarLimite(categoriaId, limite) {
      for (const c of Object.values(banco.carteiras)) c.categorias.forEach(k => { if (k.id === categoriaId) k.limite = limite })
      salvar()
    },
    async criarCategoria(carteiraId, nova) {
      const c = carteiraPorId(carteiraId)
      const categoria = { ...nova, id: crypto.randomUUID(), fixa: false }
      c.categorias.splice(c.categorias.length - 1, 0, categoria) // antes de "Outros"
      salvar()
      return categoria
    },
    async apagarCategoria(id, moverGastosPara) {
      for (const c of Object.values(banco.carteiras)) {
        c.gastos.forEach(g => { if (g.categoriaId === id) g.categoriaId = moverGastosPara })
        c.categorias = c.categorias.filter(k => k.id !== id || k.fixa)
      }
      salvar()
    },

    async anotarEntrada(carteiraId, nova) {
      const entrada = { ...nova, id: crypto.randomUUID(), paraEm: null, criadoPor: banco.sessao }
      carteiraPorId(carteiraId).entradas.push(entrada); salvar()
      return entrada
    },
    async apagarEntrada(id) {
      for (const c of Object.values(banco.carteiras)) c.entradas = c.entradas.filter(e => e.id !== id)
      salvar()
    },
    async pararEntrada(id, aPartirDe) {
      for (const c of Object.values(banco.carteiras)) c.entradas.forEach(e => { if (e.id === id) e.paraEm = aPartirDe })
      salvar()
    },

    async fecharMes(carteiraId, mes, guardado) {
      const c = carteiraPorId(carteiraId)
      c.fechamentos = [...c.fechamentos.filter(f => f.mes !== mes), { mes, guardado }]
      salvar()
    },

    criarConvite: semCasal,
    async verConvite() { return null },
    aceitarConvite: semCasal,
    sairDaCarteira: semCasal,
  }
}

// ---------- recado que volta no link do e-mail ----------
// Quem clica no link do e-mail (confirmar conta, recuperar senha) volta pro app com um
// recado no endereço: "#error=..." quando o link venceu, "type=signup" quando confirmou.
// Lê ANTES de criar o Supabase, que mexe nesse endereço.
export type Recado = { erro: boolean; texto: string }

function lerRecadoDoLink(): Recado | null {
  const p = new URLSearchParams(`${window.location.hash.slice(1)}&${window.location.search.slice(1)}`)
  if (p.get('error') || p.get('error_code')) {
    // limpa o erro do endereço, mas mantém um convite se tiver
    const convite = p.get('convite')
    window.history.replaceState(null, '', window.location.pathname + (convite ? `?convite=${convite}` : ''))
    return { erro: true, texto: 'Esse link venceu ou já foi usado. Se você já confirmou a conta, é só entrar aqui. Esqueceu a senha? Peça um link novo.' }
  }
  if (p.get('type') === 'signup') return { erro: false, texto: 'Conta confirmada! Bem-vindo à Monedas 🎉' }
  return null
}
export const recadoDoLink = lerRecadoDoLink()

// ---------- escolhe qual dos dois usar ----------
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const dados: Servico = url && chave ? criarSupabase(url, chave) : criarDemo()
