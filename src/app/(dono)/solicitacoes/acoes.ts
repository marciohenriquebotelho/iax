"use server";

import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth/sessao";
import type { StatusSolicitacao } from "@/lib/solicitacoes/rotulos";
import { criarClienteServidor } from "@/lib/supabase/server";

const STATUS_DE_ANALISE: readonly StatusSolicitacao[] = [
  "em_analise",
  "aprovada",
  "recusada",
];

export async function analisarSolicitacao(formData: FormData) {
  await exigirPapel("dono");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as StatusSolicitacao;
  if (!STATUS_DE_ANALISE.includes(status)) throw new Error("Status inválido.");

  const supabase = await criarClienteServidor();
  // A RPC confere de novo se é o dono (eh_dono) e carimba quem e quando.
  const { error } = await supabase.rpc("analisar_solicitacao", {
    p_id: id,
    p_status: status,
    p_observacao: String(formData.get("observacao") ?? ""),
  });
  if (error) throw new Error(error.message);

  revalidatePath("/solicitacoes");
}
