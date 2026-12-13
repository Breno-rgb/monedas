import { useState } from 'react'
import type { Categoria, Gasto } from '../lib/tipos'
import { paraNumero, reais } from '../lib/dinheiro'
import Pizza from '../componentes/Pizza'

// Tela de categorias: gráfico de pizza do mês + limites que dá pra editar.

type Props = {
  gastosDoMes: Gasto[]
  categorias: Categoria[]
  onMudarLimite: (id: string, limite: number) => void
  onAdicionar: (nome: string, limite: number) => void
  onApagar: (id: string) => void
}

export default function Categorias({ gastosDoMes, categorias, onMudarLimite, onAdicionar, onApagar }: Props) {
  // MEMÓRIA desta tela: o formulário de categoria nova
  const [nome, setNome] = useState('')
  const [limite, setLimite] = useState('')

  // CONTAS: quanto foi gasto em cada categoria (as fatias da pizza)
  const fatias = categorias
    .map(c => ({
      nome: c.nome,
      cor: c.cor,
      valor: gastosDoMes.filter(g => g.categoriaId === c.id).reduce((soma, g) => soma + g.valor, 0),
    }))
    .filter(f => f.valor > 0)

  function adicionar() {
    const numero = paraNumero(limite)
    if (nome.trim() === '' || isNaN(numero) || numero < 0) return
    onAdicionar(nome.trim(), numero)
    setNome('')
    setLimite('')
  }

  const campo = 'bg-couro-claro rounded-xl px-4 py-3 placeholder:text-creme/50 w-full'

  return (
    <div className="flex flex-col gap-5">
      <section className="bg-couro border-2 border-dashed border-dourado rounded-3xl p-5">
        <h2 className="font-bold text-lg mb-4">Pra onde foi o dinheiro</h2>
        <Pizza fatias={fatias} />
        {fatias.length === 0 && <p className="text-sm text-creme/50 text-center mt-3">Anote um gasto pra ver o gráfico.</p>}
        <ul className="mt-5 flex flex-col gap-2">
          {fatias.map(f => (
            <li key={f.nome} className="flex justify-between text-sm">
              <span className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: f.cor }} />
                {f.nome}
              </span>
              <span>R$ {reais(f.valor)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-couro rounded-3xl p-5">
        <h3 className="font-bold mb-1">Limites por mês</h3>
        <p className="text-xs text-creme/50 mb-4">A soma dos limites é o quanto você pode gastar no mês.</p>
        <ul className="flex flex-col gap-3">
          {categorias.map(c => (
            <li key={c.id} className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.cor }} />
              <span className="flex-1 truncate">{c.nome}</span>
              <span className="text-creme/50 text-sm">R$</span>
              <CampoLimite valor={c.limite} onSalvar={limite => onMudarLimite(c.id, limite)} />
              {!c.fixa ? (
                <button onClick={() => onApagar(c.id)} className="text-creme/40 px-1" aria-label={`Apagar ${c.nome}`}>
                  ✕
                </button>
              ) : (
                <span className="w-5" />
              )}
            </li>
          ))}
        </ul>

        <form
          onSubmit={e => {
            e.preventDefault()
            adicionar()
          }}
          className="mt-5 pt-5 border-t border-dourado/30 flex flex-col gap-3"
        >
          <p className="font-bold text-sm">Nova categoria</p>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome (ex: Pet)" className={campo} />
            <input value={limite} onChange={e => setLimite(e.target.value)} placeholder="Limite" inputMode="decimal" className={campo} />
          </div>
          <button className="bg-roxo rounded-xl py-3 font-bold">Criar categoria</button>
        </form>
      </section>
    </div>
  )
}

// Campo do limite: enquanto digita, fica só aqui; quando sai do campo (ou aperta Enter),
// avisa o App pra salvar no banco. Assim não manda uma gravação por tecla.
function CampoLimite({ valor, onSalvar }: { valor: number; onSalvar: (limite: number) => void }) {
  const [texto, setTexto] = useState(String(valor).replace('.', ','))
  const [valorAntes, setValorAntes] = useState(valor)

  // Se o valor mudou lá fora (ex: o seu par mudou o limite), atualiza o campo
  if (valor !== valorAntes) {
    setValorAntes(valor)
    setTexto(String(valor).replace('.', ','))
  }

  function salvar() {
    const numero = Math.max(0, paraNumero(texto))
    if (isNaN(numero)) return setTexto(String(valor).replace('.', ','))
    if (numero !== valor) onSalvar(numero)
  }

  return (
    <input
      value={texto}
      onChange={e => setTexto(e.target.value)}
      onBlur={salvar}
      onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
      inputMode="decimal"
      aria-label="Limite do mês"
      className="bg-couro-claro rounded-lg px-2 py-1.5 w-24 text-right"
    />
  )
}
