import type { LinkProps } from '@tanstack/react-router';
import {
  CalendarCheckIcon,
  CalendarClockIcon,
  FileUpIcon,
  FlaskConicalIcon,
  HouseIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ListOrderedIcon,
  type LucideIcon,
  ReceiptIcon,
  RepeatIcon,
  SettingsIcon,
  TagsIcon,
  TargetIcon,
  WalletCardsIcon,
} from 'lucide-react';

export interface ItemMenu {
  rotulo: string;
  /** Ícone fixo do conceito (tabela em DESIGN.md → Components → Ícones). */
  icone: LucideIcon;
  /** Sem rota, o item aparece desabilitado com o selo "Em breve". */
  para?: LinkProps['to'];
}

export interface GrupoMenu {
  titulo: string;
  itens: ItemMenu[];
}

/** Telas do sistema, na ordem do menu lateral. Ao implementar uma tela, preencha o `para`. */
export const gruposMenu: GrupoMenu[] = [
  {
    titulo: 'Dia a dia',
    itens: [
      { rotulo: 'Início', icone: HouseIcon, para: '/' },
      { rotulo: 'Lançamentos', icone: ListOrderedIcon, para: '/lancamentos' },
      { rotulo: 'Contas', icone: WalletCardsIcon, para: '/contas' },
      { rotulo: 'Faturas', icone: ReceiptIcon, para: '/faturas' },
      { rotulo: 'Fechamento do mês', icone: CalendarCheckIcon, para: '/fechamento' },
    ],
  },
  {
    titulo: 'Planejamento',
    itens: [
      { rotulo: 'Previsão', icone: CalendarClockIcon },
      { rotulo: 'Orçamento', icone: TargetIcon },
      { rotulo: 'Recorrências', icone: RepeatIcon, para: '/recorrencias' },
      { rotulo: 'Parcelamentos', icone: LayersIcon },
      { rotulo: 'Simulações', icone: FlaskConicalIcon },
    ],
  },
  {
    titulo: 'Análise',
    itens: [{ rotulo: 'Dashboards', icone: LayoutDashboardIcon }],
  },
  {
    titulo: 'Cadastros',
    itens: [
      { rotulo: 'Categorias', icone: TagsIcon, para: '/categorias' },
      { rotulo: 'Importar CSV', icone: FileUpIcon },
      { rotulo: 'Configurações', icone: SettingsIcon, para: '/configuracoes' },
    ],
  },
];
