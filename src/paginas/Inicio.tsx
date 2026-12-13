import type { Categoria, Gasto, Tela } from '../lib/tipos'
import { reais } from '../lib/dinheiro'
import { diasRestantesNoMes } from '../lib/datas'
import BarraLimite from '../componentes/BarraLimite'

// Tela inicial: responde "quanto ainda posso gastar?" e mostra cada categoria.

type Props = {
  gastosDoMes: Gasto[]
  categorias: Categoria[]
  ehMesAtual: boolean
  irPara: (tela: Tela) => void
}

export default function Inicio({ gastosDoMes, categorias, ehMesAtual, irPara }: Props) {
  // CONTAS: tudo é calculado a partir da memória, nada novo vai pro useState
  const limiteDoMes = categorias.reduce((soma, c) => soma + c.limite, 0)
  const totalGasto = gastosDoMes.reduce((soma, g) => soma + g.valor, 0)
  const sobra = limiteDoMes - totalGasto
  const porDia = sobra / diasRestantesNoMes()

  function gastoNaCategoria(id: string) {
    return gastosDoMes.filter(g => g.categoriaId === id).reduce((soma, g) => soma + g.valor, 0)
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Cartão principal: a carteira */}
      <section className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-6">
        <p className="text-sm text-creme/70">{sobra >= 0 ? 'Ainda posso gastar' : 'Passei do limite em'}</p>
        <h2 className={`text-5xl font-extrabold mt-1 ${sobra >= 0 ? 'text-dourado-claro' : 'text-perigo'}`}>
          R$ {reais(Math.abs(sobra))}
        </h2>
        <p className="text-sm mt-2 mb-4">
          Gastei R$ {reais(totalGasto)} de R$ {reais(limiteDoMes)}
        </p>
        <BarraLimite gasto={totalGasto} limite={limiteDoMes} grossa />
        {ehMesAtual && sobra > 0 && (
          <p className="text-sm text-creme/80 mt-4">
            Dá pra gastar <b className="text-dourado-claro">R$ {reais(porDia)} por dia</b> até o fim do mês.
          </p>
        )}
        {sobra < 0 && <p className="text-sm text-perigo mt-4 font-bold">Hora de segurar os gastos! 🚨</p>}
      </section>

      <button onClick={() => irPara('gastos')} className="bg-roxo rounded-2xl py-4 font-bold text-lg">
        + Anotar gasto
      </button>

      {/* Uma linha por categoria */}
      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-4">Por categoria</h3>
        <ul className="flex flex-col gap-4">
          {categorias.map(categoria => {
            const gasto = gastoNaCategoria(categoria.id)
            return (
              <li key={categoria.id}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: categoria.cor }} />
                    {categoria.nome}
                  </span>
                  <span className={gasto > categoria.limite ? 'text-perigo font-bold' : 'text-creme/80'}>
                    R$ {reais(gasto)} / {reais(categoria.limite)}
                  </span>
                </div>
                <BarraLimite gasto={gasto} limite={categoria.limite} cor={categoria.cor} />
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
