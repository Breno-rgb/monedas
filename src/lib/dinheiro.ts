// Tudo que é sobre dinheiro: mostrar bonito e entender o que a pessoa digitou.

// 1234.5 vira "1.234,50"
export function reais(numero: number) {
  return numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// "25,90" vira 25.9 (o input sempre entrega texto)
export function paraNumero(texto: string) {
  return Number(texto.replace(/\./g, '').replace(',', '.'))
}
