/** Relations do Drizzle, para os joins frequentes via `db.query.<tabela>.findMany({ with })`. */
import { relations } from 'drizzle-orm';
import { casas } from './casas';
import { categorias } from './categorias';
import { comprasParceladas } from './compras-parceladas';
import { contas } from './contas';
import { convites } from './convites';
import { etiquetas } from './etiquetas';
import { faturas } from './faturas';
import { lancamentoEtiquetas } from './lancamento-etiquetas';
import { lancamentos } from './lancamentos';
import { orcamentos } from './orcamentos';
import { recorrencias } from './recorrencias';
import { simulacoes } from './simulacoes';
import { usuarios } from './usuarios';

export const casasRelations = relations(casas, ({ many }) => ({
  usuarios: many(usuarios),
  contas: many(contas),
  categorias: many(categorias),
  convites: many(convites),
}));

export const usuariosRelations = relations(usuarios, ({ one, many }) => ({
  casa: one(casas, { fields: [usuarios.casaId], references: [casas.id] }),
  convitesEnviados: many(convites),
}));

export const convitesRelations = relations(convites, ({ one }) => ({
  casa: one(casas, { fields: [convites.casaId], references: [casas.id] }),
  convidante: one(usuarios, { fields: [convites.convidadoPor], references: [usuarios.id] }),
}));

export const contasRelations = relations(contas, ({ one, many }) => ({
  casa: one(casas, { fields: [contas.casaId], references: [casas.id] }),
  dono: one(usuarios, { fields: [contas.donoId], references: [usuarios.id] }),
  contaPagamentoPadrao: one(contas, {
    fields: [contas.contaPagamentoPadraoId],
    references: [contas.id],
    relationName: 'conta_pagamento_padrao',
  }),
  lancamentos: many(lancamentos),
  faturas: many(faturas),
}));

export const categoriasRelations = relations(categorias, ({ one, many }) => ({
  casa: one(casas, { fields: [categorias.casaId], references: [casas.id] }),
  categoriaPai: one(categorias, {
    fields: [categorias.categoriaPaiId],
    references: [categorias.id],
    relationName: 'subcategorias',
  }),
  subcategorias: many(categorias, { relationName: 'subcategorias' }),
}));

export const faturasRelations = relations(faturas, ({ one, many }) => ({
  conta: one(contas, { fields: [faturas.contaId], references: [contas.id] }),
  lancamentos: many(lancamentos),
}));

export const comprasParceladasRelations = relations(comprasParceladas, ({ one, many }) => ({
  conta: one(contas, { fields: [comprasParceladas.contaId], references: [contas.id] }),
  categoria: one(categorias, { fields: [comprasParceladas.categoriaId], references: [categorias.id] }),
  parcelas: many(lancamentos),
}));

export const recorrenciasRelations = relations(recorrencias, ({ one, many }) => ({
  conta: one(contas, { fields: [recorrencias.contaId], references: [contas.id] }),
  categoria: one(categorias, { fields: [recorrencias.categoriaId], references: [categorias.id] }),
  lancamentos: many(lancamentos),
}));

export const simulacoesRelations = relations(simulacoes, ({ many }) => ({
  lancamentos: many(lancamentos),
  comprasParceladas: many(comprasParceladas),
}));

export const lancamentosRelations = relations(lancamentos, ({ one, many }) => ({
  conta: one(contas, { fields: [lancamentos.contaId], references: [contas.id] }),
  categoria: one(categorias, { fields: [lancamentos.categoriaId], references: [categorias.id] }),
  fatura: one(faturas, { fields: [lancamentos.faturaId], references: [faturas.id] }),
  recorrencia: one(recorrencias, { fields: [lancamentos.recorrenciaId], references: [recorrencias.id] }),
  compraParcelada: one(comprasParceladas, {
    fields: [lancamentos.compraParceladaId],
    references: [comprasParceladas.id],
  }),
  simulacao: one(simulacoes, { fields: [lancamentos.simulacaoId], references: [simulacoes.id] }),
  responsavel: one(usuarios, { fields: [lancamentos.responsavelId], references: [usuarios.id] }),
  etiquetas: many(lancamentoEtiquetas),
}));

export const etiquetasRelations = relations(etiquetas, ({ many }) => ({
  lancamentos: many(lancamentoEtiquetas),
}));

export const lancamentoEtiquetasRelations = relations(lancamentoEtiquetas, ({ one }) => ({
  lancamento: one(lancamentos, { fields: [lancamentoEtiquetas.lancamentoId], references: [lancamentos.id] }),
  etiqueta: one(etiquetas, { fields: [lancamentoEtiquetas.etiquetaId], references: [etiquetas.id] }),
}));

export const orcamentosRelations = relations(orcamentos, ({ one }) => ({
  categoria: one(categorias, { fields: [orcamentos.categoriaId], references: [categorias.id] }),
}));
