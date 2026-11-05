import type { IconeCategoria } from '@financas/compartilhado';
import {
  BabyIcon,
  BanknoteIcon,
  BikeIcon,
  BookOpenIcon,
  BriefcaseBusinessIcon,
  BusIcon,
  CarIcon,
  ClapperboardIcon,
  CoffeeIcon,
  CoinsIcon,
  DropletIcon,
  DumbbellIcon,
  EllipsisIcon,
  FileTextIcon,
  FlameIcon,
  FuelIcon,
  Gamepad2Icon,
  GiftIcon,
  GraduationCapIcon,
  HandHeartIcon,
  HeartPulseIcon,
  HouseIcon,
  KeyRoundIcon,
  type LucideIcon,
  MusicIcon,
  PartyPopperIcon,
  PawPrintIcon,
  PercentIcon,
  PillIcon,
  PlaneIcon,
  ScissorsIcon,
  ShieldCheckIcon,
  ShirtIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  SmartphoneIcon,
  SofaIcon,
  TagIcon,
  TvIcon,
  UsersIcon,
  UtensilsCrossedIcon,
  WifiIcon,
  WrenchIcon,
  ZapIcon,
} from 'lucide-react';

interface InfoIconeCategoria {
  /** Nome lido pelo leitor de tela no seletor. */
  rotulo: string;
  icone: LucideIcon;
}

/**
 * Ícones que o usuário pode escolher para uma categoria, na ordem do seletor (agrupados por
 * assunto: casa, comida, transporte, saúde, pessoal, lazer, finanças). A ordem das chaves segue
 * `ICONES_CATEGORIA`. Ficam de fora os ícones fixos de outros conceitos (DESIGN.md → Ícones),
 * como `Wallet` (Dinheiro), para não confundir. A exceção é `House`, que também é o ícone de
 * Início, mas é a escolha natural para Moradia.
 */
export const infoIconesCategoria: Record<IconeCategoria, InfoIconeCategoria> = {
  house: { rotulo: 'Casa', icone: HouseIcon },
  sofa: { rotulo: 'Sofá', icone: SofaIcon },
  'key-round': { rotulo: 'Chave', icone: KeyRoundIcon },
  zap: { rotulo: 'Energia', icone: ZapIcon },
  droplet: { rotulo: 'Água', icone: DropletIcon },
  flame: { rotulo: 'Gás', icone: FlameIcon },
  wifi: { rotulo: 'Internet', icone: WifiIcon },
  smartphone: { rotulo: 'Celular', icone: SmartphoneIcon },
  wrench: { rotulo: 'Manutenção', icone: WrenchIcon },
  'shopping-cart': { rotulo: 'Mercado', icone: ShoppingCartIcon },
  'utensils-crossed': { rotulo: 'Restaurante', icone: UtensilsCrossedIcon },
  coffee: { rotulo: 'Café', icone: CoffeeIcon },
  car: { rotulo: 'Carro', icone: CarIcon },
  fuel: { rotulo: 'Combustível', icone: FuelIcon },
  bus: { rotulo: 'Ônibus', icone: BusIcon },
  bike: { rotulo: 'Bicicleta', icone: BikeIcon },
  plane: { rotulo: 'Viagem', icone: PlaneIcon },
  'heart-pulse': { rotulo: 'Saúde', icone: HeartPulseIcon },
  pill: { rotulo: 'Farmácia', icone: PillIcon },
  dumbbell: { rotulo: 'Academia', icone: DumbbellIcon },
  scissors: { rotulo: 'Beleza', icone: ScissorsIcon },
  shirt: { rotulo: 'Roupas', icone: ShirtIcon },
  'shopping-bag': { rotulo: 'Compras', icone: ShoppingBagIcon },
  gift: { rotulo: 'Presente', icone: GiftIcon },
  'party-popper': { rotulo: 'Festa', icone: PartyPopperIcon },
  'graduation-cap': { rotulo: 'Educação', icone: GraduationCapIcon },
  'book-open': { rotulo: 'Livros', icone: BookOpenIcon },
  baby: { rotulo: 'Filhos', icone: BabyIcon },
  'paw-print': { rotulo: 'Pets', icone: PawPrintIcon },
  users: { rotulo: 'Família', icone: UsersIcon },
  clapperboard: { rotulo: 'Cinema', icone: ClapperboardIcon },
  'gamepad-2': { rotulo: 'Jogos', icone: Gamepad2Icon },
  music: { rotulo: 'Música', icone: MusicIcon },
  tv: { rotulo: 'Assinaturas', icone: TvIcon },
  'shield-check': { rotulo: 'Seguro', icone: ShieldCheckIcon },
  'file-text': { rotulo: 'Impostos e taxas', icone: FileTextIcon },
  'hand-heart': { rotulo: 'Doações', icone: HandHeartIcon },
  'briefcase-business': { rotulo: 'Trabalho', icone: BriefcaseBusinessIcon },
  coins: { rotulo: 'Moedas', icone: CoinsIcon },
  banknote: { rotulo: 'Dinheiro', icone: BanknoteIcon },
  percent: { rotulo: 'Juros e rendimentos', icone: PercentIcon },
  ellipsis: { rotulo: 'Outros', icone: EllipsisIcon },
};

/** Categoria sem ícone escolhido. */
export const iconeCategoriaPadrao: LucideIcon = TagIcon;
