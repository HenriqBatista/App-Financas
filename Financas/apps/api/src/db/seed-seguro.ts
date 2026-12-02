export function garantirSeedPermitido(nodeEnv: string): void {
  if (nodeEnv === 'production') {
    throw new Error('O seed com credenciais de exemplo não pode ser executado em produção.');
  }
}
