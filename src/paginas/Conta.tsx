// Tela Conta: carteira a dois (convite), sons, tutorial e sair.
import { useState } from 'react'
import type { Membro, Usuario } from '../lib/tipos'
import { ligarSons, sonsLigados } from '../lib/aparelho'
import { estadoDoSom, tocar } from '../lib/sons'
import InstalarApp from '../componentes/InstalarApp'
import FaceId from '../componentes/FaceId'

type Props = {
  usuario: Usuario
  membros: Membro[]
  onCriarConvite: () => Promise<string> // devolve o código do convite
  onSairDaCarteira: () => void
  onVerTutorial: () => void
  onSair: () => void
  onAbrirRoles: () => void
}

export default function Conta({ usuario, membros, onCriarConvite, onSairDaCarteira, onVerTutorial, onSair, onAbrirRoles }: Props) {
  // MEMÓRIA desta tela
  const [link, setLink] = useState('') // link do convite, depois de criado
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState('')
  const [criando, setCriando] = useState(false)
  const [sons, setSons] = useState(sonsLigados())
  const [teste, setTeste] = useState('') // resultado do "Testar som"

  // CONTAS
  const par = membros.find(m => m.usuarioId !== usuario.id) // a outra pessoa, se tiver
  const mensagem = `Bora controlar nossos gastos juntos no Monedas? 👛 Entra por aqui: ${link}`

  // AÇÕES
  async function criarConvite() {
    setErro('')
    setCriando(true)
    try {
      const codigo = await onCriarConvite()
      setLink(`${window.location.origin}/?convite=${codigo}`)
      tocar('popup')
    } catch (falha) {
      setErro((falha as Error).message)
    } finally {
      setCriando(false)
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem)
      setCopiado(true)
    } catch {
      setErro('Não deu pra copiar. Segure o dedo no link pra copiar.')
    }
  }

  function trocarSons() {
    ligarSons(!sons)
    setSons(!sons)
    if (!sons) tocar('popup') // tocou = está ligado
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="bg-couro rounded-3xl p-5">
        <p className="text-sm text-creme/60">Você entrou como</p>
        <p className="font-bold text-lg">{usuario.nome}</p>
        <p className="text-sm text-creme/60 break-all">{usuario.email}</p>
      </section>

      {/* Carteira a dois */}
      <section className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5 flex flex-col gap-3">
        <h2 className="font-bold text-lg">Carteira a dois 💑</h2>

        {par ? (
          <>
            <p className="text-creme/85">
              Você e <b className="text-dourado-claro">{par.nome || 'seu par'}</b> usam esta carteira juntos. O que um anota, aparece na hora pro outro.
            </p>
            <button onClick={onSairDaCarteira} className="text-sm text-perigo underline underline-offset-4 self-start">
              Sair da carteira compartilhada
            </button>
          </>
        ) : link ? (
          <>
            <p className="text-creme/85">Convite pronto! Mande pro seu par. O link vale 7 dias e serve pra 1 pessoa.</p>
            <p className="bg-couro-escuro/60 rounded-xl px-3 py-2 text-xs break-all text-creme/70">{link}</p>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
              target="_blank"
              rel="noreferrer"
              className="bg-[#25D366] text-couro-escuro rounded-xl py-3 font-bold text-center"
            >
              Mandar no WhatsApp
            </a>
            <button onClick={copiar} className="bg-couro-claro rounded-xl py-3 font-bold">
              {copiado ? 'Copiado ✓' : 'Copiar convite'}
            </button>
          </>
        ) : (
          <>
            <p className="text-creme/85">
              Convide seu par pra usar a <b>mesma carteira</b>, cada um na sua conta. Vocês veem e anotam os mesmos gastos, ao mesmo tempo.
            </p>
            <button onClick={criarConvite} disabled={criando} className="bg-roxo rounded-xl py-3 font-bold disabled:opacity-60">
              {criando ? 'Criando…' : 'Convidar'}
            </button>
          </>
        )}
        {erro && <p role="alert" className="text-sm text-perigo font-bold">{erro}</p>}
      </section>

      {/* Rolê com amigos */}
      <section className="bg-couro rounded-3xl p-5 flex flex-col gap-3">
        <h2 className="font-bold text-lg">🎉 Rolê com amigos</h2>
        <p className="text-sm text-creme/80">
          Churrasco, praia, viagem… Lance quem pagou cada compra e o app diz quanto cada um gastou e quem manda Pix pra quem. Os amigos não precisam do app.
        </p>
        <button onClick={onAbrirRoles} className="botao-3d bg-roxo rounded-xl py-3 font-bold">
          Abrir rolês
        </button>
      </section>

      <InstalarApp />

      <FaceId />

      {/* Ajustes */}
      <section className="bg-couro rounded-3xl p-5 flex flex-col gap-4">
        <label className="flex items-center justify-between gap-3">
          <span>
            <b>Sons</b>
            <span className="block text-sm text-creme/60">Barulhinhos ao anotar, apagar e trocar de tela</span>
          </span>
          <button
            role="switch"
            aria-checked={sons}
            onClick={trocarSons}
            className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${sons ? 'bg-dourado' : 'bg-couro-claro'}`}
          >
            <span className={`block w-6 h-6 rounded-full bg-creme transition-transform ${sons ? 'translate-x-6' : ''}`} />
          </button>
        </label>
        <button
          onClick={async () => {
            await tocar('anotar')
            setTeste(estadoDoSom())
          }}
          className="bg-couro-claro rounded-xl py-3 font-bold"
        >
          Testar som 🔊
        </button>
        {teste && (
          <p className="text-sm text-creme/70 -mt-2 text-center">
            Aparelho de som: <b>{teste}</b>. Não ouviu? No iPhone, confira se o modo silencioso está desligado.
          </p>
        )}
        <button onClick={onVerTutorial} className="bg-couro-claro rounded-xl py-3 font-bold">
          Ver o tutorial de novo
        </button>
        <button onClick={onSair} className="text-creme/60 underline underline-offset-4">
          Sair da conta
        </button>
      </section>
    </div>
  )
}
