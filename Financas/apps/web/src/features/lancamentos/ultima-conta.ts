/**
 * Última conta usada no lançamento rápido, guardada no aparelho (cada pessoa costuma lançar
 * sempre da mesma conta). Se o navegador bloquear o armazenamento, só não lembra.
 */
const chave = (usuarioId: string) => `financas:ultima-conta:${usuarioId}`;

export function lerUltimaConta(usuarioId: string): string | null {
  try {
    return localStorage.getItem(chave(usuarioId));
  } catch {
    return null;
  }
}

export function guardarUltimaConta(usuarioId: string, contaId: string) {
  try {
    localStorage.setItem(chave(usuarioId), contaId);
  } catch {
    // Sem armazenamento (aba anônima, bloqueio do navegador): fica sem lembrar.
  }
}
