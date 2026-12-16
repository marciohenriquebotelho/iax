"use server";

import { criarClienteServidor } from "@/lib/supabase/server";

// Arquivo "use server": só funções assíncronas podem ser exportadas (tipos podem).
const CAMPOS = [
  "nome",
  "documento",
  "telefone",
  "email",
  "nome_comercio",
  "ramo",
  "cidade",
  "endereco",
  "renda_mensal",
  "valor_desejado",
  "motivo",
  "motivo_detalhe",
  "consentimento",
] as const;

export type Campo = (typeof CAMPOS)[number];

export type EstadoSolicitacao = {
  enviado: boolean;
  erro: string | null;
  /** Devolvidos para o formulário não perder o que foi digitado. */
  valores: Partial<Record<Campo, string>>;
};

// Erros que a própria RPC escreveu para quem preenche (raise exception ... errcode).
const ERROS_PARA_O_USUARIO = new Set(["22023", "54000"]);

/**
 * Página pública: quem chama não tem login. A RPC roda como `anon` e faz
 * toda a validação (formato, valores, consentimento, teto por hora). Aqui só
 * se recolhe o formulário e se traduz o erro.
 */
export async function enviarSolicitacao(
  _anterior: EstadoSolicitacao,
  formData: FormData,
): Promise<EstadoSolicitacao> {
  const valores: Partial<Record<Campo, string>> = {};
  for (const campo of CAMPOS) {
    valores[campo] = String(formData.get(campo) ?? "").trim();
  }

  // Campo-isca invisível: gente não preenche, robô preenche. Finge sucesso.
  if (String(formData.get("site") ?? "") !== "") {
    return { enviado: true, erro: null, valores: {} };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("enviar_solicitacao", {
    p_nome: valores.nome ?? "",
    p_documento: valores.documento ?? "",
    p_telefone: valores.telefone ?? "",
    p_email: valores.email ?? "",
    p_nome_comercio: valores.nome_comercio ?? "",
    p_ramo: valores.ramo ?? "",
    p_cidade: valores.cidade ?? "",
    p_endereco: valores.endereco ?? "",
    // Dinheiro vai como texto; o banco converte (ler_reais).
    p_renda_mensal: valores.renda_mensal ?? "",
    p_valor_desejado: valores.valor_desejado ?? "",
    p_motivo: valores.motivo ?? "",
    p_motivo_detalhe: valores.motivo_detalhe ?? "",
    p_consentimento: formData.get("consentimento") === "sim",
  });

  if (error) {
    if (error.code && ERROS_PARA_O_USUARIO.has(error.code)) {
      return { enviado: false, erro: error.message, valores };
    }
    if (error.code === "23514") {
      return {
        enviado: false,
        erro: "Confira os campos: algum está vazio, curto ou longo demais.",
        valores,
      };
    }
    console.error("enviar_solicitacao falhou", error.code, error.message);
    return {
      enviado: false,
      erro: "Não foi possível enviar agora. Tente de novo em alguns minutos.",
      valores,
    };
  }

  return { enviado: true, erro: null, valores: {} };
}
