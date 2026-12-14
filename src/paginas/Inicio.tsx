import { useState } from 'react'
import type { Categoria, Tela } from '../lib/tipos'
import type { Conta, GastoNoMes, Resumo } from '../lib/saldo'
import { reais } from '../lib/dinheiro'
import { dataCurta, diasRestantesNoMes, hoje, mesDe } from '../lib/datas'
import BarraLimite from '../componentes/BarraLimite'
import { Touca } from '../componentes/Natal'

// Tela inicial: responde "quanto dinheiro a gente tem?" e mostra cada categoria.
// O número grande vem das ENTRADAS: sobra do mês passado + o que entrou − o que saiu.

type Props = {
  resumo: Resumo
  gastosDoMes: GastoNoMes[]
  mes: string
  categorias: Categoria[]
  ehMesAtual: boolean
  guardado: number // total guardado nos fechamentos de mês
  irPara: (tela: Tela) => void
  contas: Conta[] // contas a pagar deste mês (lib/saldo.ts → contasDoMes)
  onMarcarPago: (conta: Conta, pago: boolean) => void
  natal: boolean // mostra a touca do Noel no cartão principal
}

export default function Inicio({ resumo, gastosDoMes, mes, categorias, ehMesAtual, guardado, irPara, contas, onMarcarPago, natal }: Props) {
  const [todasAsContas, setTodasAsContas] = useState(false) // lista de contas aberta inteira?
  const [aberta, setAberta] = useState<string | null>(null) // categoria com o leque aberto (o que tem dentro)
  // CONTAS: tudo calculado a partir do resumo (lib/saldo.ts)
  const { comecou, sobraAnterior, entrou, gastou, saldo } = resumo
  const disponivel = entrou + Math.max(sobraAnterior, 0) // dinheiro que dava pra usar neste mês
  const porDia = saldo / diasRestantesNoMes()

  // Categorias que tiveram gasto no mês, da maior pra menor
  const porCategoria = categorias
    .map(c => ({ ...c, valor: gastosDoMes.filter(g => g.categoriaId === c.id).reduce((soma, g) => soma + g.valor, 0) }))
    .filter(c => c.valor > 0)
    .sort((a, b) => b.valor - a.valor)
  const maior = porCategoria[0]?.valor ?? 0

  // Contas a pagar: já vêm em ordem (em aberto primeiro, pelo dia). Mostra 6 e um "ver todas".
  const contasVisiveis = todasAsContas ? contas : contas.slice(0, 6)
  const faltaPagar = contas.reduce((soma, c) => soma + c.falta, 0)
  const diaDeHoje = mes === mesDe(hoje()) ? Number(hoje().slice(8)) : mes < mesDe(hoje()) ? 99 : 0

  return (
    <div className="flex flex-col gap-5">
      {/* Cartão principal: a carteira */}
      <section className="cartao-principal carteira bg-couro border-2 border-dashed border-dourado rounded-3xl px-6 pb-6 pt-14">
        {/* Enfeite de carteira: cartões e nota aparecendo por trás + aba com botão de pressão */}
        <div className="carteira-atras" aria-hidden="true">
          <span className="c1" />
          <span className="c2" />
          <span className="c3" />
        </div>
        <div className="carteira-aba" aria-hidden="true">
          <span className="botao-pressao" />
        </div>
        {natal && <Touca />}
        {comecou ? (
          <>
            <p className="text-sm text-creme/70">{saldo >= 0 ? (ehMesAtual ? 'Ainda temos' : 'Saldo do mês') : 'Passamos do dinheiro em'}</p>
            <h2 className={`text-5xl font-extrabold mt-1 ${saldo >= 0 ? 'text-dourado-claro' : 'text-perigo'}`}>R$ {reais(Math.abs(saldo))}</h2>

            {/* Entrou / Saiu */}
            <div className="grid grid-cols-2 gap-3 my-4">
              <div className="bg-couro-escuro/50 rounded-2xl px-3 py-2">
                <p className="text-xs text-creme/60">Entrou</p>
                <p className="font-bold text-dourado-claro">+ R$ {reais(entrou)}</p>
              </div>
              <div className="bg-couro-escuro/50 rounded-2xl px-3 py-2">
                <p className="text-xs text-creme/60">Saiu</p>
                <p className="font-bold">− R$ {reais(gastou)}</p>
              </div>
            </div>
            {sobraAnterior !== 0 && (
              <p className="text-xs text-creme/60 -mt-2 mb-3">
                {sobraAnterior > 0 ? `+ R$ ${reais(sobraAnterior)} que sobrou do mês passado` : `− R$ ${reais(-sobraAnterior)} que faltou no mês passado`}
              </p>
            )}

            <BarraLimite gasto={gastou} limite={disponivel} grossa />
            {ehMesAtual && saldo > 0 && (
              <p className="text-sm text-creme/80 mt-4">
                Dá pra gastar <b className="text-dourado-claro">R$ {reais(porDia)} por dia</b> até o fim do mês.
              </p>
            )}
            {saldo < 0 && <p className="text-sm text-perigo mt-4 font-bold">Hora de segurar os gastos! 🚨</p>}
          </>
        ) : (
          <>
            {/* Ainda não tem nenhuma entrada: convida a anotar */}
            <p className="text-sm text-creme/70">Pra começar</p>
            <h2 className="text-2xl font-extrabold mt-1 text-dourado-claro">Quanto dinheiro entrou este mês?</h2>
            <p className="text-sm text-creme/70 mt-2 mb-4">
              Anote o salário (ou o que entrou) e os gastos vão sendo tirados dele.
              {gastou > 0 && ` Até agora: R$ ${reais(gastou)} em gastos.`}
            </p>
            <button onClick={() => irPara('entradas')} className="bg-dourado text-couro-escuro rounded-xl px-4 py-3 font-bold w-full">
              + Anotar entrada
            </button>
          </>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => irPara('gastos')} className="botao-3d bg-roxo rounded-2xl py-4 font-bold text-lg">
          − Gasto
        </button>
        <button onClick={() => irPara('entradas')} className="botao-3d bg-dourado text-couro-escuro rounded-2xl py-4 font-bold text-lg">
          + Entrada
        </button>
      </div>

      {contas.length > 0 && (
        <section className="bg-couro rounded-3xl p-5">
          <div className="flex justify-between items-baseline mb-3">
            <h3 className="font-bold">Contas do mês</h3>
            <span className={`text-sm font-bold ${faltaPagar > 0 ? 'text-creme' : 'text-dourado-claro'}`}>
              {faltaPagar > 0 ? `Falta pagar R$ ${reais(faltaPagar)}` : 'Tudo pago ✓'}
            </span>
          </div>
          <p className="text-xs text-creme/50 -mt-2 mb-3">Bolinha = marcar pago · nome = ver o que tem dentro</p>
          <ul className="flex flex-col gap-2">
            {contasVisiveis.map(c => {
              const vencida = !c.pago && diaDeHoje > c.venceDia
              const abriu = aberta === c.chave
              return (
                <li key={c.chave}>
                  <div className="flex items-center gap-3">
                    {/* Bolinha: ✓ na categoria inteira */}
                    <button
                      onClick={() => onMarcarPago(c, !c.pago)}
                      role="checkbox"
                      aria-checked={c.pago}
                      aria-label={c.pago ? `${c.nome} pago. Desmarcar` : `Marcar ${c.nome} como pago`}
                      className={`w-8 h-8 rounded-full shrink-0 border-2 grid place-items-center font-bold ${c.pago ? 'bg-dourado border-dourado text-couro-escuro' : 'border-creme/40'}`}
                    >
                      {c.pago && '✓'}
                    </button>
                    {/* Nome: abre o leque com os gastos da categoria */}
                    <button
                      onClick={() => setAberta(abriu ? null : c.chave)}
                      aria-expanded={abriu}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left"
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.cor }} />
                      <span className="min-w-0">
                        <span className={`block truncate ${c.pago ? 'text-creme/50 line-through' : ''}`}>{c.nome}</span>
                        <span className={`block text-xs ${vencida ? 'text-perigo font-bold' : 'text-creme/50'}`}>
                          {c.pago ? 'pago' : vencida ? `venceu dia ${c.venceDia}` : `vence dia ${c.venceDia}`} · {c.gastos.length}{' '}
                          {c.gastos.length === 1 ? 'gasto' : 'gastos'} {abriu ? '▴' : '▾'}
                        </span>
                      </span>
                    </button>
                    <span className="font-bold text-right whitespace-nowrap">R$ {reais(c.valor)}</span>
                  </div>
                  {abriu && (
                    <ul className="ml-11 mt-2 mb-1 flex flex-col gap-1.5 border-l-2 border-dashed border-creme/20 pl-3 text-sm">
                      {c.gastos.map(g => {
                        const pago = g.pagoEm.includes(c.mesPagamento)
                        return (
                          <li key={g.id} className={`flex gap-2 ${pago ? 'text-creme/50' : ''}`}>
                            <span className="text-creme/50 w-11 shrink-0">{dataCurta(g.dataNoMes)}</span>
                            <span className="flex-1 min-w-0 truncate">
                              {g.descricao}
                              {g.parcela && <span className="text-dourado-claro"> ({g.parcela}/{g.parcelas})</span>}
                              {g.fixo && ' 🔁'}
                              {pago && ' ✓'}
                            </span>
                            <span className="whitespace-nowrap">R$ {reais(g.valor)}</span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
          {contas.length > 6 && (
            <button onClick={() => setTodasAsContas(!todasAsContas)} className="w-full text-sm text-dourado-claro mt-3 underline underline-offset-4">
              {todasAsContas ? 'Mostrar menos' : `Ver todas (${contas.length})`}
            </button>
          )}
        </section>
      )}

      {guardado > 0 && (
        <p className="text-center text-sm text-creme/70 -mt-1">
          🐷 Já guardamos <b className="text-dourado-claro">R$ {reais(guardado)}</b>
        </p>
      )}

      {/* Uma linha por categoria que teve gasto. A barra compara com a categoria que mais gastou */}
      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-4">Pra onde foi</h3>
        {porCategoria.length === 0 && <p className="text-sm text-creme/50 text-center">Nenhum gasto neste mês ainda.</p>}
        <ul className="flex flex-col gap-4">
          {porCategoria.map(categoria => (
            <li key={categoria.id}>
              <div className="flex justify-between text-sm mb-1.5">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: categoria.cor }} />
                  {categoria.nome}
                </span>
                <span className="text-creme/80">R$ {reais(categoria.valor)}</span>
              </div>
              <div className="h-2 rounded-full bg-couro-escuro/70 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${(categoria.valor / maior) * 100}%`, backgroundColor: categoria.cor }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
