// Tela de entrada: entrar, criar conta ou recuperar a senha.
// Sons aqui só dois: o zíper quando entra e o "aviãozinho" quando o e-mail sai.
import { useState, type FormEvent } from 'react'
import { dados } from '../lib/dados'
import { marcarTutorialPendente } from '../lib/aparelho'
import { tocar } from '../lib/sons'
import { ehIphone } from '../lib/instalar'

type Modo = 'entrar' | 'cadastrar' | 'esqueci'

const campo = 'bg-couro-claro rounded-xl px-4 py-3 placeholder:text-creme/50 w-full'

type Props = {
  quemConvidou: string | null // nome de quem mandou o convite, se veio por link
  recado: string | null // aviso quando o link do e-mail venceu
}

export function Entrar({ quemConvidou, recado }: Props) {
  const [modo, setModo] = useState<Modo>(quemConvidou && !recado ? 'cadastrar' : 'entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)

  function trocar(m: Modo) {
    setModo(m)
    setErro('')
    setOk('')
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setOk('')
    setEnviando(true)
    try {
      if (modo === 'entrar') {
        await dados.entrar(email, senha)
        tocar('ziper-login')
      }
      if (modo === 'cadastrar') {
        if (nome.trim() === '') throw new Error('Coloque seu nome (é ele que aparece pro seu par).')
        marcarTutorialPendente() // antes, porque ao cadastrar a pessoa já pode entrar direto
        const { precisaConfirmar } = await dados.cadastrar(nome, email, senha)
        if (precisaConfirmar) setOk('Conta criada! Mandamos um link pro seu e-mail. Clique nele e depois entre aqui.')
        else tocar('ziper-login')
      }
      if (modo === 'esqueci') {
        await dados.esqueciSenha(email)
        tocar('email-enviado')
        setOk('Pronto! Se esse e-mail tiver conta, chegou um link pra criar uma senha nova. Olhe também o spam.')
      }
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  // Face ID / digital: só funciona depois de ativar em Conta (uma vez por celular)
  async function entrarComFaceId() {
    setErro('')
    setEnviando(true)
    try {
      await dados.entrarComFaceId()
      tocar('ziper-login')
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  const titulo = { entrar: 'Entrar', cadastrar: 'Criar conta', esqueci: 'Recuperar senha' }[modo]

  return (
    <div className="min-h-screen flex flex-col justify-center px-4 py-10">
      <div className="max-w-sm w-full mx-auto">
        <div className="text-center mb-6">
          <img src="/icone.svg" alt="" className="w-16 h-16 mx-auto mb-3" />
          <h1 className="text-3xl font-extrabold">
            Mone<span className="text-dourado">das</span>
          </h1>
          <p className="text-creme/70 mt-1">Quanto ainda dá pra gastar no mês?</p>
        </div>

        {recado && (
          <div role="status" className="bg-dourado/15 border border-dourado rounded-2xl p-4 mb-4 text-center text-dourado-claro">
            {recado}
          </div>
        )}

        {quemConvidou && (
          <div className="bg-roxo/30 border border-roxo rounded-2xl p-4 mb-4 text-center">
            <b>{quemConvidou}</b> te chamou pra dividir a carteira 💑
            <p className="text-sm text-creme/70 mt-1">Crie sua conta (ou entre) pra aceitar.</p>
          </div>
        )}

        <form onSubmit={enviar} noValidate className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5 flex flex-col gap-3">
          <h2 className="font-bold text-lg">{titulo}</h2>
          {dados.modo === 'demo' && (
            <p className="text-xs text-dourado-claro/80 -mt-1">Modo demonstração: a conta fica só neste navegador.</p>
          )}

          {modo === 'cadastrar' && (
            <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Seu nome" autoComplete="given-name" maxLength={40} className={campo} />
          )}
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="E-mail" autoComplete="email" className={campo} />
          {modo !== 'esqueci' && (
            <input
              type="password"
              value={senha}
              onChange={e => setSenha(e.target.value)}
              placeholder={modo === 'cadastrar' ? 'Senha (mínimo 6 caracteres)' : 'Senha'}
              autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'}
              className={campo}
            />
          )}

          {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
          {ok && <p role="status" className="text-sm text-dourado-claro">{ok}</p>}

          <button disabled={enviando} className="bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
            {enviando ? 'Aguarde…' : modo === 'esqueci' ? 'Mandar link pro e-mail' : titulo}
          </button>

          {modo === 'entrar' && dados.faceIdDisponivel() && (
            <button type="button" onClick={entrarComFaceId} disabled={enviando} className="bg-couro-claro rounded-xl py-3 font-bold disabled:opacity-60">
              🔐 Entrar com {ehIphone() ? 'Face ID' : 'digital / rosto'}
            </button>
          )}

          <div className="flex justify-between text-sm text-creme/70 pt-1">
            {modo === 'entrar' ? (
              <>
                <button type="button" onClick={() => trocar('cadastrar')} className="underline underline-offset-4">Criar conta</button>
                <button type="button" onClick={() => trocar('esqueci')} className="underline underline-offset-4">Esqueci a senha</button>
              </>
            ) : (
              <button type="button" onClick={() => trocar('entrar')} className="underline underline-offset-4">Já tenho conta</button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

/** Aparece quando a pessoa volta pelo link do e-mail de "esqueci a senha". */
export function NovaSenha({ aoTerminar }: { aoTerminar: () => void }) {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      if (senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.')
      await dados.trocarSenha(senha)
      aoTerminar()
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-center px-4">
      <form onSubmit={enviar} className="max-w-sm w-full mx-auto bg-couro border-2 border-dashed border-dourado rounded-3xl p-5 flex flex-col gap-3">
        <h2 className="font-bold text-lg">Criar senha nova</h2>
        <input type="password" value={senha} onChange={e => setSenha(e.target.value)} placeholder="Senha nova (mínimo 6)" autoComplete="new-password" className={campo} />
        {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
        <button disabled={enviando} className="bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
          {enviando ? 'Salvando…' : 'Salvar senha'}
        </button>
      </form>
    </div>
  )
}
