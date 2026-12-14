// Tutorial em pop-ups (igual ao do Robô Currículo).
// Aparece pra quem acabou de criar a conta. Cada passo abre a tela que ele
// explica e acende o botão dela no menu de baixo.
import { useEffect, useRef, useState } from 'react'
import type { Tela } from '../lib/tipos'
import { tocar } from '../lib/sons'

type Passo = { titulo: string; texto: string; tela?: Tela }

const PASSOS: Passo[] = [
  {
    titulo: 'Bem-vindo à Monedas! 👛',
    texto: 'Aqui você descobre quanto ainda dá pra gastar no mês, sozinho ou com seu amor. Bora conhecer em 1 minuto?',
  },
  {
    tela: 'inicio',
    titulo: 'Quanto dinheiro vocês têm',
    texto: 'O número grande é o que vocês têm agora: o que entrou, menos o que saiu. No mês novo, o app pergunta o que aconteceu com o que sobrou (ou faltou).',
  },
  {
    tela: 'entradas',
    titulo: 'Anote o que entrou 💰',
    texto: 'Salário, corrida, freela, Pix… Recebe fixo? Marque "Entra todo mês" e ela entra sozinha. Recebe variado? Anote cada entrada quando cair.',
  },
  {
    tela: 'gastos',
    titulo: 'Anote cada gasto',
    texto: 'Coloque com o quê, quanto, o dia e a categoria (escolha uma ou crie uma nova ali mesmo). Parcelado ou de todo mês (aluguel)? Escolha ali. Categoria nova pede o dia que vence, uma vez só. Errou? Toque no gasto pra editar.',
  },
  {
    tela: 'categorias',
    titulo: 'Pra onde foi o dinheiro',
    texto: 'A pizza mostra quanto foi pra cada categoria. Cada categoria tem um dia de vencimento: no Início, os gastos dela viram uma conta só. Bolinha marca pago, o nome mostra o que tem dentro.',
  },
  {
    tela: 'conta',
    titulo: 'Use a dois 💑',
    texto: 'Em Conta, toque em "Convidar" e mande o link pelo WhatsApp. Quando a pessoa entrar, vocês usam a mesma carteira, ao mesmo tempo.',
  },
  {
    tela: 'conta',
    titulo: 'Pronto! 🎉',
    texto: 'Também é em Conta que você desliga os sons e pode rever este tutorial quando quiser.',
  },
]

type Props = {
  /** Abre a tela do passo atual (e acende o botão dela no menu). */
  aoMostrar: (tela: Tela | null) => void
  /** Fecha. `irPara` = tela pra abrir no fim. */
  aoFechar: (irPara?: Tela) => void
}

export default function Tutorial({ aoMostrar, aoFechar }: Props) {
  const [i, setI] = useState(0)
  const passo = PASSOS[i]
  const ultimo = i === PASSOS.length - 1
  const principal = useRef<HTMLButtonElement>(null)

  // Toda vez que muda de passo: abre a tela dele e foca no botão principal
  useEffect(() => {
    aoMostrar(passo.tela ?? null)
    principal.current?.focus()
  }, [passo, aoMostrar])

  // Esc fecha
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])

  function irPara(j: number) {
    tocar('popup')
    setI(j)
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/55 flex items-end justify-center p-4 pb-28">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-titulo"
        className="entra-de-baixo w-full max-w-md bg-couro border-2 border-dourado rounded-3xl p-5 shadow-2xl"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-dourado">
          Passo {i + 1} de {PASSOS.length}
        </p>
        <h2 id="tutorial-titulo" className="text-xl font-extrabold mt-1 mb-2">
          {passo.titulo}
        </h2>
        <p className="text-creme/85 leading-relaxed">{passo.texto}</p>

        {/* bolinhas: a do passo atual fica comprida */}
        <div className="flex gap-1.5 my-4" aria-hidden="true">
          {PASSOS.map((p, j) => (
            <span key={p.titulo} className={`h-2 rounded-full transition-all ${j === i ? 'w-6 bg-dourado' : 'w-2 bg-couro-claro'}`} />
          ))}
        </div>

        <div className="flex items-center gap-2">
          {!ultimo && (
            <button type="button" onClick={() => aoFechar()} className="text-sm text-creme/60 underline underline-offset-4">
              Pular
            </button>
          )}
          <span className="flex-1" />
          {i > 0 && (
            <button type="button" onClick={() => irPara(i - 1)} className="rounded-xl px-4 py-2.5 bg-couro-claro font-bold">
              Voltar
            </button>
          )}
          {ultimo ? (
            <button ref={principal} type="button" onClick={() => aoFechar('gastos')} className="rounded-xl px-4 py-2.5 bg-roxo font-bold">
              Anotar meu 1º gasto
            </button>
          ) : (
            <button ref={principal} type="button" onClick={() => irPara(i + 1)} className="rounded-xl px-5 py-2.5 bg-roxo font-bold">
              Próximo
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
