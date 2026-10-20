import type { TipoConta } from '@financas/compartilhado';
import { CreditCardIcon, LandmarkIcon, type LucideIcon, PiggyBankIcon, TrendingUpIcon, WalletIcon } from 'lucide-react';

interface InfoTipoConta {
  rotulo: string;
  /** Título do grupo na lista de contas. */
  rotuloPlural: string;
  /** Ícone fixo do conceito (tabela em DESIGN.md → Components → Ícones). */
  icone: LucideIcon;
}

/** Como cada tipo de conta aparece na tela. A ordem das chaves segue `TIPOS_CONTA`. */
export const infoTiposConta: Record<TipoConta, InfoTipoConta> = {
  corrente: { rotulo: 'Conta corrente', rotuloPlural: 'Contas correntes', icone: LandmarkIcon },
  poupanca: { rotulo: 'Caixinha / poupança', rotuloPlural: 'Caixinhas e poupanças', icone: PiggyBankIcon },
  dinheiro: { rotulo: 'Dinheiro', rotuloPlural: 'Dinheiro', icone: WalletIcon },
  cartao_credito: { rotulo: 'Cartão de crédito', rotuloPlural: 'Cartões de crédito', icone: CreditCardIcon },
  investimento: { rotulo: 'Investimento', rotuloPlural: 'Investimentos', icone: TrendingUpIcon },
};
