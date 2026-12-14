// Janela de EDITAR um gasto ou uma entrada (nome, valor, data, categoria).
// Serve pros dois: o campo de categoria só aparece se a tela mandar.
// O vencimento é da categoria: se a categoria escolhida não tiver, pede o dia aqui.
// Pra parcelado e fixo, pergunta até onde a mudança vale ("alcance").
// No gasto dá pra TROCAR O TIPO (uma vez / parcelado / todo mês): aí ele é recriado do jeito novo.
import { useState } from 'react'
import type { Categoria } from '../lib/tipos'
import { paraNumero, reais } from '../lib/dinheiro'
import SelectDia from './SelectDia'
import { mesDe, mudarMes, nomeDoMes } from '../lib/datas'

export type Tipo = 'uma-vez' | 'parcelado' | 'fixo'
// Como o gasto está hoje (total = soma das parcelas; dataBase = data da compra)
export type TipoAtual = { tipo: Tipo; vezes: number; aPartirDe: string; total: number; dataBase: string }
export type Campos = {
  descricao: string; valor: number; data: string; categoriaId?: string
  venceCategoria?: number // a categoria escolhida não tinha vencimento: o dia escolhido aqui vai pra ela
  conversao?: { tipo: Tipo; vezes: number; aPartirDe: string } // veio = trocou o tipo (valor = total)
}
export type Alcance = 'este' | 'todos'

type Props = {
  titulo: string
  inicial: Campos
  categorias?: Categoria[] // veio = mostra o campo de categoria (só gasto)
  mostrarData: boolean // fixo e "todas as parcelas" não mudam a data
  alcance?: { pergunta: string; este: string; todos: string } // parcelado/fixo
  onSalvar: (campos: Campos, alcance: Alcance) => Promise<void>
  onFechar: () => void
  tipo?: TipoAtual // veio = mostra "Uma vez / Parcelado / Todo mês" (só gasto)
}

const VEZES = Array.from({ length: 47 }, (_, i) => i + 2) // 2x a 48x


export default function Editar({ titulo, inicial, categorias, mostrarData, alcance, onSalvar, onFechar, tipo: atual }: Props) {
  const [descricao, setDescricao] = useState(inicial.descricao)
  const [valor, setValor] = useState(reais(inicial.valor))
  const [data, setData] = useState(inicial.data)
  const [categoriaId, setCategoriaId] = useState(inicial.categoriaId ?? '')
  const [venceCategoria, setVenceCategoria] = useState<number | null>(null)
  const [qual, setQual] = useState<Alcance>('este')
  const [tipo, setTipo] = useState<Tipo | undefined>(atual?.tipo)
  const [vezes, setVezes] = useState(atual?.vezes ?? 12)
  const [aPartirDe, setAPartirDe] = useState(atual?.aPartirDe ?? '')
  // Trocou o tipo (ou as vezes / 1ª parcela)? Então o gasto vai ser recriado do jeito novo
  const mudouTipo =
    !!atual && (tipo !== atual.tipo || (tipo === 'parcelado' && (vezes !== atual.vezes || aPartirDe !== atual.aPartirDe)))

  // Mudou as vezes ou a 1ª parcela de um parcelado: o valor vira o TOTAL (ou volta a ser a parcela, se voltou ao original)
  function mudarParcelamento(novasVezes: number, novoInicio: string) {
    if (!atual) return
    setVezes(novasVezes)
    setAPartirDe(novoInicio)
    const original = tipo === atual.tipo && novasVezes === atual.vezes && novoInicio === atual.aPartirDe
    if (original) {
      setValor(reais(inicial.valor))
      setData(inicial.data)
    } else if (!mudouTipo) {
      setValor(reais(atual.total))
      setData(atual.dataBase)
    }
  }

  function trocarTipo(novo: Tipo) {
    if (!atual) return
    setTipo(novo)
    if (novo === atual.tipo) {
      // voltou pro tipo original: volta os valores originais
      setValor(reais(inicial.valor))
      setData(inicial.data)
      setVezes(atual.vezes)
      setAPartirDe(atual.aPartirDe)
    } else {
      // tipo novo: o valor passa a ser o TOTAL da compra, e a data a da compra
      setValor(reais(atual.total))
      setData(atual.dataBase)
      if (novo === 'parcelado') setAPartirDe(mesDe(atual.dataBase))
    }
  }
  const [erro, setErro] = useState('')
  const escolhida = categorias?.find(c => c.id === categoriaId)
  const faltaVencimento = !!escolhida && !escolhida.venceDia
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    const numero = paraNumero(valor)
    if (descricao.trim() === '') return setErro('O nome não pode ficar vazio.')
    if (isNaN(numero) || numero <= 0) return setErro('Coloque um valor maior que zero.')
    if (faltaVencimento && !venceCategoria) return setErro(`Escolha o dia que ${escolhida?.nome} vence.`)
    setSalvando(true)
    try {
      await onSalvar(
        {
          descricao: descricao.trim(), valor: numero, data, categoriaId: categorias ? categoriaId : undefined, venceCategoria: faltaVencimento && venceCategoria ? venceCategoria : undefined,
          conversao: mudouTipo && tipo ? { tipo, vezes, aPartirDe } : undefined,
        },
        qual,
      )
      onFechar()
    } catch (falha) {
      setErro((falha as Error).message)
      setSalvando(false)
    }
  }

  const campo = 'bg-couro-claro rounded-xl px-4 py-3 placeholder:text-creme/50 w-full'
  const rotulo = 'text-xs text-creme/60 -mb-2'

  return (
    <div className="fixed inset-0 z-40 bg-black/55 flex items-end justify-center p-4 pb-28" onClick={onFechar}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={e => e.stopPropagation()}
        onSubmit={e => {
          e.preventDefault()
          salvar()
        }}
        className="entra-de-baixo w-full max-w-md bg-couro border-2 border-dourado rounded-3xl p-5 flex flex-col gap-3 max-h-[80vh] overflow-y-auto"
      >
        <h2 className="text-xl font-extrabold">{titulo}</h2>

        {atual && (
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo do gasto">
            {(
              [
                ['uma-vez', 'Uma vez'],
                ['parcelado', 'Parcelado'],
                ['fixo', 'Todo mês 🔁'],
              ] as const
            ).map(([valorTipo, nome]) => (
              <button
                key={valorTipo}
                type="button"
                role="radio"
                aria-checked={tipo === valorTipo}
                onClick={() => trocarTipo(valorTipo)}
                className={`rounded-xl py-2 text-sm font-bold ${tipo === valorTipo ? 'bg-dourado text-couro-escuro' : 'bg-couro-claro text-creme/80'}`}
              >
                {nome}
              </button>
            ))}
          </div>
        )}
        {tipo === 'parcelado' && (
          <div className="grid grid-cols-2 gap-3">
            <select value={vezes} onChange={e => mudarParcelamento(Number(e.target.value), aPartirDe)} className={campo} aria-label="Quantas vezes">
              {VEZES.map(n => (
                <option key={n} value={n}>
                  {n}x
                </option>
              ))}
            </select>
            <select value={aPartirDe} onChange={e => mudarParcelamento(vezes, e.target.value)} className={campo} aria-label="1ª parcela em">
              {Array.from({ length: 13 }, (_, i) => mudarMes(mesDe(data), i)).map(m => (
                <option key={m} value={m}>
                  1ª em {nomeDoMes(m).split(' ')[0].toLowerCase()}
                </option>
              ))}
            </select>
          </div>
        )}
        {mudouTipo && (
          <p className="text-xs text-dourado-claro -mt-1">
            {tipo === 'uma-vez'
              ? 'Vai ficar uma vez só, na data abaixo (sai dos outros meses).'
              : tipo === 'fixo'
                ? 'Vai entrar todo mês, a partir da data abaixo.'
                : `Vai virar ${vezes}x do valor total, a partir de ${nomeDoMes(aPartirDe).split(' ')[0].toLowerCase()}.`}
          </p>
        )}

        <p className={rotulo}>Nome</p>
        <input value={descricao} onChange={e => setDescricao(e.target.value)} maxLength={80} className={campo} />
        <div className={`grid gap-3 ${mostrarData || mudouTipo ? 'grid-cols-2' : ''}`}>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-creme/60">{mudouTipo && tipo === 'parcelado' ? 'Valor total' : 'Valor'}</span>
            <input value={valor} onChange={e => setValor(e.target.value)} inputMode="decimal" className={campo} />
          </div>
          {(mostrarData || mudouTipo) && (
            <div className="flex flex-col gap-1">
              <span className="text-xs text-creme/60">{mudouTipo ? 'Data da compra' : 'Data'}</span>
              <input type="date" value={data} onChange={e => setData(e.target.value)} className={campo} />
            </div>
          )}
        </div>
        {categorias && (
          <>
            <p className={rotulo}>Categoria</p>
            <select value={categoriaId} onChange={e => setCategoriaId(e.target.value)} className={campo}>
              {categorias.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </>
        )}
        {faltaVencimento && (
          <>
            <p className={rotulo}>{escolhida?.nome} vence que dia?</p>
            <SelectDia valor={venceCategoria} onMudar={setVenceCategoria} className={campo} />
          </>
        )}

        {alcance && !mudouTipo && (
          <div className="flex flex-col gap-2 mt-1">
            <p className="text-sm text-creme/80">{alcance.pergunta}</p>
            {(['este', 'todos'] as const).map(op => (
              <label key={op} className={`rounded-xl px-4 py-2.5 cursor-pointer ${qual === op ? 'bg-dourado text-couro-escuro font-bold' : 'bg-couro-claro'}`}>
                <input type="radio" name="alcance" checked={qual === op} onChange={() => setQual(op)} className="sr-only" />
                {alcance[op]}
              </label>
            ))}
          </div>
        )}

        {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
        <button disabled={salvando} className="bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
          {salvando ? 'Salvando…' : 'Salvar'}
        </button>
        <button type="button" onClick={onFechar} className="text-creme/60 underline underline-offset-4">
          Cancelar
        </button>
      </form>
    </div>
  )
}
