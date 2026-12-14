import { useState } from 'react'
import type { Categoria, Gasto, Membro } from '../lib/tipos'
import { paraNumero, reais } from '../lib/dinheiro'
import { dataCurta, hoje } from '../lib/datas'

// Tela de gastos: formulário pra anotar (à vista ou parcelado) e a lista do mês.

// novaCategoria: quando a pessoa cria a categoria ali na hora (aí o categoriaId vem vazio)
export type Compra = { descricao: string; valor: number; categoriaId: string; data: string; novaCategoria?: string }

type Props = {
  gastosDoMes: Gasto[]
  categorias: Categoria[]
  membros: Membro[]
  meuId: string
  onAnotar: (compra: Compra, vezes: number) => Promise<string> // vezes = 1 é à vista. Devolve o id da categoria usada
  onApagar: (gasto: Gasto, todasAsParcelas: boolean) => void
}

const OPCOES_DE_VEZES = Array.from({ length: 23 }, (_, i) => i + 2) // 2x até 24x

export default function Gastos({ gastosDoMes, categorias, membros, meuId, onAnotar, onApagar }: Props) {
  // MEMÓRIA desta tela: o que está sendo digitado
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [categoriaId, setCategoriaId] = useState(categorias[0]?.id ?? '')
  const [data, setData] = useState(hoje())
  const [nomeNova, setNomeNova] = useState('') // nome da categoria nova, se escolheu "+ Nova"
  const [parcelado, setParcelado] = useState(false)
  const [vezes, setVezes] = useState(12)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [perguntandoId, setPerguntandoId] = useState<string | null>(null) // parcela que pediu pra apagar

  // CONTAS
  const numero = paraNumero(valor)
  const valorValido = !isNaN(numero) && numero > 0
  const ordenados = [...gastosDoMes].sort((a, b) => b.data.localeCompare(a.data))
  const porId = new Map(categorias.map(c => [c.id, c]))
  const NOVA = 'nova' // valor da opção "+ Nova categoria" no select
  const escolhida = categoriaId === NOVA || porId.has(categoriaId) ? categoriaId : (categorias[0]?.id ?? '') // se a categoria sumiu, usa a 1ª
  const casal = membros.length > 1
  const nomeDe = (id: string | null) => (id === meuId ? 'você' : membros.find(m => m.usuarioId === id)?.nome || 'seu par')

  // AÇÃO: confere o formulário e entrega a compra pro App guardar
  async function anotar() {
    setErro('')
    if (descricao.trim() === '') return setErro('Escreva com o quê você gastou.')
    if (!valorValido) return setErro('Coloque um valor maior que zero.')
    if (escolhida === NOVA && nomeNova.trim() === '') return setErro('Dê um nome pra categoria nova.')
    setSalvando(true)
    try {
      const compra: Compra =
        escolhida === NOVA
          ? { descricao: descricao.trim(), valor: numero, categoriaId: '', data, novaCategoria: nomeNova.trim() }
          : { descricao: descricao.trim(), valor: numero, categoriaId: escolhida, data }
      const usada = await onAnotar(compra, parcelado ? vezes : 1)
      setCategoriaId(usada) // a categoria nova já fica escolhida pro próximo gasto
      setNomeNova('')
      setDescricao('')
      setValor('')
      setParcelado(false)
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  function clicouApagar(gasto: Gasto) {
    if (gasto.grupo) setPerguntandoId(gasto.id) // parcelado: pergunta "só esta ou todas?"
    else onApagar(gasto, false)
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
        <h2 className="font-bold text-lg">Anotar gasto</h2>
        <input value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Com o quê? (ex: Mercado)" maxLength={80} className={campo} />
        <div className="grid grid-cols-2 gap-3">
          <input
            value={valor}
            onChange={e => setValor(e.target.value)}
            placeholder={parcelado ? 'Valor total' : 'R$ 0,00'}
            inputMode="decimal"
            className={campo}
          />
          <input type="date" value={data} onChange={e => setData(e.target.value)} className={campo} />
        </div>
        <select value={escolhida} onChange={e => setCategoriaId(e.target.value)} className={campo}>
          {categorias.map(c => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
          <option value={NOVA}>+ Nova categoria…</option>
        </select>
        {escolhida === NOVA && (
          <input value={nomeNova} onChange={e => setNomeNova(e.target.value)} placeholder="Nome da categoria (ex: Pet, Moto)" maxLength={40} autoFocus className={campo} />
        )}

        {/* Parcelado */}
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 flex-1 cursor-pointer">
            <input type="checkbox" checked={parcelado} onChange={e => setParcelado(e.target.checked)} className="w-5 h-5 accent-dourado" />
            Parcelado
          </label>
          {parcelado && (
            <select value={vezes} onChange={e => setVezes(Number(e.target.value))} className="bg-couro-claro rounded-xl px-3 py-2" aria-label="Quantas vezes">
              {OPCOES_DE_VEZES.map(n => (
                <option key={n} value={n}>
                  {n}x
                </option>
              ))}
            </select>
          )}
        </div>
        {parcelado && valorValido && (
          <p className="text-sm text-dourado-claro -mt-1">
            {vezes}x de R$ {reais(Math.floor((numero * 100) / vezes) / 100)}, uma em cada mês a partir de {dataCurta(data)}
          </p>
        )}

        {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
        <button disabled={salvando} className="bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
          {salvando ? 'Anotando…' : parcelado ? `Anotar ${vezes} parcelas` : 'Adicionar gasto'}
        </button>
      </form>

      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-3">Gastos do mês</h3>
        {ordenados.length === 0 && <p className="text-sm text-creme/50 text-center py-4">Nenhum gasto neste mês 👛</p>}
        <ul className="flex flex-col gap-2">
          {ordenados.map(gasto => {
            const categoria = porId.get(gasto.categoriaId)
            return (
              <li key={gasto.id} className="bg-couro-escuro/60 rounded-xl px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: categoria?.cor ?? '#9C8A7A' }} />
                  <div className="flex-1 min-w-0">
                    <p className="truncate">
                      {gasto.descricao}
                      {gasto.parcela && <span className="text-dourado-claro text-sm"> ({gasto.parcela}/{gasto.parcelas})</span>}
                    </p>
                    <p className="text-xs text-creme/50">
                      {dataCurta(gasto.data)} · {categoria?.nome ?? 'Outros'}
                      {casal && ` · por ${nomeDe(gasto.criadoPor)}`}
                    </p>
                  </div>
                  <span className="font-bold whitespace-nowrap">R$ {reais(gasto.valor)}</span>
                  <button onClick={() => clicouApagar(gasto)} className="text-creme/40 px-1" aria-label="Apagar gasto">
                    ✕
                  </button>
                </div>

                {/* Parcelado: apagar só esta parcela ou a compra inteira? */}
                {perguntandoId === gasto.id && (
                  <div className="flex flex-wrap gap-2 mt-3 text-sm">
                    <span className="w-full text-creme/70">Apagar:</span>
                    <button onClick={() => { onApagar(gasto, false); setPerguntandoId(null) }} className="bg-couro-claro rounded-lg px-3 py-2 font-bold">
                      Só esta parcela
                    </button>
                    <button onClick={() => { onApagar(gasto, true); setPerguntandoId(null) }} className="bg-perigo/80 rounded-lg px-3 py-2 font-bold">
                      Todas as {gasto.parcelas}
                    </button>
                    <button onClick={() => setPerguntandoId(null)} className="px-3 py-2 text-creme/60">
                      Cancelar
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
