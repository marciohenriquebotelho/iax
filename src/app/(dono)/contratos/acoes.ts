"use server";

import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/auth/sessao";
import { ehFormaPagamento } from "@/lib/contratos/rotulos";
import { mensagemDoErro, type EstadoAcao } from "@/lib/contratos/estado";
import { lerValorDigitado } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";

// Todas as regras (saldo, status, datas, cronograma) estão nas RPCs.
// Aqui só se recolhe o formulário, confere o papel e traduz o erro.

function texto(dados: FormData, campo: string): string {
  return String(dados.get(campo) ?? "").trim();
}

/**
 * Valor digitado → decimal em texto. O PostgREST converte texto JSON para
 * numeric sem passar por float; o tipo gerado diz number, por isso o cast.
 */
function valor(dados: FormData, campo: string): number | null {
  const decimal = lerValorDigitado(texto(dados, campo));
  return decimal === null ? null : (decimal as unknown as number);
}

function inteiro(dados: FormData, campo: string): number | null {
  const t = texto(dados, campo);
  return /^\d{1,4}$/.test(t) ? Number(t) : null;
}

function data(dados: FormData, campo: string): string | null {
  const t = texto(dados, campo);
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function id(dados: FormData, campo: string): string | null {
  const t = texto(dados, campo);
  return UUID.test(t) ? t : null;
}

// ---------------------------------------------------------------------

export async function registrarPagamento(
  _anterior: EstadoAcao,
  dados: FormData,
): Promise<EstadoAcao> {
  await exigirPapel("dono");
  const contratoId = id(dados, "contrato_id");
  const parcelaId = id(dados, "parcela_id");
  const forma = texto(dados, "forma");
  const quantia = valor(dados, "valor");
  const dia = data(dados, "data");
  if (!contratoId || !parcelaId) return { erro: "Parcela inválida." };
  if (quantia === null) return { erro: "Valor inválido. Use, por exemplo, 150,00." };
  if (!dia) return { erro: "Informe a data do pagamento." };
  if (!ehFormaPagamento(forma)) return { erro: "Escolha a forma de pagamento." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("registrar_pagamento", {
    p_parcela_id: parcelaId,
    p_valor: quantia,
    p_data: dia,
    p_forma: forma,
    p_observacao: texto(dados, "observacao"),
  });
  if (error) return { erro: mensagemDoErro(error) };

  redirect(`/contratos/${contratoId}?feito=pagamento`);
}

export async function registrarMulta(
  _anterior: EstadoAcao,
  dados: FormData,
): Promise<EstadoAcao> {
  await exigirPapel("dono");
  const contratoId = id(dados, "contrato_id");
  const parcelaId = id(dados, "parcela_id");
  const quantia = valor(dados, "valor");
  if (!contratoId || !parcelaId) return { erro: "Parcela inválida." };
  if (quantia === null) return { erro: "Valor inválido. Use, por exemplo, 25,00." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("registrar_multa", {
    p_parcela_id: parcelaId,
    p_valor: quantia,
    p_observacao: texto(dados, "observacao"),
  });
  if (error) return { erro: mensagemDoErro(error) };

  redirect(`/contratos/${contratoId}?feito=multa`);
}

export async function estornarLancamento(
  _anterior: EstadoAcao,
  dados: FormData,
): Promise<EstadoAcao> {
  await exigirPapel("dono");
  const contratoId = id(dados, "contrato_id");
  const lancamentoId = id(dados, "lancamento_id");
  if (!contratoId || !lancamentoId) return { erro: "Lançamento inválido." };
  if (dados.get("confirmo") !== "sim") {
    return { erro: "Marque a confirmação para estornar." };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("estornar_lancamento", {
    p_lancamento_id: lancamentoId,
    p_motivo: texto(dados, "motivo"),
  });
  if (error) return { erro: mensagemDoErro(error) };

  redirect(`/contratos/${contratoId}?feito=estorno`);
}

export async function criarContrato(
  _anterior: EstadoAcao,
  dados: FormData,
): Promise<EstadoAcao> {
  await exigirPapel("dono");
  const clienteId = id(dados, "cliente_id");
  const forma = texto(dados, "forma");
  const quantia = valor(dados, "valor");
  const total = valor(dados, "total");
  const qtd = inteiro(dados, "qtd");
  const dias = inteiro(dados, "dias");
  const liberacao = data(dados, "liberacao");
  if (!clienteId) return { erro: "Escolha o cliente." };
  if (quantia === null || total === null) return { erro: "Valores inválidos." };
  if (qtd === null || dias === null || !liberacao) {
    return { erro: "Confira parcelas, intervalo e datas." };
  }
  if (!ehFormaPagamento(forma)) return { erro: "Escolha a forma de liberação." };

  const supabase = await criarClienteServidor();
  const { data: contratoId, error } = await supabase.rpc("criar_contrato", {
    p_cliente_id: clienteId,
    p_valor: quantia,
    p_valor_total: total,
    p_qtd: qtd,
    p_data_liberacao: liberacao,
    p_forma: forma,
    // null = liberação + intervalo (o banco decide); o tipo gerado não sabe.
    p_primeiro_vencimento: data(dados, "primeiro") as string,
    p_dias_entre: dias,
  });
  if (error) return { erro: mensagemDoErro(error) };

  redirect(`/contratos/${contratoId}?feito=contrato`);
}

export async function registrarContratoEmAndamento(
  _anterior: EstadoAcao,
  dados: FormData,
): Promise<EstadoAcao> {
  await exigirPapel("dono");
  const clienteId = id(dados, "cliente_id");
  if (!clienteId) return { erro: "Escolha o cliente." };

  const numeros = dados.getAll("numero").map(String);
  const vencimentos = dados.getAll("vencimento").map(String);
  const valores = dados.getAll("valor").map(String);

  const parcelas: { numero: string; vencimento: string; valor: string }[] = [];
  for (let i = 0; i < numeros.length; i++) {
    // Linha totalmente vazia é ignorada (o formulário sempre tem uma a mais).
    if (!numeros[i].trim() && !vencimentos[i]?.trim() && !valores[i]?.trim()) continue;
    const decimal = lerValorDigitado(valores[i]);
    if (decimal === null) {
      return { erro: `Parcela ${numeros[i] || i + 1}: valor inválido.` };
    }
    parcelas.push({
      numero: numeros[i].trim(),
      vencimento: vencimentos[i]?.trim() ?? "",
      valor: decimal,
    });
  }

  const supabase = await criarClienteServidor();
  // O banco confere número, data, valor e repetição de cada parcela.
  const { data: contratoId, error } = await supabase.rpc(
    "registrar_contrato_em_andamento",
    { p_cliente_id: clienteId, p_parcelas: parcelas },
  );
  if (error) return { erro: mensagemDoErro(error) };

  redirect(`/contratos/${contratoId}?feito=contrato`);
}
