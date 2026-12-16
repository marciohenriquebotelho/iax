import { formatarData, formatarReais } from "@/lib/formato";
import type { DadosPorModelo, ModeloMensagem } from "./tipos";

// Textos provisórios: confirmar a redação com o dono antes de usar.
const MODELOS: {
  [M in ModeloMensagem]: (nome: string, dados: DadosPorModelo[M]) => string;
} = {
  lembrete_vencimento: (nome, d) =>
    `Olá, ${nome}. Lembrete: a parcela de ${formatarReais(d.valor)} vence em ${formatarData(d.vencimento)}.`,
  parcela_em_atraso: (nome, d) =>
    `Olá, ${nome}. Consta uma parcela de ${formatarReais(d.valor)} em atraso há ${d.dias_atraso} dia(s). Podemos combinar o pagamento?`,
  confirmacao_pagamento: (nome, d) =>
    `Olá, ${nome}. Confirmamos o recebimento de ${formatarReais(d.valor)} em ${formatarData(d.data)}. Obrigado.`,
};

export function montarTexto<M extends ModeloMensagem>(
  modelo: M,
  nome: string,
  dados: DadosPorModelo[M],
): string {
  return MODELOS[modelo](nome, dados);
}
