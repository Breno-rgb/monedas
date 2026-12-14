// ROLÊ COM AMIGOS: racha das compras de um rolê (churrasco, praia, viagem...).
// Só quem organiza tem conta; os amigos entram só pelo nome.
// Cada compra tem quem pagou e entre quem divide. No fim, o "acerto" diz quem manda Pix pra quem.
import { useEffect, useState } from 'react'
import type { GastoDoRole, Role } from '../lib/tipos'
import { dados } from '../lib/dados'
import { acerto, contasDoRole, totalDoRole } from '../lib/role'
import { paraNumero, reais } from '../lib/dinheiro'
import { dataCurta, hoje } from '../lib/datas'
import { tocar } from '../lib/sons'

type Aviso = (texto: string, desfazer?: () => Promise<void>) => void
type Props = { carteiraId: string; meuNome: string; aviso: Aviso; onVoltar: () => void }

const campo = 'bg-couro-claro rounded-xl px-4 py-3 placeholder:text-creme/50 w-full'

export default function Roles({ carteiraId, meuNome, aviso, onVoltar }: Props) {
  const [roles, setRoles] = useState<Role[] | null>(null)
  const [abertoId, setAbertoId] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    dados.listarRoles(carteiraId).then(setRoles).catch(falha => setErro((falha as Error).message))
  }, [carteiraId])

  // Quando um rolê muda lá dentro, atualiza a lista
  const atualizar = (r: Role) => setRoles(lista => (lista ?? []).map(x => (x.id === r.id ? r : x)))
  const aberto = roles?.find(r => r.id === abertoId)

  if (erro) return <p className="text-perigo font-bold text-center">{erro}</p>
  if (!roles) return <p className="text-creme/60 text-center animate-pulse">Abrindo os rolês… 🎉</p>

  if (aberto) {
    return (
      <RoleAberto
        role={aberto}
        aviso={aviso}
        onMudou={atualizar}
        onVoltar={() => setAbertoId(null)}
        onApagado={() => {
          setRoles(roles.filter(r => r.id !== aberto.id))
          setAbertoId(null)
        }}
      />
    )
  }

  const abertos = roles.filter(r => !r.encerrado)
  const encerrados = roles.filter(r => r.encerrado)

  return (
    <div className="flex flex-col gap-5">
      <button onClick={onVoltar} className="self-start text-sm text-creme/70 underline underline-offset-4">‹ Voltar pra Conta</button>
      <NovoRole
        meuNome={meuNome}
        onCriar={async (nome, pessoas) => {
          const novo = await dados.criarRole(carteiraId, nome, pessoas)
          tocar('popup')
          setRoles([novo, ...roles])
          setAbertoId(novo.id)
        }}
      />
      {[['Rolês abertos', abertos], ['Encerrados', encerrados]].map(([titulo, lista]) =>
        (lista as Role[]).length === 0 ? null : (
          <section key={titulo as string} className="bg-couro rounded-3xl p-5">
            <h3 className="font-bold mb-3">{titulo as string}</h3>
            <ul className="flex flex-col gap-2">
              {(lista as Role[]).map(r => (
                <li key={r.id}>
                  <button onClick={() => setAbertoId(r.id)} className="w-full bg-couro-escuro/60 rounded-xl px-4 py-3 flex items-center gap-3 text-left">
                    <span className="text-2xl" aria-hidden="true">{r.encerrado ? '✅' : '🎉'}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold truncate">{r.nome}</span>
                      <span className="block text-xs text-creme/60">
                        {r.pessoas.length} pessoas · {r.gastos.length} {r.gastos.length === 1 ? 'compra' : 'compras'}
                      </span>
                    </span>
                    <span className="font-bold">R$ {reais(totalDoRole(r))}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ),
      )}
    </div>
  )
}

// ---------- Criar rolê: nome + quem vai (só os nomes) ----------
function NovoRole({ meuNome, onCriar }: { meuNome: string; onCriar: (nome: string, pessoas: string[]) => Promise<void> }) {
  const [nome, setNome] = useState('')
  const [pessoas, setPessoas] = useState<string[]>([meuNome.split(' ')[0] || 'Eu'])
  const [nova, setNova] = useState('')
  const [erro, setErro] = useState('')
  const [criando, setCriando] = useState(false)

  function adicionar() {
    const n = nova.trim()
    if (!n) return
    if (pessoas.some(p => p.toLowerCase() === n.toLowerCase())) return setErro(`${n} já está na lista.`)
    setPessoas([...pessoas, n])
    setNova('')
    setErro('')
  }

  async function criar() {
    if (!nome.trim()) return setErro('Dê um nome pro rolê (ex: Churrasco de sábado).')
    if (pessoas.length < 2) return setErro('Coloque pelo menos mais uma pessoa.')
    setCriando(true)
    try {
      await onCriar(nome.trim(), pessoas)
    } catch (falha) {
      setErro((falha as Error).message)
      setCriando(false)
    }
  }

  return (
    <section className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5 flex flex-col gap-3">
      <h2 className="font-bold text-lg">Novo rolê 🎉</h2>
      <p className="text-sm text-creme/70 -mt-1">Os amigos não precisam baixar nada: é só colocar o nome de cada um.</p>
      <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome (ex: Churrasco de sábado)" maxLength={60} className={campo} />
      <div className="flex flex-wrap gap-2">
        {pessoas.map((p, i) => (
          <span key={p} className="bg-couro-claro rounded-full pl-3 pr-1 py-1 text-sm flex items-center gap-1">
            {p}
            {i > 0 && (
              <button onClick={() => setPessoas(pessoas.filter(x => x !== p))} className="w-6 h-6 rounded-full text-creme/60" aria-label={`Tirar ${p}`}>
                ✕
              </button>
            )}
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={nova}
          onChange={e => setNova(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault()
              adicionar()
            }
          }}
          placeholder="Nome de quem vai"
          maxLength={40}
          className={campo}
        />
        <button onClick={adicionar} className="bg-couro-claro rounded-xl px-4 font-bold shrink-0">+ Pôr</button>
      </div>
      {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
      <button onClick={criar} disabled={criando} className="botao-3d bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
        {criando ? 'Criando…' : `Criar rolê com ${pessoas.length} pessoas`}
      </button>
    </section>
  )
}

// ---------- Dentro de um rolê ----------
function RoleAberto(props: { role: Role; aviso: Aviso; onMudou: (r: Role) => void; onVoltar: () => void; onApagado: () => void }) {
  const { role, aviso, onMudou, onVoltar, onApagado } = props
  const contas = contasDoRole(role)
  const pix = acerto(contas)
  const total = totalDoRole(role)
  const nomeDe = (id: string) => role.pessoas.find(p => p.id === id)?.nome ?? '?'
  const [novaPessoa, setNovaPessoa] = useState('')

  async function anotar(g: Omit<GastoDoRole, 'id'>) {
    const criado = await dados.anotarNoRole(role.id, g)
    tocar('anotar')
    onMudou({ ...role, gastos: [...role.gastos, criado] })
  }

  async function apagar(g: GastoDoRole) {
    tocar('apagar')
    onMudou({ ...role, gastos: role.gastos.filter(x => x.id !== g.id) })
    try {
      await dados.apagarDoRole(g.id)
      aviso(`${g.descricao} apagado`, async () => {
        const de_volta = await dados.anotarNoRole(role.id, { descricao: g.descricao, valor: g.valor, pagouId: g.pagouId, participantes: g.participantes, data: g.data })
        onMudou({ ...role, gastos: [...role.gastos.filter(x => x.id !== g.id), de_volta] })
      })
    } catch (falha) {
      aviso((falha as Error).message)
      onMudou(role)
    }
  }

  async function adicionarPessoa() {
    const n = novaPessoa.trim()
    if (!n) return
    const p = await dados.adicionarPessoa(role.id, n)
    tocar('popup')
    setNovaPessoa('')
    onMudou({ ...role, pessoas: [...role.pessoas, p] })
  }

  async function encerrar(encerrado: boolean) {
    await dados.encerrarRole(role.id, encerrado)
    tocar(encerrado ? 'anotar' : 'popup')
    onMudou({ ...role, encerrado })
    aviso(encerrado ? 'Rolê encerrado ✅' : 'Rolê reaberto')
  }

  async function apagarRole() {
    if (!window.confirm(`Apagar o rolê "${role.nome}" e todas as compras dele?`)) return
    await dados.apagarRole(role.id)
    tocar('apagar')
    onApagado()
  }

  // Resumo pra mandar no grupo do WhatsApp (os amigos não têm o app)
  const resumo = [
    `🎉 ${role.nome}`,
    `Total: R$ ${reais(total)} (${role.pessoas.length} pessoas)`,
    '',
    ...contas.map(c => `${c.nome}: pagou R$ ${reais(c.pagou)} · parte R$ ${reais(c.parte)}`),
    '',
    pix.length ? '💸 Acerto:' : '✅ Ninguém deve nada!',
    ...pix.map(p => `${p.de} → ${p.para}: R$ ${reais(p.valor)}`),
    '',
    'Feito no Monedas 👛',
  ].join('\n')

  return (
    <div className="flex flex-col gap-5">
      <button onClick={onVoltar} className="self-start text-sm text-creme/70 underline underline-offset-4">‹ Todos os rolês</button>

      {/* Cabeçalho do rolê */}
      <section className="cartao-principal bg-couro border-2 border-dashed border-dourado rounded-3xl p-6">
        <p className="text-sm text-creme/70">{role.encerrado ? 'Rolê encerrado ✅' : 'Rolê 🎉'}</p>
        <h2 className="text-2xl font-extrabold">{role.nome}</h2>
        <p className="text-4xl font-extrabold text-dourado-claro mt-2">R$ {reais(total)}</p>
        <p className="text-sm text-creme/70">
          {role.gastos.length} {role.gastos.length === 1 ? 'compra' : 'compras'} · R$ {reais(total / Math.max(role.pessoas.length, 1))} por pessoa se dividir igual
        </p>
      </section>

      {/* Quanto cada um já gastou */}
      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-3">Quanto cada um já gastou</h3>
        <ul className="flex flex-col gap-2">
          {contas.map(c => (
            <li key={c.pessoaId} className="bg-couro-escuro/60 rounded-xl px-4 py-3">
              <div className="flex justify-between items-baseline">
                <span className="font-bold">{c.nome}</span>
                <span className="font-bold">R$ {reais(c.pagou)}</span>
              </div>
              <div className="flex justify-between text-xs mt-0.5">
                <span className="text-creme/60">parte dele(a): R$ {reais(c.parte)}</span>
                <span className={c.saldo > 0.004 ? 'text-dourado-claro font-bold' : c.saldo < -0.004 ? 'text-perigo font-bold' : 'text-creme/60'}>
                  {c.saldo > 0.004 ? `recebe R$ ${reais(c.saldo)}` : c.saldo < -0.004 ? `paga R$ ${reais(-c.saldo)}` : 'tá quite ✓'}
                </span>
              </div>
            </li>
          ))}
        </ul>
        {!role.encerrado && (
          <div className="flex gap-2 mt-3">
            <input value={novaPessoa} onChange={e => setNovaPessoa(e.target.value)} placeholder="+ chegou mais alguém?" maxLength={40} className={campo} />
            <button onClick={adicionarPessoa} className="bg-couro-claro rounded-xl px-4 font-bold shrink-0">Pôr</button>
          </div>
        )}
      </section>

      {!role.encerrado && <LancarCompra role={role} onAnotar={anotar} />}

      {/* Compras */}
      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-3">Compras</h3>
        {role.gastos.length === 0 && <p className="text-sm text-creme/50 text-center py-3">Nenhuma compra ainda 🛒</p>}
        <ul className="flex flex-col gap-2">
          {[...role.gastos].reverse().map(g => (
            <li key={g.id} className="bg-couro-escuro/60 rounded-xl px-4 py-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="truncate">{g.descricao}</p>
                <p className="text-xs text-creme/50">
                  {dataCurta(g.data)} · pagou {nomeDe(g.pagouId)} ·{' '}
                  {g.participantes.length === 0 || g.participantes.length === role.pessoas.length
                    ? `todos (${g.participantes.length || role.pessoas.length})`
                    : g.participantes.map(nomeDe).join(', ')}
                </p>
              </div>
              <span className="font-bold whitespace-nowrap">R$ {reais(g.valor)}</span>
              {!role.encerrado && (
                <button onClick={() => apagar(g)} className="text-creme/40 px-1" aria-label={`Apagar ${g.descricao}`}>
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Acerto: quem manda Pix pra quem */}
      <section className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5 flex flex-col gap-3">
        <h3 className="font-bold">💸 Acerto</h3>
        {pix.length === 0 ? (
          <p className="text-sm text-creme/70">{role.gastos.length ? 'Ninguém deve nada, tá tudo certo! ✅' : 'Lance as compras pra ver o acerto.'}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {pix.map(p => (
              <li key={`${p.de}-${p.para}`} className="flex items-center gap-3">
                <span className="flex-1">
                  <b>{p.de}</b> <span className="text-creme/60">manda pra</span> <b>{p.para}</b>
                </span>
                <button
                  onClick={() => navigator.clipboard?.writeText(reais(p.valor)).then(() => aviso('Valor copiado pro Pix 📋'))}
                  className="bg-dourado text-couro-escuro rounded-lg px-3 py-1.5 font-bold"
                  aria-label={`Copiar R$ ${reais(p.valor)}`}
                >
                  R$ {reais(p.valor)}
                </button>
              </li>
            ))}
          </ul>
        )}
        <a
          href={`https://wa.me/?text=${encodeURIComponent(resumo)}`}
          target="_blank"
          rel="noreferrer"
          className="bg-[#25D366] text-couro-escuro rounded-xl py-3 font-bold text-center"
        >
          Mandar resumo no grupo do WhatsApp
        </a>
      </section>

      <div className="flex flex-col gap-2 items-center">
        <button onClick={() => encerrar(!role.encerrado)} className="bg-couro-claro rounded-xl py-3 px-6 font-bold w-full">
          {role.encerrado ? 'Reabrir rolê' : 'Encerrar rolê (todo mundo acertou)'}
        </button>
        <button onClick={apagarRole} className="text-sm text-perigo underline underline-offset-4">Apagar rolê</button>
      </div>
    </div>
  )
}

// ---------- Lançar uma compra do rolê ----------
function LancarCompra({ role, onAnotar }: { role: Role; onAnotar: (g: Omit<GastoDoRole, 'id'>) => Promise<void> }) {
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [pagouId, setPagouId] = useState(role.pessoas[0]?.id ?? '')
  const [entre, setEntre] = useState<Set<string>>(new Set(role.pessoas.map(p => p.id))) // quem divide
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  // Gente nova no rolê já entra marcada pra dividir
  const [conhecidas, setConhecidas] = useState(role.pessoas.length)
  if (role.pessoas.length !== conhecidas) {
    setConhecidas(role.pessoas.length)
    setEntre(new Set([...entre, ...role.pessoas.slice(conhecidas).map(p => p.id)]))
  }

  const todos = entre.size === role.pessoas.length
  const numero = paraNumero(valor)

  function alternar(id: string) {
    const novo = new Set(entre)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    setEntre(novo)
  }

  async function lancar() {
    setErro('')
    if (!descricao.trim()) return setErro('O que foi comprado?')
    if (isNaN(numero) || numero <= 0) return setErro('Coloque o valor.')
    if (entre.size === 0) return setErro('Escolha quem divide essa compra.')
    setSalvando(true)
    try {
      // grava a lista de quem divide (assim quem chegar depois não entra nas compras antigas)
      await onAnotar({ descricao: descricao.trim(), valor: numero, pagouId, participantes: [...entre], data: hoje() })
      setDescricao('')
      setValor('')
      setEntre(new Set(role.pessoas.map(p => p.id)))
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        lancar()
      }}
      className="bg-couro rounded-3xl p-5 flex flex-col gap-3"
    >
      <h3 className="font-bold">Lançar compra 🛒</h3>
      <input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="O quê? (ex: Carne, Gelo, Uber)" maxLength={80} className={campo} />
      <div className="grid grid-cols-2 gap-3">
        <input value={valor} onChange={e => setValor(e.target.value)} placeholder="R$ 0,00" inputMode="decimal" className={campo} />
        <select value={pagouId} onChange={e => setPagouId(e.target.value)} className={campo} aria-label="Quem pagou">
          {role.pessoas.map(p => (
            <option key={p.id} value={p.id}>
              Pagou: {p.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="flex justify-between items-baseline">
        <span className="text-sm text-creme/80">Dividir entre</span>
        <button type="button" onClick={() => setEntre(todos ? new Set() : new Set(role.pessoas.map(p => p.id)))} className="text-xs text-dourado-claro underline underline-offset-4">
          {todos ? 'Desmarcar todos' : 'Todos'}
        </button>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Dividir entre">
        {role.pessoas.map(p => (
          <button
            key={p.id}
            type="button"
            role="checkbox"
            aria-checked={entre.has(p.id)}
            onClick={() => alternar(p.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-bold ${entre.has(p.id) ? 'bg-dourado text-couro-escuro' : 'bg-couro-claro text-creme/60 line-through'}`}
          >
            {p.nome}
          </button>
        ))}
      </div>
      {!isNaN(numero) && numero > 0 && entre.size > 0 && (
        <p className="text-sm text-dourado-claro -mt-1">
          R$ {reais(Math.floor((numero * 100) / entre.size) / 100)} pra cada um ({entre.size} {entre.size === 1 ? 'pessoa' : 'pessoas'})
        </p>
      )}
      {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
      <button disabled={salvando} className="botao-3d bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
        {salvando ? 'Lançando…' : 'Lançar compra'}
      </button>
    </form>
  )
}
