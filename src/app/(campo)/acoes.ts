"use server";

import { redirect } from "next/navigation";
import { exigirPapel } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type TipoVisita = Database["public"]["Enums"]["tipo_visita"];
const TIPOS_VISITA: readonly TipoVisita[] = ["captacao", "analise", "cobranca"];

function texto(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? "").trim();
}

/** Texto opcional: vazio vira null (o banco tem checks de formato). */
function opcional(formData: FormData, campo: string): string | null {
  return texto(formData, campo) || null;
}

/** Coordenada opcional (não é dinheiro; number serve). */
function coordenada(formData: FormData, campo: string): number | null {
  const valor = texto(formData, campo).replace(",", ".");
  if (!valor) return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

export async function registrarCaptacao(formData: FormData) {
  await exigirPapel("motoboy");
  const supabase = await criarClienteServidor();

  const { data: clienteId, error } = await supabase.rpc("registrar_captacao", {
    p_nome_fantasia: texto(formData, "nome_fantasia"),
    p_telefone: texto(formData, "telefone"),
    // O banco aceita null nestes; o tipo gerado não sabe disso.
    p_endereco: opcional(formData, "endereco") as string,
    p_documento: opcional(formData, "documento") as string,
    p_latitude: coordenada(formData, "latitude") as number,
    p_longitude: coordenada(formData, "longitude") as number,
  });
  if (error) throw new Error(error.message);

  redirect(`/visitas/${clienteId}`);
}

export async function registrarVisita(formData: FormData) {
  await exigirPapel("motoboy");
  const clienteId = texto(formData, "cliente_id");
  const tipo = texto(formData, "tipo") as TipoVisita;
  if (!TIPOS_VISITA.includes(tipo)) throw new Error("Tipo de visita inválido.");

  const supabase = await criarClienteServidor();
  // Insert direto com RLS (só cliente da carteira dele). registrada_em é
  // preenchida pelo trigger com a hora do servidor.
  const { error } = await supabase.from("visitas").insert({
    cliente_id: clienteId,
    tipo,
    resultado: opcional(formData, "resultado"),
    latitude: coordenada(formData, "latitude"),
    longitude: coordenada(formData, "longitude"),
  });
  if (error) throw new Error(error.message);

  redirect(`/visitas/${clienteId}`);
}
