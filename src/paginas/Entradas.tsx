import { useState } from 'react'
import type { Membro, NovaEntrada } from '../lib/tipos'
import type { EntradaNoMes } from '../lib/saldo'
import { paraNumero, reais } from '../lib/dinheiro'
import { dataCurta, hoje, mesDe, mudarMes, nomeDoMes } from '../lib/datas'

// Tela de entradas: anotar quanto dinheiro entrou (salário, freela, Pix...) e a lista do mês.

type Props = {
  entradasDoMes: EntradaNoMes[]
  mes: string // mês que está sendo visto, ex: "2026-12"
  membros: Membro[]
  meuId: string
  onAnotar: (nova: NovaEntrada) => Promise<void>
  onApagar: (entrada: EntradaNoMes, deTodosOsMeses: boolean) => void
  onEditar: (entrada: EntradaNoMes) => void
}

export default function Entradas({ entradasDoMes, mes, membros, meuId, onAnotar, onApagar, onEditar }: Props) {
  // MEMÓRIA desta tela
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(hoje())
  const [fixa, setFixa] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [perguntandoId, setPerguntandoId] = useState<string | null>(null) // fixa que pediu pra apagar

  // CONTAS
  const total = entradasDoMes.reduce((soma, e) => soma + e.valor, 0)
  const ordenadas = [...entradasDoMes].sort((a, b) => b.dataNoMes.localeCompare(a.dataNoMes))
  const casal = membros.length > 1
  const nomeDe = (id: string | null) => (id === meuId ? 'você' : membros.find(m => m.usuarioId === id)?.nome || 'seu par')

  // AÇÕES
  async function anotar() {
    setErro('')
    const numero = paraNumero(valor)
    if (descricao.trim() === '') return setErro('Escreva de onde veio o dinheiro.')
    if (isNaN(numero) || numero <= 0) return setErro('Coloque um valor maior que zero.')
    setSalvando(true)
    try {
      await onAnotar({ descricao: descricao.trim(), valor: numero, data, fixa })
      setDescricao('')
      setValor('')
      setFixa(false)
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  function clicouApagar(e: EntradaNoMes) {
    // Fixa: SEMPRE pergunta (só deste mês em diante, ou de todos?)
    if (e.fixa) setPerguntandoId(e.id)
    else onApagar(e, true)
  }

  const campo = 'bg-couro-claro rounded-xl px-4 py-3 placeholder:text-creme/50 w-full'

  return (
    <div className="flex flex-col gap-5">
      <form
        onSubmit={e => {
          e.preventDefault()
          anotar()
        }}
        className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5 flex flex-col gap-3"
      >
        <h2 className="font-bold text-lg">Anotar entrada 💰</h2>
        <input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="De onde? (ex: Salário, Freela, Pix)" maxLength={80} className={campo} />
        <div className="grid grid-cols-2 gap-3">
          <input value={valor} onChange={e => setValor(e.target.value)} placeholder="R$ 0,00" inputMode="decimal" className={campo} />
          <input type="date" value={data} onChange={e => setData(e.target.value)} className={campo} />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={fixa} onChange={e => setFixa(e.target.checked)} className="w-5 h-5 accent-dourado" />
          Entra todo mês <span className="text-creme/50 text-sm">(salário fixo: entra sozinha nos próximos meses)</span>
        </label>
        {!fixa && <p className="text-xs text-creme/50 -mt-1">Recebe variado (corridas, bicos, freela)? Deixe desmarcado e anote cada entrada quando o dinheiro cair.</p>}
        {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
        <button disabled={salvando} className="bg-dourado text-couro-escuro rounded-xl py-3 font-bold disabled:opacity-60">
          {salvando ? 'Anotando…' : 'Adicionar entrada'}
        </button>
      </form>

      <section className="bg-couro rounded-3xl p-5">
        <div className="flex justify-between items-baseline mb-3">
          <h3 className="font-bold">Entradas do mês</h3>
          <span className="font-bold text-dourado-claro">R$ {reais(total)}</span>
        </div>
        {ordenadas.length === 0 && <p className="text-sm text-creme/50 text-center py-4">Nenhuma entrada neste mês 💸</p>}
        <ul className="flex flex-col gap-2">
          {ordenadas.map(e => (
            <li key={e.id} className="bg-couro-escuro/60 rounded-xl px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="text-lg" aria-hidden="true">{e.fixa ? '🔁' : '💰'}</span>
                <button onClick={() => onEditar(e)} className="flex-1 min-w-0 text-left" aria-label={`Editar ${e.descricao}`}>
                  <p className="truncate">{e.descricao}</p>
                  <p className="text-xs text-creme/50">
                    {dataCurta(e.dataNoMes)}
                    {e.fixa && ' · todo mês'}
                    {casal && ` · por ${nomeDe(e.criadoPor)}`}
                  </p>
                </button>
                <span className="font-bold whitespace-nowrap text-dourado-claro">+ R$ {reais(e.valor)}</span>
                <button onClick={() => clicouApagar(e)} className="text-creme/40 px-1" aria-label="Apagar entrada">
                  ✕
                </button>
              </div>

              {perguntandoId === e.id && (
                <div className="flex flex-wrap gap-2 mt-3 text-sm">
                  <span className="w-full text-creme/70">Essa entrada é de todo mês. Tirar de quais meses?</span>
                  <button onClick={() => { onApagar(e, false); setPerguntandoId(null) }} className="bg-couro-claro rounded-lg px-3 py-2 font-bold">
                    {mesDe(e.data) === mes
                      ? `Só de ${nomeDoMes(mes).split(' ')[0].toLowerCase()} (continua em ${nomeDoMes(mudarMes(mes, 1)).split(' ')[0].toLowerCase()})`
                      : `De ${nomeDoMes(mes).split(' ')[0].toLowerCase()} em diante (os meses de antes ficam)`}
                  </button>
                  <button onClick={() => { onApagar(e, true); setPerguntandoId(null) }} className="bg-perigo/80 rounded-lg px-3 py-2 font-bold">
                    De todos os meses, até os passados
                  </button>
                  <button onClick={() => setPerguntandoId(null)} className="px-3 py-2 text-creme/60">
                    Cancelar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
