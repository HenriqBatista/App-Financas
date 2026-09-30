/** Formatação e conversão de valores. Todo cálculo é feito em centavos inteiros. */

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 123456 → "R$ 1.234,56" */
export function formatarReais(centavos: number): string {
  return brl.format(centavos / 100);
}

/**
 * Converte o que o usuário digitou em centavos.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 50" e números.
 */
export function paraCentavos(valor: string | number): number {
  if (typeof valor === 'number') return Math.round(valor * 100);
  let s = valor.replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`Valor inválido: "${valor}"`);
  return Math.round(n * 100);
}

/**
 * Divide um valor inteiro em partes iguais. O resto dos centavos vai para
 * as primeiras partes, uma unidade em cada, então a soma sempre fecha.
 */
export function dividirIgualmente(total: number, partes: number): number[] {
  if (partes <= 0) return [];
  const base = Math.trunc(total / partes);
  const resto = total - base * partes;
  const passo = Math.sign(resto);
  return Array.from({ length: partes }, (_, i) => base + (i < Math.abs(resto) ? passo : 0));
}
