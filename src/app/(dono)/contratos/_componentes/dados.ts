import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuidValido(valor: unknown): valor is string {
  return typeof valor === "string" && UUID.test(valor);
}

/** Parcela do contrato, com saldo e atraso calculados no banco (texto). */
export async function buscarParcela(contratoId: string, parcelaId: string) {
  const supabase = await criarClienteServidor();
  const [parcela, contrato, hoje] = await Promise.all([
    supabase
      .from("v_parcelas_situacao")
      .select(
        "parcela_id, numero, vencimento, valor_total::text, encargos::text, abatido::text, saldo::text, dias_atraso",
      )
      .eq("contrato_id", contratoId)
      .eq("parcela_id", parcelaId)
      .maybeSingle(),
    supabase
      .from("contratos")
      .select("id, status, clientes(nome_fantasia)")
      .eq("id", contratoId)
      .maybeSingle(),
    // Data de hoje no fuso da operação, pelo banco (hora oficial é a do servidor).
    supabase.rpc("hoje"),
  ]);
  return {
    parcela: parcela.data,
    contrato: contrato.data,
    hoje: hoje.data,
    erro: parcela.error ?? contrato.error ?? hoje.error,
  };
}
