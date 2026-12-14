import type { Database } from "@/lib/supabase/database.types";

export type StatusSolicitacao =
  Database["public"]["Enums"]["status_solicitacao"];

/**
 * Rótulos dos motivos. A lista que vale é o check `solicitacao_motivo` da
 * migração 20261214120000; esta só traduz para a tela.
 * PENDENTE: confirmar a lista de motivos com o cliente.
 */
export const MOTIVOS = {
  capital_de_giro: "Capital de giro (contas do dia a dia)",
  estoque: "Comprar mercadoria / estoque",
  equipamento: "Comprar equipamento",
  reforma: "Reforma ou ampliação",
  quitar_dividas: "Quitar outras dívidas",
  outro: "Outro motivo",
} as const;

export type Motivo = keyof typeof MOTIVOS;

export function rotuloMotivo(motivo: string): string {
  return motivo in MOTIVOS ? MOTIVOS[motivo as Motivo] : motivo;
}

export const STATUS: Record<StatusSolicitacao, string> = {
  nova: "Nova",
  em_analise: "Em análise",
  aprovada: "Aprovada",
  recusada: "Recusada",
};
