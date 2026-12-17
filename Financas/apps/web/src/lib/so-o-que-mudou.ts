/** Só os campos que mudaram: a API recebe (e revalida) apenas o que foi mexido. */
export function soOQueMudou<T extends object>(inicial: T, atual: T): Partial<T> {
  const mudou: Partial<T> = {};
  for (const chave of Object.keys(atual) as (keyof T)[]) {
    if (atual[chave] !== inicial[chave]) mudou[chave] = atual[chave];
  }
  return mudou;
}
