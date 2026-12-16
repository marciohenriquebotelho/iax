import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";

/** Clientes que podem receber contrato (o dono lê "clientes" por RLS). */
export async function clientesParaContrato() {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("clientes")
    .select("id, nome_fantasia, status")
    .neq("status", "inativo")
    .order("nome_fantasia");
  return { clientes: data ?? [], erro: error };
}
