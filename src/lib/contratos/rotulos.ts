import type { Database } from "@/lib/supabase/database.types";

type Enums = Database["public"]["Enums"];
export type FormaPagamento = Enums["forma_pagamento"];
export type StatusContrato = Enums["status_contrato"];
export type TipoLancamento = Enums["tipo_lancamento"];

export const FORMAS_PAGAMENTO: Record<FormaPagamento, string> = {
  pix: "Pix",
  especie: "Dinheiro",
  transferencia: "Transferência",
  outro: "Outro",
};

export const STATUS_CONTRATO: Record<StatusContrato, string> = {
  ativo: "Ativo",
  quitado: "Quitado",
  renegociado: "Renegociado",
  cancelado: "Cancelado",
};

export const TIPOS_LANCAMENTO: Record<TipoLancamento, string> = {
  liberacao: "Liberação",
  pagamento: "Pagamento",
  multa: "Multa",
  juros_mora: "Juros de mora",
  desconto: "Desconto",
  estorno: "Estorno",
};

export function ehFormaPagamento(valor: string): valor is FormaPagamento {
  return valor in FORMAS_PAGAMENTO;
}
