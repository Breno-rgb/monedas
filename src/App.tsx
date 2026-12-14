import { useEffect, useState } from 'react'
import type { Usuario } from './lib/tipos'
import { dados, recadoDoLink } from './lib/dados'
import { conviteGuardado, guardarConvite } from './lib/aparelho'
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

  if (conferindo) return null
  if (senhaNova) return <NovaSenha aoTerminar={() => setSenhaNova(false)} />
  if (!usuario) return <Entrar quemConvidou={quemConvidou} recado={recadoDoLink?.erro ? recadoDoLink.texto : null} />
  // key: se trocar de pessoa, a Carteira começa do zero
  return <Carteira key={usuario.id} usuario={usuario} quemConvidou={quemConvidou} recado={recadoDoLink?.erro ? null : (recadoDoLink?.texto ?? null)} />
}
