// Enfeites de NATAL: neve caindo e a touca do Noel no cartão principal.
// Quem decide QUANDO aparecem é o ehNatal(), em lib/natal.ts.

// Flocos sorteados UMA vez (fora do componente), pra não mudarem a cada desenho da tela
const FLOCOS = Array.from({ length: 28 }, (_, i) => ({
  esquerda: (i * 37) % 100, // espalha pela largura sem sorteio (sempre igual)
  tamanho: 3 + ((i * 7) % 5),
  duracao: 9 + ((i * 13) % 10),
  atraso: -((i * 11) % 18), // negativo = já começa no meio da queda
  balanco: 10 + ((i * 5) % 25),
}))

export function Neve() {
  return (
    <div className="neve" aria-hidden="true">
      {FLOCOS.map((f, i) => (
        <span
          key={i}
          style={{
            left: `${f.esquerda}%`,
            width: f.tamanho,
            height: f.tamanho,
            animationDuration: `${f.duracao}s`,
            animationDelay: `${f.atraso}s`,
            ['--balanco' as string]: `${f.balanco}px`,
          }}
        />
      ))}
    </div>
  )
}

// A touca do Noel, pendurada no canto do cartão principal
export function Touca() {
  return (
    <svg className="touca" viewBox="0 0 120 110" aria-hidden="true">
      {/* corpo vermelho, caindo pro lado */}
      <path d="M14 78 C 22 40, 52 10, 86 14 C 100 16, 108 30, 104 48 C 98 40, 88 36, 80 42 C 70 52, 70 66, 74 80 Z" fill="#C8202F" />
      <path d="M30 74 C 40 46, 60 26, 84 24 C 70 34, 62 52, 62 76 Z" fill="#E0323F" opacity=".7" />
      {/* pompom */}
      <circle cx="102" cy="54" r="12" fill="#FFF8F0" />
      <circle cx="98" cy="50" r="4" fill="#FFFFFF" />
      {/* barra branca de pelúcia */}
      <rect x="6" y="70" width="80" height="24" rx="12" fill="#FFF8F0" transform="rotate(-8 46 82)" />
      <path d="M14 80 q 6 -5 12 0 t 12 0 t 12 0 t 12 0 t 12 0" stroke="#E9DCCB" strokeWidth="3" fill="none" transform="rotate(-8 46 82)" />
    </svg>
  )
}
