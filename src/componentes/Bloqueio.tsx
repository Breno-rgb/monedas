// Tela de CADEADO: aparece ao abrir o app (ou ao voltar depois de 1 minuto fora),
// quando a pessoa ligou "Pedir Face ID toda vez" em Conta.
// O iPhone só deixa o Face ID começar com um toque, por isso tem o botão.
import { useState } from 'react'
import { dados } from '../lib/dados'
import { ehIphone } from '../lib/instalar'
import { tocar } from '../lib/sons'

export default function Bloqueio({ onAbrir }: { onAbrir: () => void }) {
  const [erro, setErro] = useState('')
  const [tentando, setTentando] = useState(false)
  const jeito = ehIphone() ? 'Face ID' : 'digital / rosto'

  async function desbloquear() {
    setErro('')
    setTentando(true)
    try {
      await dados.entrarComFaceId() // confere o rosto/digital com o servidor
      tocar('ziper-login') // a carteira abrindo 👛
      onAbrir()
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setTentando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-couro-escuro flex flex-col items-center justify-center gap-5 px-6 text-center">
      <img src="/icone.svg" alt="" className="w-20 h-20" />
      <div>
        <h1 className="text-3xl font-extrabold">
          Mone<span className="text-dourado">das</span>
        </h1>
        <p className="text-creme/70 mt-1">Carteira fechada 🔒</p>
      </div>
      <button onClick={desbloquear} disabled={tentando} className="botao-3d bg-dourado text-couro-escuro rounded-2xl px-8 py-4 font-bold text-lg disabled:opacity-60">
        {tentando ? 'Olhe pro celular…' : `🔐 Desbloquear com ${jeito}`}
      </button>
      {erro && <p role="alert" className="text-sm text-perigo font-bold max-w-xs">{erro}</p>}
      <button onClick={() => dados.sair()} className="text-sm text-creme/60 underline underline-offset-4">
        Entrar com a senha
      </button>
    </div>
  )
}
