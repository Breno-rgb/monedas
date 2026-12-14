import { useCallback, useEffect, useRef, useState } from 'react'
import type { Carteira as TipoCarteira, Categoria, Gasto, MudancaGasto, NovaEntrada, NovoGasto, Tela, Usuario } from './lib/tipos'
import { dados, type Mudanca } from './lib/dados'
import { categoriaOutros, proximaCor } from './lib/categorias'
import { hoje, mesDe, mesesEntre, mudarMes, nomeDoMes, somarMeses } from './lib/datas'
import { dividirEmParcelas } from './lib/parcelas'
import { contasDoMes, contasEmAberto, entradasDoMes, gastosDoMes as doMes, resumoDoMes, totalGuardado, type EntradaNoMes, type GastoNoMes } from './lib/saldo'
import { lancamentosDoMes, type ItemMover } from './lib/mover'
import { reais } from './lib/dinheiro'
import { tocar } from './lib/sons'
import {
  conviteGuardado, dadosAntigos, deveMostrarTutorial, esquecerDadosAntigos, guardarConvite, tutorialVisto,
} from './lib/aparelho'
import Menu from './componentes/Menu'
import Tutorial from './componentes/Tutorial'
import FechamentoDoMes from './componentes/FechamentoDoMes'
import Editar, { type Alcance, type Campos, type TipoAtual } from './componentes/Editar'
import { Neve } from './componentes/Natal'
import { ehNatal } from './lib/natal'
import Inicio from './paginas/Inicio'
import Gastos, { type Compra } from './paginas/Gastos'
import Entradas from './paginas/Entradas'
import Categorias from './paginas/Categorias'
import Conta from './paginas/Conta'
import Roles from './paginas/Roles'

// A CARTEIRA é o "gerente" (o que antes era o App): guarda a memória,
// faz as ações e decide qual tela mostrar. Só aparece depois que a pessoa entrou.
//
// Toda ação faz duas coisas: muda a memória NA HORA (o app fica rápido)
// e manda pro banco. Se o banco recusar, recarrega do banco pra desfazer.

type Props = { usuario: Usuario; quemConvidou: string | null; recado: string | null }

export default function Carteira({ usuario, quemConvidou, recado }: Props) {
  // ---------- MEMÓRIA ----------
  const [carteira, setCarteira] = useState<TipoCarteira | null>(null)
  const [erro, setErro] = useState('')
  const [tela, setTela] = useState<Tela>('inicio')
  const [mes, setMes] = useState(mesDe(hoje()))
  const [tutorial, setTutorial] = useState(false)
  const [destaque, setDestaque] = useState<Tela | null>(null) // botão aceso no menu durante o tutorial
  const [aviso, setAviso] = useState('') // mensagem que aparece em cima e some sozinha
  const [desfazer, setDesfazer] = useState<(() => Promise<void>) | null>(null) // botão "Desfazer" do aviso
  const [convite, setConvite] = useState<string | null>(null) // código de convite esperando resposta
  const [fechamentoAdiado, setFechamentoAdiado] = useState(false) // apertou "Depois" no pop-up de fim de mês
  // O que está aberto na janela de editar (um gasto ou uma entrada)
  const [editando, setEditando] = useState<{ gasto: GastoNoMes } | { entrada: EntradaNoMes } | null>(null)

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
        if (recado) mostrarAviso(recado) // ex: "Conta confirmada!"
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
  }, [usuario.id, usuario.nome, recado])

  // ---------- TEMPO REAL: quando o seu par mexe, atualiza aqui ----------
  const ultimoSom = useRef(0)
  useEffect(() => {
    if (!carteira?.id) return
    let espera: ReturnType<typeof setTimeout>
    const parar = dados.ouvirCarteira(carteira.id, (m: Mudanca) => {
      const c = atual.current
      if (!c) return
      // DELETE chega de qualquer carteira: só liga se o id era desta
      const conheco = (id?: string) => [...c.gastos, ...c.entradas, ...c.categorias].some(x => x.id === id)
      if (m.tipo === 'DELETE' && m.tabela !== 'membros' && !conheco(m.id)) return

      if ((m.tabela === 'gastos' || m.tabela === 'entradas') && m.tipo === 'INSERT' && m.criadoPor && m.criadoPor !== usuario.id) {
        // parcelado chega como 12 avisos de uma vez: toca uma vez só
        if (Date.now() - ultimoSom.current > 1500) {
          ultimoSom.current = Date.now()
          tocar('aviso-parceiro')
          const quem = c.membros.find(x => x.usuarioId === m.criadoPor)?.nome || 'Seu par'
          mostrarAviso(`${quem} anotou ${m.tabela === 'entradas' ? 'uma entrada' : 'um gasto'}: ${m.descricao ?? ''}`)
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
  // desfazer (opcional): mostra o botão "Desfazer" e o aviso fica mais tempo na tela
  function mostrarAviso(texto: string, acaoDesfazer?: () => Promise<void>) {
    setAviso(texto)
    setDesfazer(() => acaoDesfazer ?? null)
    clearTimeout(relogioAviso.current)
    relogioAviso.current = setTimeout(() => {
      setAviso('')
      setDesfazer(null)
    }, acaoDesfazer ? 8000 : 3500)
  }

  async function clicouDesfazer() {
    const acao = desfazer
    setAviso('')
    setDesfazer(null)
    if (!acao) return
    try {
      await acao()
      tocar('anotar')
      await recarregar()
      mostrarAviso('Desfeito ✓')
    } catch (falha) {
      mostrarAviso((falha as Error).message)
    }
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

  // Cria o(s) gasto(s) de uma compra: categoria nova (se tiver), à vista / parcelado / fixo.
  // Usado ao anotar e ao trocar o tipo de um gasto na edição.
  async function criarGastos(compra: Compra, vezes: number) {
    if (!carteira) throw new Error('Carteira não carregada.')
    // 1. Categoria nova, criada ali no formulário? Cria primeiro (se já existir com esse nome, usa ela)
    let categoriaId = compra.categoriaId
    if (compra.novaCategoria) {
      const nome = compra.novaCategoria
      const existente = carteira.categorias.find(c => c.nome.toLowerCase() === nome.toLowerCase())
      if (existente) categoriaId = existente.id
      else {
        const nova = await dados.criarCategoria(carteira.id, { nome, limite: 0, cor: proximaCor(carteira.categorias) })
        setCarteira(c => (c ? { ...c, categorias: antesDeOutros(c.categorias, nova) } : c))
        categoriaId = nova.id
      }
    }
    // 1b. A categoria não tinha dia de vencimento: salva o dia que a pessoa escolheu
    if (compra.venceCategoria) await salvarVencimento(categoriaId, compra.venceCategoria)
    // 2. À vista = 1 gasto; parcelado = 1 gasto por mês.
    // Parcelado que começa depois ("1ª parcela em abril"): empurra a data pro mês escolhido
    const data = vezes > 1 && compra.aPartirDe ? somarMeses(compra.data, mesesEntre(mesDe(compra.data), compra.aPartirDe)) : compra.data
    const base = { descricao: compra.descricao, valor: compra.valor, categoriaId, data, fixo: compra.fixo, venceDia: null }
    const novos: NovoGasto[] =
      vezes > 1
        ? dividirEmParcelas({ ...base, total: base.valor }, vezes, crypto.randomUUID())
        : [{ ...base, grupo: null, parcela: null, parcelas: null }]
    // 3. Salva e põe na memória
    const criados = await dados.anotar(carteira.id, novos)
    const ids = new Set(criados.map(g => g.id))
    setCarteira(c => (c ? { ...c, gastos: [...c.gastos.filter(g => !ids.has(g.id)), ...criados] } : c))
    return { criados, categoriaId }
  }

  // Devolve o id da categoria usada (pra tela deixar ela escolhida no próximo gasto)
  async function anotar(compra: Compra, vezes: number): Promise<string> {
    if (!carteira) return compra.categoriaId
    // Antes de salvar: esse gasto vai fazer o dinheiro do mês acabar?
    const antes = resumoDoMes(carteira.entradas, carteira.gastos, carteira.fechamentos, mesDe(compra.data))
    const primeiraParcela = vezes > 1 ? Math.floor((compra.valor * 100) / vezes) / 100 : compra.valor
    const acabou = antes.comecou && antes.saldo >= 0 && antes.saldo - primeiraParcela < 0

    const { criados, categoriaId } = await criarGastos(compra, vezes) // se der erro, o Gastos mostra

    tocar(acabou ? 'alerta' : 'anotar')
    if (acabou) mostrarAviso('Esse gasto passou do dinheiro que entrou 🚨')
    else if (compra.fixo) mostrarAviso(`${compra.descricao} vai entrar sozinho todo mês 🔁`)
    else if (vezes > 1) mostrarAviso(`${vezes} parcelas anotadas, até ${nomeDoMes(mesDe(criados[criados.length - 1].data)).toLowerCase()}`)
    return categoriaId
  }

  // Trocar o TIPO de um gasto já lançado (uma vez ↔ parcelado ↔ todo mês):
  // cria do jeito novo e apaga o antigo. Tem "Desfazer".
  async function converterGasto(g: GastoNoMes, campos: Campos) {
    if (!carteira || !campos.conversao) return
    const { tipo, vezes, aPartirDe } = campos.conversao
    const removidos = g.grupo ? carteira.gastos.filter(x => x.grupo === g.grupo) : [carteira.gastos.find(x => x.id === g.id) ?? g]
    const { criados } = await criarGastos(
      {
        descricao: campos.descricao, valor: campos.valor, categoriaId: campos.categoriaId ?? g.categoriaId, data: campos.data,
        fixo: tipo === 'fixo', venceCategoria: campos.venceCategoria ?? null, aPartirDe: tipo === 'parcelado' ? aPartirDe : undefined,
      },
      tipo === 'parcelado' ? vezes : 1,
    )
    await dados.apagarGastos(removidos.map(r => r.id))
    await recarregar()
    tocar('anotar')
    const texto = tipo === 'fixo' ? 'agora é de todo mês 🔁' : tipo === 'parcelado' ? `agora é ${vezes}x` : 'agora é uma vez só'
    mostrarAviso(`${campos.descricao} ${texto}`, async () => {
      await dados.apagarGastos(criados.map(c => c.id))
      await recolocarGastos(removidos)
    })
  }

  // Apagar um gasto. todos = true: todas as parcelas / o fixo de TODOS os meses.
  // todos = false: só esta parcela / fixo só a partir deste mês (os meses de antes ficam).
  // Sempre aparece "Desfazer" no aviso, por alguns segundos.
  async function apagar(gasto: GastoNoMes, todos: boolean) {
    if (!carteira) return
    tocar('apagar')
    const original = carteira.gastos.find(g => g.id === gasto.id) ?? gasto
    try {
      if (gasto.fixo && !todos) {
        if (mesDe(original.data) < mes) {
          // Começou antes: para neste mês
          setCarteira({ ...carteira, gastos: carteira.gastos.map(g => (g.id === gasto.id ? { ...g, paraEm: mes } : g)) })
          await dados.pararGasto(gasto.id, mes)
        } else {
          // Este é o 1º mês dele: tira só deste mês = passa a começar no mês seguinte
          await dados.editarGastos([gasto.id], { data: somarMeses(original.data, 1) })
          await dados.marcarPago(gasto.id, original.pagoEm.filter(m => m !== mes))
          await recarregar()
        }
        const nomeMes = nomeDoMes(mes).split(' ')[0].toLowerCase()
        mostrarAviso(mesDe(original.data) < mes ? `${gasto.descricao} parou a partir de ${nomeMes}` : `${gasto.descricao} saiu de ${nomeMes}`, async () => {
          await dados.editarGastos([gasto.id], { data: original.data })
          await dados.pararGasto(gasto.id, original.paraEm)
          await dados.marcarPago(gasto.id, original.pagoEm)
        })
        return
      }
      const removidos = todos && gasto.grupo ? carteira.gastos.filter(g => g.grupo === gasto.grupo) : [original]
      const ids = removidos.map(g => g.id)
      setCarteira({ ...carteira, gastos: carteira.gastos.filter(g => !ids.includes(g.id)) })
      await dados.apagarGastos(ids)
      mostrarAviso(removidos.length > 1 ? `${removidos.length} parcelas apagadas` : `${gasto.descricao} apagado`, () => recolocarGastos(removidos))
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  // "Desfazer" de um apagar: anota de novo, igualzinho (com os ✓ e o mês em que parava)
  async function recolocarGastos(removidos: Gasto[]) {
    if (!carteira) return
    const criados = await dados.anotar(
      carteira.id,
      removidos.map(g => ({
        descricao: g.descricao, valor: g.valor, categoriaId: g.categoriaId, data: g.data, fixo: g.fixo,
        venceDia: g.venceDia, grupo: g.grupo, parcela: g.parcela, parcelas: g.parcelas,
      })),
    )
    await Promise.all(
      criados.map((novo, i) => {
        const velho = removidos.find(r => r.data === novo.data && r.descricao === novo.descricao && r.parcela === novo.parcela) ?? removidos[i]
        return Promise.all([
          velho.pagoEm.length ? dados.marcarPago(novo.id, velho.pagoEm) : null,
          velho.paraEm ? dados.pararGasto(novo.id, velho.paraEm) : null,
        ])
      }),
    )
  }

  async function anotarEntrada(nova: NovaEntrada) {
    if (!carteira) return
    const criada = await dados.anotarEntrada(carteira.id, nova) // se der erro, a tela Entradas mostra
    setCarteira(c => (c ? { ...c, entradas: [...c.entradas.filter(e => e.id !== criada.id), criada] } : c))
    tocar('anotar')
    if (nova.fixa) mostrarAviso(`${nova.descricao} vai entrar sozinha todo mês 🔁`)
  }

  // Entrada: deTodosOsMeses = false → fixa sai só deste mês em diante (os de antes ficam)
  async function apagarEntrada(entrada: EntradaNoMes, deTodosOsMeses: boolean) {
    if (!carteira) return
    tocar('apagar')
    const original = carteira.entradas.find(e => e.id === entrada.id) ?? entrada
    try {
      if (entrada.fixa && !deTodosOsMeses) {
        if (mesDe(original.data) < mes) {
          setCarteira({ ...carteira, entradas: carteira.entradas.map(e => (e.id === entrada.id ? { ...e, paraEm: mes } : e)) })
          await dados.pararEntrada(entrada.id, mes)
        } else {
          await dados.editarEntrada(entrada.id, { data: somarMeses(original.data, 1) }) // 1º mês: passa a começar no seguinte
          await recarregar()
        }
        const nomeMes = nomeDoMes(mes).split(' ')[0].toLowerCase()
        mostrarAviso(mesDe(original.data) < mes ? `${entrada.descricao} parou a partir de ${nomeMes}` : `${entrada.descricao} saiu de ${nomeMes}`, async () => {
          await dados.editarEntrada(entrada.id, { data: original.data })
          await dados.pararEntrada(entrada.id, original.paraEm)
        })
        return
      }
      setCarteira({ ...carteira, entradas: carteira.entradas.filter(e => e.id !== entrada.id) })
      await dados.apagarEntrada(entrada.id)
      mostrarAviso(`${entrada.descricao} apagada`, async () => {
        const nova = await dados.anotarEntrada(carteira.id, { descricao: original.descricao, valor: original.valor, data: original.data, fixa: original.fixa })
        if (original.paraEm) await dados.pararEntrada(nova.id, original.paraEm)
      })
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  // Resposta do pop-up de fim de mês
  async function fecharMes(mesQueFechou: string, guardado: number) {
    if (!carteira) return
    tocar(guardado > 0 ? 'anotar' : 'popup')
    setCarteira({ ...carteira, fechamentos: [...carteira.fechamentos.filter(f => f.mes !== mesQueFechou), { mes: mesQueFechou, guardado }] })
    if (guardado > 0) mostrarAviso(`🐷 R$ ${reais(guardado)} guardados!`)
    try {
      await dados.fecharMes(carteira.id, mesQueFechou, guardado)
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  // "Esqueci de anotar algo": abre o mês passado na tela certa. O pop-up volta quando voltar pro mês atual.
  function conferirMesPassado(t: Tela) {
    tocar('trocar-tela')
    setMes(mudarMes(mesDe(hoje()), -1))
    setTela(t)
  }

  // ---------- EDITAR ----------
  async function editarGasto(g: GastoNoMes, campos: Campos, alcance: Alcance) {
    if (!carteira) return
    if (campos.conversao) return converterGasto(g, campos) // mudou o tipo: outro caminho
    if (campos.venceCategoria && campos.categoriaId) await salvarVencimento(campos.categoriaId, campos.venceCategoria)
    const mudanca: MudancaGasto = { descricao: campos.descricao, valor: campos.valor, categoriaId: campos.categoriaId }
    if (g.fixo && alcance === 'este' && mesDe(g.data) < mes) {
      // Fixo "daqui pra frente" (o aluguel aumentou): o antigo para neste mês e nasce um novo com as mudanças.
      // Assim os meses de antes continuam com o valor antigo.
      await dados.pararGasto(g.id, mes)
      const [novo] = await dados.anotar(carteira.id, [
        { ...mudanca, descricao: campos.descricao, valor: campos.valor, categoriaId: campos.categoriaId ?? g.categoriaId,
          venceDia: null, data: g.dataNoMes, fixo: true, grupo: null, parcela: null, parcelas: null },
      ])
      const pagos = g.pagoEm.filter(m => m >= mes) // os ✓ daqui pra frente vão pro novo
      if (pagos.length) await dados.marcarPago(novo.id, pagos)
    } else {
      const todasAsParcelas = !!g.grupo && alcance === 'todos'
      const ids = todasAsParcelas ? carteira.gastos.filter(x => x.grupo === g.grupo).map(x => x.id) : [g.id]
      if (!g.fixo && !todasAsParcelas) mudanca.data = campos.data // a data só muda num gasto sozinho
      await dados.editarGastos(ids, mudanca)
    }
    tocar('anotar')
    await recarregar()
  }

  async function editarEntrada(e: EntradaNoMes, campos: Campos, alcance: Alcance) {
    if (!carteira) return
    if (e.fixa && alcance === 'este' && mesDe(e.data) < mes) {
      // Salário mudou "daqui pra frente": a antiga para e nasce uma nova
      await dados.pararEntrada(e.id, mes)
      await dados.anotarEntrada(carteira.id, { descricao: campos.descricao, valor: campos.valor, data: e.dataNoMes, fixa: true })
    } else {
      await dados.editarEntrada(e.id, { descricao: campos.descricao, valor: campos.valor, ...(e.fixa ? {} : { data: campos.data }) })
    }
    tocar('anotar')
    await recarregar()
  }

  // ✓ de pago. mesAlvo = o mês da conta (num fixo, cada mês tem o seu ✓)
  async function marcarPago(contas: Gasto[], pago: boolean, mesAlvo = mes) {
    if (!carteira || contas.length === 0) return
    tocar(pago ? 'anotar' : 'popup')
    const novos = new Map(
      contas.map(g => [g.id, pago ? [...new Set([...g.pagoEm, mesAlvo])] : g.pagoEm.filter(m => m !== mesAlvo)]),
    )
    setCarteira(c => (c ? { ...c, gastos: c.gastos.map(x => (novos.has(x.id) ? { ...x, pagoEm: novos.get(x.id)! } : x)) } : c))
    try {
      await Promise.all([...novos].map(([id, pagoEm]) => dados.marcarPago(id, pagoEm)))
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  // Dia de vencimento da categoria (o único vencimento que existe: não tem mais em cada gasto)
  async function salvarVencimento(id: string, venceDia: number) {
    setCarteira(c => (c ? { ...c, categorias: c.categorias.map(k => (k.id === id ? { ...k, venceDia, mesSeguinte: false } : k)) } : c))
    await dados.vencimentoDaCategoria(id, venceDia, false)
  }

  async function vencimentoDaCategoria(id: string, venceDia: number) {
    tocar('anotar')
    try {
      await salvarVencimento(id, venceDia)
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  async function renomearCategoria(id: string, nome: string) {
    if (!carteira) return
    setCarteira({ ...carteira, categorias: carteira.categorias.map(c => (c.id === id ? { ...c, nome } : c)) })
    try {
      await dados.renomearCategoria(id, nome)
    } catch (falha) {
      mostrarAviso((falha as Error).message)
      recarregar()
    }
  }

  // "Lançamos no mês errado": move os lançamentos escolhidos
  async function moverMes(meses: number, itens: ItemMover[]) {
    if (!carteira || itens.length === 0) return
    const gastoIds = itens.flatMap(i => i.gastoIds)
    const entradaIds = itens.flatMap(i => i.entradaIds)
    try {
      await dados.moverMeses(gastoIds, entradaIds, meses)
      await recarregar()
      const destino = mudarMes(mes, meses)
      setMes(destino)
      tocar('trocar-tela')
      mostrarAviso(`${itens.length} ${itens.length === 1 ? 'lançamento movido' : 'lançamentos movidos'} pra ${nomeDoMes(destino).split(' ')[0].toLowerCase()} 📦`, async () => {
        await dados.moverMeses(gastoIds, entradaIds, -meses)
        setMes(mudarMes(destino, -meses))
      })
    } catch (falha) {
      mostrarAviso((falha as Error).message)
    }
  }

  async function apagarCategoria(id: string, moverPara: string) {
    if (!carteira) return
    tocar('apagar')
    setCarteira({
      ...carteira,
      categorias: carteira.categorias.filter(c => c.id !== id),
      gastos: carteira.gastos.map(g => (g.categoriaId === id ? { ...g, categoriaId: moverPara } : g)),
    })
    try {
      await dados.apagarCategoria(id, moverPara)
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

  const gastosDoMes = doMes(carteira.gastos, mes) // inclui os fixos (aluguel...) que caem neste mês
  const ehMesAtual = mes === mesDe(hoje())
  const resumo = resumoDoMes(carteira.entradas, carteira.gastos, carteira.fechamentos, mes)

  // Pop-up de fim de mês: estamos no mês atual, o mês passado sobrou/faltou dinheiro e ninguém respondeu ainda
  const mesPassado = mudarMes(mesDe(hoje()), -1)
  const fimDoMesPassado = resumoDoMes(carteira.entradas, carteira.gastos, carteira.fechamentos, mesPassado)
  const perguntarFechamento =
    ehMesAtual && !tutorial && !convite && !fechamentoAdiado && fimDoMesPassado.comecou &&
    Math.abs(fimDoMesPassado.saldo) >= 0.01 && !carteira.fechamentos.some(f => f.mes === mesPassado)
  const par = carteira.membros.find(m => m.usuarioId !== usuario.id)
  const natal = ehNatal()

  return (
    <div className="min-h-screen pb-28">
      <header className="cabecalho mb-5">
        <div className="max-w-md mx-auto px-4 pb-4 pt-[calc(1.25rem+env(safe-area-inset-top))]">
          {/* Linha de cima: carteira + nome do app e quem usa */}
          <div className="flex items-center gap-3">
            <img src="/icone.svg" alt="" className="w-11 h-11 drop-shadow" />
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-extrabold leading-none">
                Mone<span className="text-dourado">das</span>
              </h1>
              <p className="text-xs text-creme/60 mt-1 truncate">
                {saudacao()}, {usuario.nome.split(' ')[0]} {natal ? '🎄' : '👋'}
              </p>
            </div>
            <span className="text-xs bg-couro-escuro/70 border border-dourado/40 rounded-full px-3 py-1 text-creme/80 shrink-0">
              {par ? `você + ${par.nome.split(' ')[0] || 'seu par'} 💑` : 'sua carteira'}
            </span>
          </div>
          {/* Seletor de mês: uma alça de couro com botões de pressão (no rolê não precisa) */}
          <div className={`${tela === 'roles' ? 'hidden' : 'flex'} items-center justify-between mt-4 bg-couro rounded-full px-1.5 py-1.5 border border-dourado/30`}>
            <button onClick={() => trocarMes(-1)} className="pressao" aria-label="Mês anterior">‹</button>
            <span className="font-bold text-lg">{nomeDoMes(mes)}</span>
            <button onClick={() => trocarMes(1)} className="pressao" aria-label="Próximo mês">›</button>
          </div>
        </div>
      </header>

      {natal && <Neve />}

      <main className="max-w-md mx-auto px-4">
        {tela === 'inicio' && (
          <Inicio
            natal={natal}
            resumo={resumo}
            gastosDoMes={gastosDoMes}
            categorias={carteira.categorias}
            ehMesAtual={ehMesAtual}
            guardado={totalGuardado(carteira.fechamentos)}
            irPara={irPara}
            mes={mes}
            contas={contasDoMes(carteira.gastos, carteira.categorias, mes)}
            onMarcarPago={(conta, pago) => marcarPago(conta.gastos, pago, conta.mesPagamento)}
          />
        )}
        {tela === 'entradas' && (
          <Entradas
            entradasDoMes={entradasDoMes(carteira.entradas, mes)}
            mes={mes}
            membros={carteira.membros}
            meuId={usuario.id}
            onAnotar={anotarEntrada}
            onApagar={apagarEntrada}
            onEditar={entrada => setEditando({ entrada })}
          />
        )}
        {tela === 'gastos' && (
          <Gastos
            gastosDoMes={gastosDoMes}
            mes={mes}
            categorias={carteira.categorias}
            membros={carteira.membros}
            meuId={usuario.id}
            onAnotar={anotar}
            onApagar={apagar}
            onEditar={gasto => setEditando({ gasto })}
            itensMover={lancamentosDoMes(carteira, mes)}
            onMover={moverMes}
          />
        )}
        {tela === 'categorias' && (
          <Categorias gastosDoMes={gastosDoMes} categorias={carteira.categorias} onApagar={apagarCategoria} onRenomear={renomearCategoria} onVencimento={vencimentoDaCategoria} />
        )}
        {tela === 'conta' && (
          <Conta
            usuario={usuario}
            membros={carteira.membros}
            onCriarConvite={() => dados.criarConvite(carteira.id)}
            onSairDaCarteira={sairDaCarteira}
            onVerTutorial={abrirTutorial}
            onSair={() => dados.sair()}
            onAbrirRoles={() => irPara('roles')}
          />
        )}
        {tela === 'roles' && (
          <Roles carteiraId={carteira.id} meuNome={usuario.nome} aviso={mostrarAviso} onVoltar={() => irPara('conta')} />
        )}
      </main>

      <Menu tela={tela} irPara={irPara} destaque={destaque} natal={natal} />

      {/* Aviso que some sozinho */}
      {aviso && (
        <div role="status" className="entra-de-cima fixed top-4 inset-x-4 z-50 max-w-md mx-auto bg-dourado text-couro-escuro font-bold rounded-2xl px-4 py-3 shadow-xl flex items-center gap-3">
          <span className="flex-1 text-center">{aviso}</span>
          {desfazer && (
            <button onClick={clicouDesfazer} className="bg-couro-escuro text-dourado-claro rounded-xl px-3 py-1.5 shrink-0">
              Desfazer
            </button>
          )}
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

      {perguntarFechamento && (
        <FechamentoDoMes
          mes={mesPassado}
          saldo={fimDoMesPassado.saldo}
          onDecidir={guardado => fecharMes(mesPassado, guardado)}
          onConferir={conferirMesPassado}
          onDepois={() => setFechamentoAdiado(true)}
          contasAbertas={contasEmAberto(carteira.gastos, carteira.categorias, mesPassado)}
          onPagarTodas={() => marcarPago(contasEmAberto(carteira.gastos, carteira.categorias, mesPassado).flatMap(c => c.gastos), true, mesPassado)}
        />
      )}

      {/* Janela de editar: gasto (com categoria e vencimento) ou entrada */}
      {editando && 'gasto' in editando && (
        <Editar
          titulo="Editar gasto"
          inicial={{ ...editando.gasto, data: editando.gasto.dataNoMes }}
          categorias={carteira.categorias}
          mostrarData={!editando.gasto.fixo}
          tipo={tipoDoGasto(editando.gasto, carteira.gastos)}
          alcance={
            editando.gasto.grupo
              ? { pergunta: 'Mudar em quais parcelas?', este: `Só nesta (${editando.gasto.parcela}/${editando.gasto.parcelas})`, todos: `Em todas as ${editando.gasto.parcelas} (menos a data)` }
              : editando.gasto.fixo && mesDe(editando.gasto.data) < mes
                ? { pergunta: 'Esse gasto é de todo mês. A mudança vale:', este: `Daqui pra frente (de ${nomeDoMes(mes).split(' ')[0].toLowerCase()} em diante)`, todos: 'Em todos os meses, até os passados' }
                : undefined
          }
          onSalvar={(campos, alcance) => editarGasto(editando.gasto, campos, alcance)}
          onFechar={() => setEditando(null)}
        />
      )}
      {editando && 'entrada' in editando && (
        <Editar
          titulo="Editar entrada"
          inicial={{ ...editando.entrada, data: editando.entrada.dataNoMes }}
          mostrarData={!editando.entrada.fixa}
          alcance={
            editando.entrada.fixa && mesDe(editando.entrada.data) < mes
              ? { pergunta: 'Essa entrada é de todo mês. A mudança vale:', este: `Daqui pra frente (de ${nomeDoMes(mes).split(' ')[0].toLowerCase()} em diante)`, todos: 'Em todos os meses, até os passados' }
              : undefined
          }
          onSalvar={(campos, alcance) => editarEntrada(editando.entrada, campos, alcance)}
          onFechar={() => setEditando(null)}
        />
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
      fixo: false,
      venceDia: null,
    })),
  )
  esquecerDadosAntigos()
  return antigos.gastos.length
}

// "Bom dia" / "Boa tarde" / "Boa noite" conforme a hora
function saudacao() {
  const hora = new Date().getHours()
  return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
}

// Como um gasto foi lançado, pro editor saber o tipo atual (e poder trocar)
function tipoDoGasto(g: GastoNoMes, todos: Gasto[]): TipoAtual {
  if (g.grupo) {
    const parcelas = todos.filter(x => x.grupo === g.grupo)
    const primeira = parcelas.find(p => p.parcela === 1) ?? g
    const total = Math.round(parcelas.reduce((soma, p) => soma + p.valor, 0) * 100) / 100
    return { tipo: 'parcelado', vezes: g.parcelas ?? parcelas.length, aPartirDe: mesDe(primeira.data), total, dataBase: primeira.data }
  }
  return { tipo: g.fixo ? 'fixo' : 'uma-vez', vezes: 12, aPartirDe: mesDe(g.dataNoMes), total: g.valor, dataBase: g.dataNoMes }
}
