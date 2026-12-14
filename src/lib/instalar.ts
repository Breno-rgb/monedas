// INSTALAR O APP no celular (o site vira um ícone na tela, abre sem a barra do navegador).
//  - Android/Chrome: o navegador avisa "dá pra instalar" (evento beforeinstallprompt).
//    A gente guarda esse aviso e mostra um botão "Instalar app" na tela Conta.
//  - iPhone: não tem esse aviso. A pessoa instala pelo Safari: Compartilhar → "Adicionar à Tela de Início".
// Este arquivo é importado no main.tsx pra começar a escutar logo que o app abre.

type AvisoDeInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let aviso: AvisoDeInstalar | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach(f => f())

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault() // segura o aviso pra mostrar no nosso botão
  aviso = e as AvisoDeInstalar
  avisar()
})
window.addEventListener('appinstalled', () => {
  aviso = null
  avisar()
})

export const podeInstalar = () => aviso !== null

export async function instalar() {
  if (!aviso) return false
  await aviso.prompt()
  const { outcome } = await aviso.userChoice
  aviso = null
  avisar()
  return outcome === 'accepted'
}

export function aoMudar(f: () => void) {
  ouvintes.add(f)
  return () => {
    ouvintes.delete(f)
  }
}

// Já está aberto como app instalado?
export const jaInstalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const ehAndroid = () => /Android/.test(navigator.userAgent)
