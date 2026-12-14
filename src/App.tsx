import { useEffect, useState } from 'react'
import type { Usuario } from './lib/tipos'
import { dados, recadoDoLink } from './lib/dados'
import { bloqueioLigado, conviteGuardado, guardarConvite } from './lib/aparelho'
import Bloqueio from './componentes/Bloqueio'
import { Entrar, NovaSenha } from './paginas/Entrar'
import Carteira from './Carteira'

// O App agora é o "PORTEIRO": só decide QUEM está entrando.
//  - ninguém logado        → tela de Entrar
//  - voltou pelo link de "esqueci a senha" → tela de senha nova
//  - logado                → abre a Carteira (o "gerente", que cuida do resto)

export default function App() {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [conferindo, setConferindo] = useState(true) // ainda vendo se tem alguém logado
  const [senhaNova, setSenhaNova] = useState(false)
  const [quemConvidou, setQuemConvidou] = useState<string | null>(null)
  // Cadeado: começa trancado se a pessoa ligou "Pedir Face ID toda vez" neste celular
  const [trancado, setTrancado] = useState(() => bloqueioLigado())

  // 1. Chegou por um link de convite? (monedas.app/?convite=abc...)
  useEffect(() => {
    const codigo = new URLSearchParams(window.location.search).get('convite')
    if (codigo) {
      guardarConvite(codigo) // guarda até a pessoa entrar
      window.history.replaceState(null, '', '/') // limpa o endereço
    }
    const guardado = conviteGuardado()
    if (guardado) dados.verConvite(guardado).then(setQuemConvidou)
  }, [])

  // 2. Tem alguém logado? E fica escutando: entrou, saiu, veio trocar a senha.
  useEffect(() => {
    dados.sessaoAtual().then(u => {
      setUsuario(u)
      setConferindo(false)
    })
    return dados.aoMudarSessao((u, evento) => {
      if (evento === 'recuperar-senha') setSenhaNova(true)
      // Só troca se for outra pessoa (o Supabase avisa "entrou" de novo às vezes)
      setUsuario(atual => (atual?.id === u?.id ? atual : u))
    })
  }, [])

  // Saiu do app e voltou depois de 1 minuto? Tranca de novo.
  useEffect(() => {
    let saiuEm = 0
    const mudou = () => {
      if (document.visibilityState === 'hidden') saiuEm = Date.now()
      else if (saiuEm && Date.now() - saiuEm > 60_000 && bloqueioLigado()) setTrancado(true)
    }
    document.addEventListener('visibilitychange', mudou)
    return () => document.removeEventListener('visibilitychange', mudou)
  }, [])

  if (conferindo) return null
  if (senhaNova) return <NovaSenha aoTerminar={() => setSenhaNova(false)} />
  if (!usuario) return <Entrar quemConvidou={quemConvidou} recado={recadoDoLink?.erro ? recadoDoLink.texto : null} />
  // key: se trocar de pessoa, a Carteira começa do zero
  return (
    <>
      <Carteira key={usuario.id} usuario={usuario} quemConvidou={quemConvidou} recado={recadoDoLink?.erro ? null : (recadoDoLink?.texto ?? null)} />
      {trancado && bloqueioLigado() && <Bloqueio onAbrir={() => setTrancado(false)} />}
    </>
  )
}
