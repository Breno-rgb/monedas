// Cartão "Entrar com Face ID / digital" (na tela Conta).
// Ativar = cria uma "passkey" guardada no celular (no iPhone, no Chaveiro do iCloud).
// Depois, na tela de entrar, é só tocar em "Entrar com Face ID" e olhar pro celular.
import { useEffect, useState } from 'react'
import { dados } from '../lib/dados'
import { dataCurta } from '../lib/datas'
import { ehIphone } from '../lib/instalar'
import { tocar } from '../lib/sons'

export default function FaceId() {
  const [lista, setLista] = useState<{ id: string; nome: string; criadoEm: string }[] | null>(null)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const nomeDoJeito = ehIphone() ? 'Face ID' : 'digital ou rosto'

  const carregar = () => dados.listarFaceIds().then(setLista).catch(() => setLista([]))
  useEffect(() => {
    if (dados.faceIdDisponivel()) carregar()
  }, [])

  if (!dados.faceIdDisponivel()) return null

  async function ativar() {
    setErro('')
    setOk('')
    setOcupado(true)
    try {
      await dados.ativarFaceId()
      tocar('anotar')
      setOk(`Pronto! Da próxima vez, toque em "Entrar com ${nomeDoJeito}".`)
      await carregar()
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  async function remover(id: string) {
    if (!window.confirm('Tirar esse acesso? Pra entrar por ele de novo, vai precisar ativar outra vez.')) return
    try {
      await dados.removerFaceId(id)
      tocar('apagar')
      await carregar()
    } catch (falha) {
      setErro((falha as Error).message)
    }
  }

  return (
    <section className="bg-couro rounded-3xl p-5 flex flex-col gap-3">
      <h2 className="font-bold text-lg">🔐 Entrar com {nomeDoJeito}</h2>
      <p className="text-sm text-creme/80">Ative uma vez neste celular e entre sem digitar a senha.</p>
      {lista && lista.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {lista.map(p => (
            <li key={p.id} className="flex items-center gap-2 bg-couro-escuro/60 rounded-xl px-3 py-2">
              <span className="flex-1 truncate">✓ {p.nome}</span>
              <span className="text-xs text-creme/50">{dataCurta(p.criadoEm.slice(0, 10))}</span>
              <button onClick={() => remover(p.id)} className="text-creme/40 px-1" aria-label={`Tirar ${p.nome}`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <button onClick={ativar} disabled={ocupado} className="botao-3d bg-dourado text-couro-escuro rounded-xl py-3 font-bold disabled:opacity-60">
        {ocupado ? 'Aguarde…' : lista && lista.length > 0 ? 'Ativar em outro aparelho' : `Ativar ${nomeDoJeito} neste celular`}
      </button>
      {ok && <p role="status" className="text-sm text-dourado-claro">{ok}</p>}
      {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
    </section>
  )
}
