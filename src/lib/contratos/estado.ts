import type { PostgrestError } from "@supabase/supabase-js";

/** Estado devolvido pelas Server Actions de contrato (useActionState). */
export type EstadoAcao = { erro: string | null };

/**
 * Traduz o erro da RPC para o dono. As funções do banco escrevem mensagens
 * em português (raise exception → P0001); o resto vira mensagem genérica.
 */
export function mensagemDoErro(error: PostgrestError): string {
  if (error.code === "P0001") return error.message;
  if (error.code === "22P02" || error.code === "22007" || error.code === "22008") {
    return "Algum campo tem formato inválido. Confira valores e datas.";
  }
  if (error.code === "23514") return "Algum valor está fora do permitido.";
  console.error("RPC de contrato falhou", error.code, error.message);
  return "Não foi possível concluir agora. Tente de novo.";
}
