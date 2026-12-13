import type { Tela } from '../lib/tipos'

// Menu de baixo, igual de aplicativo. Mostra 3 botões e marca o da tela atual.

type Props = {
  tela: Tela
  irPara: (tela: Tela) => void // função que o App passa pra trocar de tela
}

const ITENS: { tela: Tela; nome: string; icone: string }[] = [
  { tela: 'inicio', nome: 'Início', icone: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  { tela: 'gastos', nome: 'Gastos', icone: 'M4 6h16M4 12h16M4 18h10' },
  { tela: 'categorias', nome: 'Categorias', icone: 'M12 3a9 9 0 1 0 9 9h-9z M14 1.5V10h8.5A8.5 8.5 0 0 0 14 1.5z' },
]

export default function Menu({ tela, irPara }: Props) {
  return (
    <nav className="fixed bottom-0 inset-x-0 bg-couro border-t-2 border-dashed border-dourado/60">
      <div className="max-w-md mx-auto grid grid-cols-3">
        {ITENS.map(item => {
          const ativo = item.tela === tela
          return (
            <button
              key={item.tela}
              onClick={() => irPara(item.tela)}
              className={`flex flex-col items-center gap-1 py-3 text-xs font-bold ${ativo ? 'text-dourado-claro' : 'text-creme/50'}`}
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={item.icone} />
              </svg>
              {item.nome}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
