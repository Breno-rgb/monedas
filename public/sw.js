// Service worker do Monedas: o "porteiro" entre o app e a internet.
// Guarda o app pra ele abrir mesmo sem internet (os gastos ficam no aparelho).
// Estratégia: tenta a internet primeiro; se não tiver, usa a cópia guardada.

const CACHE = 'monedas-v1'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n)))),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== location.origin) return
  evento.respondWith(
    fetch(pedido)
      .then((resposta) => {
        const copia = resposta.clone()
        caches.open(CACHE).then((cache) => cache.put(pedido, copia))
        return resposta
      })
      .catch(() => caches.match(pedido).then((guardado) => guardado || caches.match('/'))),
  )
})
