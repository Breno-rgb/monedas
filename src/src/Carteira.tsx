import { useCallback, useEffect, useRef, useState } from 'react'
import type { Carteira as TipoCarteira, Categoria, Gasto, NovoGasto, Tela, Usuario } from './lib/tipos'
import { dados, type Mudanca } from './lib/dados'
import { categoriaOutros, proximaCor } from './lib/categorias'
import { hoje, mesDe, mudarMes, nomeDoMes } from './lib/datas'
import { dividirEmParcelas } from './lib/parcelas'
import { tocar } from './lib/sons'
import {
  conviteGuardado, dadosAntigos, deveMostrarTutorial, esquecerDadosAntigos, guardarConvite, tutorialVisto,
} from './lib/aparelho'
import Menu from './componentes/Menu'
import Tutorial from './componentes/Tutorial'
import Inicio from './paginas/Inicio'
import Gastos, { type Compra } from './paginas/Gastos'
import Categorias from './paginas/Categorias'
import Conta from './paginas/Conta'

// A CARTEIRA é o "gerente" (o que antes era o App): guarda a memória,
// faz as ações e decide qual tela mostrar. Só aparece depois que a pessoa entrou.
//
// Toda ação faz duas coisas: muda a memória NA HORA (o app fica rápido)
// e manda pro banco. Se o banco recusar, recarrega do banco pra desfazer.

type Props = { usuario: Usuario; quemConvidou: string | null }

export default function Carteira({ usuario, quemConvidou }: Props) {
  // ---------- MEMÓRIA ----------
  const [carteira, setCarteira] = useState<TipoCarteira | null>(null)
  const [erro, setErro] = useState('')
  const [tela, setTela] = useState<Tela>('inicio')
  const [mes, setMes] = useState(mesDe(hoje()))
  const [tutorial, setTutorial] = useState(false)
  const [destaque, setDestaque] = useState<Tela | null>(null) // botão aceso no menu durante o tutorial
  const [aviso, setAviso] = useState('') // mensagem que aparece em cima e some sozinha
  const [convite, setConvite] = useState<string | null>(null) // código de convite esperando resposta

  // "ref" = memória que NÃO redesenha a tela. Serve pro tempo real ler a carteira atual.
  const atual = useRef<TipoCarteira | null>(null)
  useEffect(() => {
    atual.current = carteira
  }, [carteira])

  // ---------- CARREGAR ----------
  const recarregar = useCallback(async () => {
    try {
      setCarteira(await dados.abrirCarteira(usuario.nome))
      setErro('')
    } catch (falha) {
      setErro((falha as Error).message)
    }
  }, [usuario.nome])

  // Primeira vez: abre a carteira, traz gastos antigos, vê convite e tutorial
  useEffect(() => {
    let cancelado = false
    ;(async () => {
      try {
        let c = await dados.abrirCarteira(usuario.nome)
        if (cancelado) return
        if (c.gastos.length === 0) {
          const trazidos = await trazerGastosAntigos(c)
          if (trazidos > 0) {
            c = await dados.abrirCarteira(usuario.nome)
            mostrarAviso(`Trouxe ${trazidos} gastos deste aparelho pra sua conta 👛`)
          }
        }
        if (cancelado) return
        setCarteira(c)
        const codigo = conviteGuardado()
        if (codigo) setConvite(codigo)
        else if (deveMostrarTutorial(usuario.id, c.gastos.length === 0)) abrirTutorial()
      } catch (falha) {
        if (!cancelado) setErro((falha as Error).message)
      }
    })()
    return () => {
      cancelado = true
    }
  }, [usuario.id, usuario.nome])

  // ---------- TEMPO REAL: quando o seu par mexe, atualiza aqui ----------
  const ultimoSom = useRef(0)
  useEffect(() => {
    if (!carteira?.id) return
    let espera: ReturnType<typeof setTimeout>
    const parar = dados.ouvirCarteira(carteira.id, (m: Mudanca) => {
      const c = atual.current
      if (!c) return
      // DELETE chega de qualquer carteira: só liga se o id era desta
      if (m.tipo === 'DELETE' && m.tabela !== 'membros' && !c.gastos.some(g => g.id === m.id) && !c.categorias.some(k => k.id === m.id)) return

      if (m.tabela === 'gastos' && m.tipo === 'INSERT' && m.criadoPor && m.criadoPor !== usuario.id) {
        // parcelado chega como 12 avisos de uma vez: toca uma vez só
        if (Date.now() - ultimoSom.current > 1500) {
          ultimoSom.current = Date.now()
          tocar('aviso-parceiro')
          const quem = c.membros.find(x => x.usuarioId === m.criadoPor)?.nome || 'Seu par'
          mostrarAviso(`${quem} anotou: ${m.descricao ?? 'um gasto'}`)
        }
      }
      if (m.tabela === 'membros' && m.tipo === 'INSERT') {
        tocar('aviso-parceiro')
        mostrarAviso('Seu par entrou na carteira! 💑')
      }
      // Espera os avisos pararem de chegar e busca tudo de novo (uma vez só)
      clearTimeout(espera)
      espera = setTimeout(recarregar, 400)
    })
    return () => {
      clearTimeout(espera)
      parar()
    }
  }, [carteira?.id, usuario.id, recarregar])

  // ---------- AVISO que some sozinho ----------
  const relogioAviso = useRef<ReturnType<typeof setTimeout>>(undefined)
  function mostrarAviso(texto: string) {
    setAviso(texto)
    clearTimeout(relogioAviso.current)
    relogioAviso.current = setTimeout(() => setAviso(''), 3500)
  }

  // ---------- TUTORIAL ----------
  function abrirTutorial() {
    tocar('popup')
    setTutorial(true)
  }
  const mostrarPasso = useCallback((t: Tela | null) => {
    if (t) setTela(t)
    setDestaque(t)
  }, [])
  const fecharTutorial = useCallback(
    (irPara?: Tela) => {
      setTutorial(false)
      setDestaque(null)
      tutorialVisto(usuario.id)
      if (irPara) setTela(irPara)
    },
    [usuario.id],
  )

  // ---------- AÇÕES ----------
  function irPara(t: Tela) {
    if (t !== tela) tocar('trocar-tela')
    setTela(t)
  }

  function trocarMes(quanto: number) {
    tocar('trocar-tela')
    setMes(mudarMes(mes, quanto))
  }

  async function anotar(compra: Compra, vezes: number) {
    if (!carteira) return
    const novos: NovoGasto[] =
      vezes > 1
        ? dividirEmParcelas({ ...compra, total: compra.valor }, vezes, crypto.randomUUID())
        : [{ ...compra, grupo: null, parcela: null, parcelas: null }]

    // Antes de salvar: esse gasto vai fazer a categoria passar do limite no mês?
    const categoria = carteira.categorias.find(c => c.id === compra.categoriaId)
    const jaGasto = carteira.gastos
      .filter(g => g.categoriaId === compra.categoriaId && mesDe(g.data) === mesDe(compra.data))
      .reduce((soma, g) => soma + g.valor, 0)
    const estourou = !!categoria && jaGasto <= categoria.limite && jaGasto + novos[0].valor > categoria.limite

    const criados = await dados.anotar(carteira.id, novos) // se der erro, o Gastos mostra
    const ids = new Set(criados.map(g => g.id))
    setCarteira(c => (c ? { ...c, gastos: [...c.gastos.filter(g => !ids.has(g.id)), ...criados] } : c))

    tocar(estourou ? 'alerta' : 'anotar')
    if (estourou) mostrarAviso(`${categoria!.nome} passou do limite do mês 🚨`)
    else if (vezes > 1) mostrarAviso(`${vezes} parcelas anotadas, até ${nomeDoMes(mesDe(novos[vezes - 1].data)).toLowerCase()}`)
  }

  async function apagar(gasto: Gasto, todasAsParcelas: boolean) {
    if (!carteira) return
    const ids = todasAsParcelas ? carteira.gastos.filter(g => g.grupo === gasto.grupo).map(g => g.id) : [gasto.id]
    tocar('apagar')
    setCarteira({ ...carteira, gastos: carteira.gastos.filter(g => !ids.includes(g.id)) })
    try {
      await dados.apagarGastos(ids)
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  async function mudarLimite(id: string, limite: number) {
    if (!carteira) return
    setCarteira({ ...carteira, categorias: carteira.categorias.map(c => (c.id === id ? { ...c, limite } : c)) })
    try {
      await dados.mudarLimite(id, limite)
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  async function criarCategoria(nome: string, limite: number) {
    if (!carteira) return
    try {
      const nova = await dados.criarCategoria(carteira.id, { nome, limite, cor: proximaCor(carteira.categorias) })
      tocar('anotar')
      setCarteira(c => (c ? { ...c, categorias: antesDeOutros(c.categorias, nova) } : c))
    } catch (falha) {
      mostrarAviso((falha as Error).message)
    }
  }

  async function apagarCategoria(id: string) {
    if (!carteira) return
    if (!window.confirm('Apagar esta categoria? Os gastos dela vão para "Outros".')) return
    const outros = categoriaOutros(carteira.categorias)
    tocar('apagar')
    setCarteira({
      ...carteira,
      categorias: carteira.categorias.filter(c => c.id !== id),
      gastos: carteira.gastos.map(g => (g.categoriaId === id ? { ...g, categoriaId: outros.id } : g)),
    })
    try {
      await dados.apagarCategoria(id, outros.id)
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  async function aceitarConvite(aceitou: boolean) {
    const codigo = convite
    setConvite(null)
    guardarConvite(null)
    if (aceitou && codigo) {
      try {
        await dados.aceitarConvite(codigo, usuario.nome)
        await recarregar()
        tocar('aviso-parceiro')
        mostrarAviso('Pronto! Agora vocês dividem a carteira 💑')
      } catch (falha) {
        mostrarAviso((falha as Error).message)
      }
    }
    if (deveMostrarTutorial(usuario.id, (carteira?.gastos.length ?? 0) === 0)) abrirTutorial()
  }

  async function sairDaCarteira() {
    if (!carteira) return
    if (!window.confirm('Sair da carteira compartilhada? Você volta pra sua carteira de antes.')) return
    try {
      await dados.sairDaCarteira(carteira.id)
      tocar('apagar')
      await recarregar()
      setTela('inicio')
      mostrarAviso('Você voltou pra sua carteira.')
    } catch (falha) {
      mostrarAviso((falha as Error).message)
    }
  }

  // ---------- TELA ----------
  if (!carteira) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        {erro ? (
          <>
            <p className="text-perigo font-bold">{erro}</p>
            <button onClick={() => window.location.reload()} className="bg-roxo rounded-xl px-5 py-3 font-bold">Tentar de novo</button>
            <button onClick={() => dados.sair()} className="text-creme/60 underline underline-offset-4">Sair da conta</button>
          </>
        ) : (
          <p className="text-creme/70 animate-pulse">Abrindo a carteira… 👛</p>
        )}
      </div>
    )
  }

  const gastosDoMes = carteira.gastos.filter(g => mesDe(g.data) === mes)
  const ehMesAtual = mes === mesDe(hoje())
  const par = carteira.membros.find(m => m.usuarioId !== usuario.id)

  return (
    <div className="min-h-screen pb-28">
      <header className="max-w-md mx-auto px-4 pt-6 pb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">
            Mone<span className="text-dourado">das</span>
          </h1>
          <span className="text-xs text-creme/50">{par ? `você + ${par.nome || 'seu par'} 💑` : 'sua carteira'}</span>
        </div>
        {/* Seletor de mês: ‹ Dezembro de 2026 › */}
        <div className="flex items-center justify-between mt-4 bg-couro rounded-2xl px-2 py-2">
          <button onClick={() => trocarMes(-1)} className="px-3 text-xl text-dourado" aria-label="Mês anterior">‹</button>
          <span className="font-bold">{nomeDoMes(mes)}</span>
          <button onClick={() => trocarMes(1)} className="px-3 text-xl text-dourado" aria-label="Próximo mês">›</button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4">
        {tela === 'inicio' && <Inicio gastosDoMes={gastosDoMes} categorias={carteira.categorias} ehMesAtual={ehMesAtual} irPara={irPara} />}
        {tela === 'gastos' && (
          <Gastos
            gastosDoMes={gastosDoMes}
            categorias={carteira.categorias}
            membros={carteira.membros}
            meuId={usuario.id}
            onAnotar={anotar}
            onApagar={apagar}
          />
        )}
        {tela === 'categorias' && (
          <Categorias
            gastosDoMes={gastosDoMes}
            categorias={carteira.categorias}
            onMudarLimite={mudarLimite}
            onAdicionar={criarCategoria}
            onApagar={apagarCategoria}
          />
        )}
        {tela === 'conta' && (
          <Conta
            usuario={usuario}
            membros={carteira.membros}
            onCriarConvite={() => dados.criarConvite(carteira.id)}
            onSairDaCarteira={sairDaCarteira}
            onVerTutorial={abrirTutorial}
            onSair={() => dados.sair()}
          />
        )}
      </main>

      <Menu tela={tela} irPara={irPara} destaque={destaque} />

      {/* Aviso que some sozinho */}
      {aviso && (
        <div role="status" className="entra-de-cima fixed top-4 inset-x-4 z-50 max-w-md mx-auto bg-dourado text-couro-escuro font-bold rounded-2xl px-4 py-3 shadow-xl text-center">
          {aviso}
        </div>
      )}

      {/* Convite que chegou pelo link */}
      {convite && (
        <div className="fixed inset-0 z-40 bg-black/55 flex items-end justify-center p-4 pb-28">
          <div role="dialog" aria-modal="true" className="entra-de-baixo w-full max-w-md bg-couro border-2 border-dourado rounded-3xl p-5 flex flex-col gap-3">
            <h2 className="text-xl font-extrabold">Dividir a carteira com {quemConvidou ?? 'seu par'}? 💑</h2>
            <p className="text-creme/85">
              Vocês vão ver e anotar os mesmos gastos, ao mesmo tempo. Sua carteira de agora fica guardada: se um dia sair, você volta pra ela.
            </p>
            <button onClick={() => aceitarConvite(true)} className="bg-roxo rounded-xl py-3 font-bold">Entrar na carteira</button>
            <button onClick={() => aceitarConvite(false)} className="text-creme/60 underline underline-offset-4">Agora não</button>
          </div>
        </div>
      )}

      {tutorial && <Tutorial aoMostrar={mostrarPasso} aoFechar={fecharTutorial} />}
    </div>
  )
}

// Categoria nova entra antes de "Outros" (que fica sempre por último)
function antesDeOutros(categorias: Categoria[], nova: Categoria) {
  const semOutros = categorias.filter(c => !c.fixa)
  return [...semOutros, nova, ...categorias.filter(c => c.fixa)]
}

// Leva os gastos da versão antiga (que ficavam só no celular) pro banco.
// Devolve quantos gastos levou.
async function trazerGastosAntigos(carteira: TipoCarteira) {
  const antigos = dadosAntigos()
  if (!antigos) return 0
  const categorias = [...carteira.categorias]
  const acharCategoria = (nome: string) => categorias.find(c => c.nome.toLowerCase() === nome.toLowerCase())

  // Categorias que a pessoa criou na versão antiga: cria de novo aqui
  for (const nome of new Set(antigos.gastos.map(g => g.categoria))) {
    if (acharCategoria(nome)) continue
    const velha = antigos.categorias.find(c => c.nome === nome)
    categorias.push(
      await dados.criarCategoria(carteira.id, { nome, limite: velha?.limite ?? 0, cor: velha?.cor ?? proximaCor(categorias) }),
    )
  }

  const outros = categoriaOutros(categorias)
  await dados.anotar(
    carteira.id,
    antigos.gastos.map(g => ({
      descricao: g.descricao,
      valor: g.valor,
      data: g.data,
      categoriaId: (acharCategoria(g.categoria) ?? outros).id,
      grupo: null,
      parcela: null,
      parcelas: null,
    })),
  )
  esquecerDadosAntigos()
  return antigos.gastos.length
}
