// SONS do app. Os arquivos ficam em public/sons/.
//
// Usa a "Web Audio" do navegador em vez de <audio>, porque ela toca na hora,
// sem atraso, e dá pra tocar o mesmo som várias vezes seguidas.
//
// Regra dos navegadores: som só pode tocar depois que a pessoa tocou na tela
// pelo menos uma vez. Por isso o "aparelho de som" só liga no 1º toque.

import { sonsLigados } from './aparelho'

export type Som =
  | 'anotar' // anotou um gasto
  | 'apagar' // apagou um gasto ou categoria
  | 'trocar-tela' // menu de baixo e troca de mês
  | 'popup' // passos do tutorial e cartões que aparecem
  | 'alerta' // o gasto fez a categoria passar do limite
  | 'aviso-parceiro' // a outra pessoa anotou algo (tempo real)
  | 'ziper-login' // entrou na conta: a carteira abrindo
  | 'email-enviado' // mandou o e-mail de recuperar a senha

const TODOS: Som[] = ['anotar', 'apagar', 'trocar-tela', 'popup', 'alerta', 'aviso-parceiro', 'ziper-login', 'email-enviado']

// iPhone: "ambient" = o som do app toca JUNTO com a música (não pausa o Spotify)
// e respeita a chave do silencioso, igual som de teclado.
const sessaoDeAudio = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
if (sessaoDeAudio) sessaoDeAudio.type = 'ambient'

let aparelho: AudioContext | null = null
const carregados = new Map<Som, Promise<AudioBuffer | null>>()

// Liga o aparelho de som e carrega todos os arquivos (uma vez só)
function ligar() {
  if (aparelho) return aparelho
  try {
    aparelho = new AudioContext()
  } catch {
    return null // navegador sem Web Audio: o app segue mudo
  }
  for (const som of TODOS) {
    const ctx = aparelho
    carregados.set(
      som,
      fetch(`/sons/${som}.mp3`)
        .then(r => r.arrayBuffer())
        .then(bytes => ctx.decodeAudioData(bytes))
        .catch(() => null),
    )
  }
  return aparelho
}

// "Destrava" o som a cada toque na tela. O celular (principalmente iPhone) só deixa
// o som começar DENTRO de um toque; depois de destravado, toca até depois de esperar o banco.
function destravar() {
  const ctx = ligar()
  if (!ctx || ctx.state === 'running') return
  ctx.resume().catch(() => {})
  // toca um "nada" de 1 amostra: é o que o iPhone precisa pra liberar
  const vazio = ctx.createBufferSource()
  vazio.buffer = ctx.createBuffer(1, 1, 22050)
  vazio.connect(ctx.destination)
  vazio.start()
}
if (typeof window !== 'undefined') {
  for (const evento of ['pointerdown', 'touchend', 'click', 'keydown']) {
    window.addEventListener(evento, destravar, { capture: true, passive: true })
  }
}

/** Pro botão "Testar som": em que estado está o aparelho de som. */
export function estadoDoSom() {
  if (!sonsLigados()) return 'Sons desligados no app'
  if (!aparelho) return 'Ainda não ligou (toque na tela)'
  return aparelho.state === 'running' ? 'Ligado ✓' : `Travado (${aparelho.state})`
}

export async function tocar(som: Som) {
  if (!sonsLigados()) return
  const ctx = ligar()
  if (!ctx) return
  if (ctx.state !== 'running') await ctx.resume().catch(() => {})
  const buffer = await carregados.get(som)
  if (!buffer) return
  const fonte = ctx.createBufferSource()
  fonte.buffer = buffer
  const volume = ctx.createGain()
  volume.gain.value = 0.8
  fonte.connect(volume).connect(ctx.destination)
  fonte.start()
}
