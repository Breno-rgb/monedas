import { useState } from 'react'
import type { Categoria, Membro } from '../lib/tipos'
import type { GastoNoMes } from '../lib/saldo'
import { paraNumero, reais } from '../lib/dinheiro'
import { dataCurta, hoje, mesDe, mudarMes, nomeDoMes } from '../lib/datas'
import { contaPaga } from '../lib/saldo'
import { DIAS } from '../lib/datas'

// Tela de gastos: formulário pra anotar (uma vez, parcelado ou todo mês), a lista do mês
// (toque no gasto pra editar; ✓ nas contas com vencimento) e o "mover lançamentos de mês".

// novaCategoria: quando a pessoa cria a categoria ali na hora (aí o categoriaId vem vazio)
// fixo: repete todo mês (aluguel, internet...)
// venceDia: conta a pagar (ganha ✓). aPartirDe: parcelado que começa num mês depois ("AAAA-MM")
export type Compra = {
  descricao: string; valor: number; categoriaId: string; data: string; fixo: boolean
  venceDia: number | null; novaCategoria?: string; aPartirDe?: string
}

type Props = {
  gastosDoMes: GastoNoMes[]
  mes: string // mês que está sendo visto
  categorias: Categoria[]
  membros: Membro[]
  meuId: string
  onAnotar: (compra: Compra, vezes: number) => Promise<string> // vezes = 1 é à vista. Devolve o id da categoria usada
  onApagar: (gasto: GastoNoMes, todos: boolean) => void // todos = todas as parcelas / todos os meses
  onEditar: (gasto: GastoNoMes) => void
  onMarcarPago: (gasto: GastoNoMes, pago: boolean) => void
  mover: { compras: number; entradas: number } // quantos lançamentos começaram neste mês
  onMover: (meses: number, comEntradas: boolean) => Promise<void>
}

const OPCOES_DE_VEZES = Array.from({ length: 23 }, (_, i) => i + 2) // 2x até 24x

type Tipo = 'uma-vez' | 'parcelado' | 'fixo'

export default function Gastos(props: Props) {
  const { gastosDoMes, mes, categorias, membros, meuId, onAnotar, onApagar, onEditar, onMarcarPago, mover, onMover } = props
  // MEMÓRIA desta tela: o que está sendo digitado
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [categoriaId, setCategoriaId] = useState(categorias[0]?.id ?? '')
  const [data, setData] = useState(hoje())
  const [nomeNova, setNomeNova] = useState('') // nome da categoria nova, se escolheu "+ Nova"
  const [tipo, setTipo] = useState<Tipo>('uma-vez')
  const [vezes, setVezes] = useState(12)
  const [aPartirDe, setAPartirDe] = useState('') // '' = a 1ª parcela é no mês da data
  const [venceDia, setVenceDia] = useState<number | null>(null)
  const [movendo, setMovendo] = useState(false) // abriu o painel "mover lançamentos"
  const [comEntradas, setComEntradas] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [perguntandoId, setPerguntandoId] = useState<string | null>(null) // parcelado/fixo que pediu pra apagar
  const parcelado = tipo === 'parcelado'
  const mesesPraEscolher = Array.from({ length: 13 }, (_, i) => mudarMes(mesDe(data), i)) // 1ª parcela: do mês da data até +12
  const hojeNoMes = mes === mesDe(hoje()) ? Number(hoje().slice(8)) : mes < mesDe(hoje()) ? 99 : 0 // pra saber o que já venceu

  // CONTAS
  const numero = paraNumero(valor)
  const valorValido = !isNaN(numero) && numero > 0
  const ordenados = [...gastosDoMes].sort((a, b) => b.dataNoMes.localeCompare(a.dataNoMes))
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
      const compra: Compra = {
        descricao: descricao.trim(),
        valor: numero,
        categoriaId: escolhida === NOVA ? '' : escolhida,
        novaCategoria: escolhida === NOVA ? nomeNova.trim() : undefined,
        data,
        fixo: tipo === 'fixo',
        venceDia,
        aPartirDe: parcelado && aPartirDe ? aPartirDe : undefined,
      }
      const usada = await onAnotar(compra, parcelado ? vezes : 1)
      setCategoriaId(usada) // a categoria nova já fica escolhida pro próximo gasto
      setNomeNova('')
      setDescricao('')
      setValor('')
      setTipo('uma-vez')
      setAPartirDe('')
      setVenceDia(null)
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  function clicouApagar(gasto: GastoNoMes) {
    // Parcelado ou fixo: SEMPRE pergunta (só este mês ou todos?)
    if (gasto.grupo || gasto.fixo) setPerguntandoId(gasto.id)
    else onApagar(gasto, true)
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

        {/* Como foi pago: uma vez, parcelado ou todo mês */}
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Como foi pago">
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
              onClick={() => setTipo(valorTipo)}
              className={`rounded-xl py-2 text-sm font-bold ${tipo === valorTipo ? 'bg-dourado text-couro-escuro' : 'bg-couro-claro text-creme/80'}`}
            >
              {nome}
            </button>
          ))}
        </div>
        {tipo === 'fixo' && (
          <p className="text-sm text-dourado-claro -mt-1">Aluguel, internet, academia… entra sozinho todo mês a partir de {dataCurta(data)}.</p>
        )}
        <div className="flex items-center gap-3">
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
            {vezes}x de R$ {reais(Math.floor((numero * 100) / vezes) / 100)}, uma em cada mês a partir de {nomeDoMes(aPartirDe || mesDe(data)).toLowerCase()}
          </p>
        )}
        {parcelado && (
          <label className="flex items-center gap-3 text-sm">
            <span className="text-creme/80 shrink-0">1ª parcela em</span>
            <select value={aPartirDe || mesDe(data)} onChange={e => setAPartirDe(e.target.value)} className="bg-couro-claro rounded-xl px-3 py-2 flex-1">
              {mesesPraEscolher.map(m => (
                <option key={m} value={m}>
                  {nomeDoMes(m)}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Conta a pagar: com vencimento, ganha o ✓ de pago */}
        <select value={venceDia ?? ''} onChange={e => setVenceDia(e.target.value ? Number(e.target.value) : null)} className={campo} aria-label="Vencimento">
          <option value="">Sem vencimento (já paguei)</option>
          {DIAS.map(d => (
            <option key={d} value={d}>
              Conta a pagar: vence dia {d}
            </option>
          ))}
        </select>

        {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
        <button disabled={salvando} className="bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
          {salvando ? 'Anotando…' : parcelado ? `Anotar ${vezes} parcelas` : tipo === 'fixo' ? 'Adicionar gasto fixo' : 'Adicionar gasto'}
        </button>
      </form>

      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-3">Gastos do mês</h3>
        {ordenados.length === 0 && <p className="text-sm text-creme/50 text-center py-4">Nenhum gasto neste mês 👛</p>}
        <ul className="flex flex-col gap-2">
          {ordenados.map(gasto => {
            const categoria = porId.get(gasto.categoriaId)
            const pago = contaPaga(gasto, mes)
            const vencida = !pago && gasto.venceDia !== null && hojeNoMes > gasto.venceDia
            return (
              <li key={gasto.id} className="bg-couro-escuro/60 rounded-xl px-4 py-3">
                <div className="flex items-center gap-3">
                  {gasto.venceDia !== null ? (
                    <button
                      onClick={() => onMarcarPago(gasto, !pago)}
                      role="checkbox"
                      aria-checked={pago}
                      aria-label={pago ? 'Pago. Desmarcar' : 'Marcar como pago'}
                      className={`w-7 h-7 rounded-full shrink-0 border-2 grid place-items-center font-bold ${pago ? 'bg-dourado border-dourado text-couro-escuro' : 'border-creme/40'}`}
                    >
                      {pago && '✓'}
                    </button>
                  ) : (
                    <span className="w-3 h-3 rounded-full shrink-0 mx-2" style={{ backgroundColor: categoria?.cor ?? '#9C8A7A' }} />
                  )}
                  <button onClick={() => onEditar(gasto)} className="flex-1 min-w-0 text-left" aria-label={`Editar ${gasto.descricao}`}>
                    <p className="truncate">
                      {gasto.descricao}
                      {gasto.parcela && <span className="text-dourado-claro text-sm"> ({gasto.parcela}/{gasto.parcelas})</span>}
                      {gasto.fixo && <span className="text-sm"> 🔁</span>}
                    </p>
                    <p className="text-xs text-creme/50">
                      {dataCurta(gasto.dataNoMes)} · {categoria?.nome ?? 'Outros'}
                      {gasto.fixo && ' · todo mês'}
                      {casal && ` · por ${nomeDe(gasto.criadoPor)}`}
                    </p>
                    {gasto.venceDia !== null && (
                      <p className={`text-xs font-bold ${pago ? 'text-dourado-claro' : vencida ? 'text-perigo' : 'text-creme/70'}`}>
                        {pago ? 'Pago ✓' : vencida ? `Venceu dia ${gasto.venceDia}!` : `Vence dia ${gasto.venceDia}`}
                      </p>
                    )}
                  </button>
                  <span className="font-bold whitespace-nowrap">R$ {reais(gasto.valor)}</span>
                  <button onClick={() => clicouApagar(gasto)} className="text-creme/40 px-1" aria-label="Apagar gasto">
                    ✕
                  </button>
                </div>

                {/* Parcelado: só esta parcela ou todas? Fixo: parar daqui pra frente ou apagar de todos os meses? */}
                {perguntandoId === gasto.id && (
                  <div className="flex flex-wrap gap-2 mt-3 text-sm">
                    <span className="w-full text-creme/70">{gasto.fixo ? 'Esse gasto é de todo mês. Tirar de quais meses?' : 'Apagar:'}</span>
                    <button onClick={() => { onApagar(gasto, false); setPerguntandoId(null) }} className="bg-couro-claro rounded-lg px-3 py-2 font-bold">
                      {!gasto.fixo
                        ? 'Só esta parcela'
                        : mesDe(gasto.data) === mes
                          ? `Só de ${nomeDoMes(mes).split(' ')[0].toLowerCase()} (continua em ${nomeDoMes(mudarMes(mes, 1)).split(' ')[0].toLowerCase()})`
                          : `De ${nomeDoMes(mes).split(' ')[0].toLowerCase()} em diante (os meses de antes ficam)`}
                    </button>
                    <button onClick={() => { onApagar(gasto, true); setPerguntandoId(null) }} className="bg-perigo/80 rounded-lg px-3 py-2 font-bold">
                      {gasto.fixo ? 'De todos os meses, até os passados' : `Todas as ${gasto.parcelas}`}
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

      {/* Lançou tudo no mês errado? Move os lançamentos que começaram neste mês */}
      {mover.compras + mover.entradas > 0 && (
        <section className="bg-couro rounded-3xl p-5 flex flex-col gap-3">
          {!movendo ? (
            <button onClick={() => setMovendo(true)} className="text-sm text-creme/70 underline underline-offset-4">
              Lançou no mês errado? Mover lançamentos de {nomeDoMes(mes).split(' ')[0]}
            </button>
          ) : (
            <>
              <h3 className="font-bold">Mover lançamentos de {nomeDoMes(mes).split(' ')[0]}</h3>
              <p className="text-sm text-creme/70">
                Vão juntos {mover.compras} {mover.compras === 1 ? 'gasto' : 'gastos'} (parcelamentos inteiros e fixos que começaram neste mês).
              </p>
              {mover.entradas > 0 && (
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={comEntradas} onChange={e => setComEntradas(e.target.checked)} className="w-5 h-5 accent-dourado" />
                  Mover também {mover.entradas} {mover.entradas === 1 ? 'entrada' : 'entradas'}
                </label>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => onMover(-1, comEntradas).then(() => setMovendo(false))} className="bg-couro-claro rounded-xl py-3 font-bold">
                  ← {nomeDoMes(mudarMes(mes, -1)).split(' ')[0]}
                </button>
                <button onClick={() => onMover(1, comEntradas).then(() => setMovendo(false))} className="bg-roxo rounded-xl py-3 font-bold">
                  {nomeDoMes(mudarMes(mes, 1)).split(' ')[0]} →
                </button>
              </div>
              <button onClick={() => setMovendo(false)} className="text-creme/60 underline underline-offset-4 text-sm">Cancelar</button>
            </>
          )}
        </section>
      )}
    </div>
  )
}
