// Cartão "Entrar com Face ID / digital" (na tela Conta).
// Ativar = cria uma "passkey" guardada no celular (no iPhone, no Chaveiro do iCloud).
// Depois, na tela de entrar, é só tocar em "Entrar com Face ID" e olhar pro celular.
import { useEffect, useState } from 'react'
import { dados } from '../lib/dados'
import { dataCurta } from '../lib/datas'
import { ehIphone } from '../lib/instalar'
import { tocar } from '../lib/sons'
import { bloqueioLigado, ligarBloqueio } from '../lib/aparelho'

export default function FaceId() {
  const [lista, setLista] = useState<{ id: string; nome: string; criadoEm: string }[] | null>(null)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [cadeado, setCadeado] = useState(bloqueioLigado()) // pedir Face ID toda vez que abrir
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
      ligarBloqueio(true) // já liga o cadeado: é pra isso que a pessoa ativou
      setCadeado(true)
      setOk(`Pronto! Agora o app pede o ${nomeDoJeito} toda vez que abrir.`)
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
      const restantes = await dados.listarFaceIds()
      setLista(restantes)
      if (restantes.length === 0) {
        ligarBloqueio(false) // sem Face ID cadastrado, não dá pra destrancar: desliga o cadeado
        setCadeado(false)
      }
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
      {lista && lista.length > 0 && (
        <label className="flex items-center justify-between gap-3">
          <span>
            <b>Pedir {nomeDoJeito} toda vez</b>
            <span className="block text-sm text-creme/60">Ao abrir o app e ao voltar depois de 1 minuto</span>
          </span>
          <button
            role="switch"
            aria-checked={cadeado}
            onClick={() => {
              ligarBloqueio(!cadeado)
              setCadeado(!cadeado)
              tocar('popup')
            }}
            className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${cadeado ? 'bg-dourado' : 'bg-couro-claro'}`}
          >
            <span className={`block w-6 h-6 rounded-full bg-creme transition-transform ${cadeado ? 'translate-x-6' : ''}`} />
          </button>
        </label>
      )}
      <button onClick={ativar} disabled={ocupado} className="botao-3d bg-dourado text-couro-escuro rounded-xl py-3 font-bold disabled:opacity-60">
        {ocupado ? 'Aguarde…' : lista && lista.length > 0 ? 'Ativar em outro aparelho' : `Ativar ${nomeDoJeito} neste celular`}
      </button>
      {ok && <p role="status" className="text-sm text-dourado-claro">{ok}</p>}
      {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
    </section>
  )
}
