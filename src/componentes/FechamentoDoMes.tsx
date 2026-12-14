// Pop-up de FIM DE MÊS: aparece no mês novo e pergunta o que aconteceu com
// o dinheiro que sobrou (ou faltou) no mês passado. Pergunta uma vez só por mês
// (a resposta fica salva no banco, então o seu par não é perguntado de novo).
import { useState } from 'react'
import { paraNumero, reais } from '../lib/dinheiro'
import { nomeDoMes } from '../lib/datas'
import type { Conta } from '../lib/saldo'

type Props = {
  mes: string // o mês que fechou, ex: "2026-12"
  saldo: number // quanto sobrou (+) ou faltou (−) no fim dele
  onDecidir: (guardado: number) => void // quanto NÃO passa pro mês seguinte
  onConferir: (tela: 'gastos' | 'entradas') => void // "esqueci de anotar algo"
  onDepois: () => void
  contasAbertas: Conta[] // contas do mês que fechou que ficaram sem ✓
  onPagarTodas: () => void
}

export default function FechamentoDoMes({ mes, saldo, onDecidir, onConferir, onDepois, contasAbertas, onPagarTodas }: Props) {
  const [guardando, setGuardando] = useState(false) // abriu o campo "quanto guardou?"
  const [valor, setValor] = useState(reais(saldo))
  const [erro, setErro] = useState('')
  const nome = nomeDoMes(mes).split(' ')[0] // "Dezembro"
  const sobrou = saldo > 0

  function confirmarGuardado() {
    const numero = paraNumero(valor)
    if (isNaN(numero) || numero <= 0) return setErro('Coloque quanto você guardou.')
    if (numero > saldo) return setErro(`Só sobraram R$ ${reais(saldo)}.`)
    onDecidir(numero)
  }

  const botao = 'rounded-xl py-3 px-4 font-bold text-left'

  return (
    <div className="fixed inset-0 z-40 bg-black/55 flex items-end justify-center p-4 pb-28">
      <div role="dialog" aria-modal="true" aria-labelledby="fechamento-titulo" className="entra-de-baixo w-full max-w-md bg-couro border-2 border-dourado rounded-3xl p-5 flex flex-col gap-3">
        <p className="text-xs font-bold uppercase tracking-wider text-dourado">Fechando {nome}</p>
        <h2 id="fechamento-titulo" className="text-xl font-extrabold -mt-1">
          {sobrou ? `Sobraram R$ ${reais(saldo)} 🎉` : `Faltaram R$ ${reais(-saldo)} 😬`}
        </h2>
        {contasAbertas.length > 0 && (
          <div className="bg-couro-escuro/60 rounded-2xl p-3 text-sm flex flex-col gap-2">
            <p className="font-bold">Antes: {contasAbertas.length === 1 ? 'esta conta ficou' : 'estas contas ficaram'} sem ✓ de pago</p>
            <ul className="text-creme/80">
              {contasAbertas.map(c => (
                <li key={c.chave} className="flex justify-between gap-2">
                  <span className="truncate">{c.nome}</span>
                  <span>R$ {reais(c.valor)}</span>
                </li>
              ))}
            </ul>
            <button onClick={onPagarTodas} className="bg-dourado text-couro-escuro rounded-xl py-2 font-bold">
              Paguei {contasAbertas.length === 1 ? 'ela' : 'todas'} ✓
            </button>
          </div>
        )}
        <p className="text-creme/80 -mt-1">{sobrou ? 'O que aconteceu com esse dinheiro?' : 'O que aconteceu?'}</p>

        {sobrou && guardando ? (
          <>
            <label className="text-sm text-creme/70" htmlFor="guardado">Quanto vocês guardaram?</label>
            <input id="guardado" value={valor} onChange={e => setValor(e.target.value)} inputMode="decimal" className="bg-couro-claro rounded-xl px-4 py-3" />
            {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
            <button onClick={confirmarGuardado} className="bg-dourado text-couro-escuro rounded-xl py-3 font-bold">Confirmar</button>
            <button onClick={() => setGuardando(false)} className="text-creme/60 underline underline-offset-4">Voltar</button>
          </>
        ) : sobrou ? (
          <>
            <button onClick={() => onDecidir(0)} className={`${botao} bg-roxo`}>
              Sobrou mesmo <span className="block text-sm font-normal text-creme/80">Passa pro mês seguinte</span>
            </button>
            <button onClick={() => setGuardando(true)} className={`${botao} bg-dourado text-couro-escuro`}>
              Guardei 🐷 <span className="block text-sm font-normal">Tira da conta e soma no "guardado"</span>
            </button>
            <button onClick={() => onConferir('gastos')} className={`${botao} bg-couro-claro`}>
              Esqueci de anotar um gasto <span className="block text-sm font-normal text-creme/70">Abre os gastos de {nome}</span>
            </button>
          </>
        ) : (
          <>
            <button onClick={() => onDecidir(0)} className={`${botao} bg-roxo`}>
              Faltou mesmo <span className="block text-sm font-normal text-creme/80">Desconta do mês seguinte</span>
            </button>
            <button onClick={() => onDecidir(saldo)} className={`${botao} bg-dourado text-couro-escuro`}>
              Cobri com a reserva <span className="block text-sm font-normal">O mês seguinte começa do zero</span>
            </button>
            <button onClick={() => onConferir('entradas')} className={`${botao} bg-couro-claro`}>
              Esqueci de anotar uma entrada <span className="block text-sm font-normal text-creme/70">Abre as entradas de {nome}</span>
            </button>
          </>
        )}
        {!guardando && (
          <button onClick={onDepois} className="text-creme/60 underline underline-offset-4">
            Depois
          </button>
        )}
      </div>
    </div>
  )
}
