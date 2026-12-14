import type { Tela } from '../lib/tipos'

// Menu de baixo, igual de aplicativo. Mostra 5 botões e marca o da tela atual.
// Durante o tutorial, o botão da tela explicada fica aceso (destaque).

type Props = {
  tela: Tela
  irPara: (tela: Tela) => void // função que o App passa pra trocar de tela
  destaque: Tela | null
  natal: boolean // montinho de neve em cima do menu
}

const ITENS: { tela: Tela; nome: string; icone: string }[] = [
  { tela: 'inicio', nome: 'Início', icone: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z' },
  { tela: 'gastos', nome: 'Gastos', icone: 'M4 6h16M4 12h16M4 18h10' },
  { tela: 'entradas', nome: 'Entradas', icone: 'M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4' },
  { tela: 'categorias', nome: 'Categorias', icone: 'M12 3a9 9 0 1 0 9 9h-9z M14 1.5V10h8.5A8.5 8.5 0 0 0 14 1.5z' },
  { tela: 'conta', nome: 'Conta', icone: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0' },
]

export default function Menu({ tela, irPara, destaque, natal }: Props) {
  return (
    <nav className={`menu-couro fixed bottom-0 inset-x-0 border-t-2 border-dashed border-dourado/60 ${natal ? 'neve-no-menu' : ''} ${destaque ? 'z-50' : 'z-30'}`}>
      <div className="max-w-md mx-auto grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {ITENS.map(item => {
          const ativo = item.tela === tela
          const aceso = item.tela === destaque
          return (
            <button
              key={item.tela}
              onClick={() => irPara(item.tela)}
              aria-current={ativo ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold transition-colors ${
                aceso ? 'bg-dourado text-couro-escuro rounded-2xl my-1 mx-1' : ativo ? 'text-dourado-claro' : 'text-creme/50'
              }`}
            >
              {/* No item ativo, o ícone fica dentro de uma moeda dourada */}
              <span className={`w-9 h-9 rounded-full grid place-items-center ${ativo && !aceso ? 'moeda-ativa' : ''}`}>
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={item.icone} />
                </svg>
              </span>
              {item.nome}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
