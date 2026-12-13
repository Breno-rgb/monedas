import { useEffect, useState } from 'react'
import type { Categoria, Gasto, Tela } from './lib/tipos'
import { carregarCategorias, carregarGastos, salvarCategorias, salvarGastos } from './lib/guardar'
import { ID_OUTROS, proximaCor } from './lib/categorias'
import { hoje, mesDe, mudarMes, nomeDoMes } from './lib/datas'
import Menu from './componentes/Menu'
import Inicio from './paginas/Inicio'
import Gastos from './paginas/Gastos'
import Categorias from './paginas/Categorias'

// O App é o "gerente": guarda a memória principal, faz as ações
// e decide qual tela mostrar. As telas só recebem dados e avisam o que aconteceu.

export default function App() {
  // ---------- MEMÓRIA ----------
  const [gastos, setGastos] = useState<Gasto[]>(carregarGastos) // começa lendo a gaveta
  const [categorias, setCategorias] = useState<Categoria[]>(carregarCategorias)
  const [tela, setTela] = useState<Tela>('inicio')
  const [mes, setMes] = useState(mesDe(hoje())) // mês que está sendo visto, ex: "2026-12"

  // ---------- EFEITOS: toda vez que a memória muda, copia pra gaveta ----------
  useEffect(() => {
    salvarGastos(gastos)
  }, [gastos])
  useEffect(() => {
    salvarCategorias(categorias)
  }, [categorias])

  // ---------- CONTAS ----------
  const gastosDoMes = gastos.filter(g => mesDe(g.data) === mes)
  const ehMesAtual = mes === mesDe(hoje())

  // ---------- AÇÕES ----------
  function adicionarGasto(novo: Gasto) {
    setGastos([...gastos, novo])
  }

  function apagarGasto(id: number) {
    setGastos(gastos.filter(g => g.id !== id))
  }

  function mudarLimite(id: string, limite: number) {
    setCategorias(categorias.map(c => (c.id === id ? { ...c, limite } : c)))
  }

  function adicionarCategoria(nome: string, limite: number) {
    const nova: Categoria = { id: `cat-${Date.now()}`, nome, limite, cor: proximaCor(categorias) }
    setCategorias([...categorias, nova])
  }

  function apagarCategoria(id: string) {
    if (!window.confirm('Apagar esta categoria? Os gastos dela vão para "Outros".')) return
    setCategorias(categorias.filter(c => c.id !== id))
    setGastos(gastos.map(g => (g.categoriaId === id ? { ...g, categoriaId: ID_OUTROS } : g)))
  }

  // ---------- TELA ----------
  return (
    <div className="min-h-screen pb-28">
      <header className="max-w-md mx-auto px-4 pt-6 pb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">
            Mone<span className="text-dourado">das</span>
          </h1>
          <span className="text-xs text-creme/50">sua carteira</span>
        </div>
        {/* Seletor de mês: ‹ dezembro de 2026 › */}
        <div className="flex items-center justify-between mt-4 bg-couro rounded-2xl px-2 py-2">
          <button onClick={() => setMes(mudarMes(mes, -1))} className="px-3 text-xl text-dourado" aria-label="Mês anterior">
            ‹
          </button>
          <span className="font-bold">{nomeDoMes(mes)}</span>
          <button onClick={() => setMes(mudarMes(mes, 1))} className="px-3 text-xl text-dourado" aria-label="Próximo mês">
            ›
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4">
        {tela === 'inicio' && <Inicio gastosDoMes={gastosDoMes} categorias={categorias} ehMesAtual={ehMesAtual} irPara={setTela} />}
        {tela === 'gastos' && (
          <Gastos gastosDoMes={gastosDoMes} categorias={categorias} onAdicionar={adicionarGasto} onApagar={apagarGasto} />
        )}
        {tela === 'categorias' && (
          <Categorias
            gastosDoMes={gastosDoMes}
            categorias={categorias}
            onMudarLimite={mudarLimite}
            onAdicionar={adicionarCategoria}
            onApagar={apagarCategoria}
          />
        )}
      </main>

      <Menu tela={tela} irPara={setTela} />
    </div>
  )
}
