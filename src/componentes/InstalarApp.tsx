// Cartão "Instalar no celular" (fica na tela Conta). Mostra o jeito certo pra cada celular.
import { useEffect, useState } from 'react'
import { aoMudar, ehAndroid, ehIphone, instalar, jaInstalado, podeInstalar } from '../lib/instalar'

export default function InstalarApp() {
  const [pode, setPode] = useState(podeInstalar())
  const [temApk, setTemApk] = useState(false) // o arquivo /monedas.apk existe no site?
  useEffect(() => aoMudar(() => setPode(podeInstalar())), [])
  useEffect(() => {
    if (!ehAndroid()) return
    fetch('/monedas.apk', { method: 'HEAD' })
      .then(r => setTemApk(r.ok && !(r.headers.get('content-type') ?? '').includes('html')))
      .catch(() => {})
  }, [])

  if (jaInstalado()) {
    return (
      <section className="bg-couro rounded-3xl p-5">
        <h2 className="font-bold text-lg">📲 App instalado</h2>
        <p className="text-sm text-creme/70 mt-1">Você já está usando a Monedas como app. ✓</p>
      </section>
    )
  }

  return (
    <section className="bg-couro rounded-3xl p-5 flex flex-col gap-3">
      <h2 className="font-bold text-lg">📲 Instalar no celular</h2>
      {ehIphone() ? (
        <ol className="text-sm text-creme/85 flex flex-col gap-1.5 list-decimal pl-5">
          <li>
            Abra este site no <b>Safari</b> (é onde a opção sempre aparece).
          </li>
          <li>
            Toque no botão <b>Compartilhar</b> (o quadradinho com a setinha pra cima ⬆️).
          </li>
          <li>
            Role e toque em <b>"Adicionar à Tela de Início"</b> → <b>Adicionar</b>.
          </li>
        </ol>
      ) : pode ? (
        <>
          <p className="text-sm text-creme/80">Vira um ícone na tela e abre igual app, sem a barra do navegador.</p>
          <button onClick={() => instalar()} className="bg-dourado text-couro-escuro rounded-xl py-3 font-bold botao-3d">
            Instalar app
          </button>
        </>
      ) : (
        <p className="text-sm text-creme/80">
          No Chrome, toque no menu <b>⋮</b> (canto de cima) e depois em <b>"Instalar app"</b> ou <b>"Adicionar à tela inicial"</b>.
        </p>
      )}
      {temApk && (
        <a href="/monedas.apk" download className="text-sm text-dourado-claro underline underline-offset-4 text-center">
          Ou baixar o arquivo do app pra Android (APK)
        </a>
      )}
    </section>
  )
}
