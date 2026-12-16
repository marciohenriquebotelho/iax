import { randomInt } from "node:crypto";
import { describe, expect, it } from "vitest";
import { admin, anonimo, centavos, como, ok } from "./helpers";

/** CPF de 11 dígitos aleatório (só formato; o banco não confere dígito verificador). */
function documentoAleatorio(): string {
  return Array.from({ length: 11 }, () => randomInt(10)).join("");
}

function pedido(documento: string, extra: Record<string, unknown> = {}) {
  return {
    p_nome: "Maria Teste da Silva",
    p_documento: documento.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4"),
    p_telefone: "(11) 91234-5678",
    p_email: "Maria@Exemplo.test",
    p_nome_comercio: "Mercearia Teste",
    p_ramo: "Mercearia",
    p_cidade: "São Paulo",
    p_endereco: "",
    p_renda_mensal: "R$ 2.500,00",
    p_valor_desejado: "1500",
    p_motivo: "estoque",
    p_motivo_detalhe: "Comprar mercadoria para o fim de ano",
    p_consentimento: true,
    ...extra,
  };
}

async function linhasDoDocumento(documento: string) {
  return ok(
    await admin()
      .from("solicitacoes")
      .select("id, status, telefone, email, renda_mensal::text, valor_desejado::text, endereco")
      .eq("documento", documento),
  );
}

describe("solicitações pela página pública", () => {
  it("visitante sem login envia; o banco limpa documento/telefone e converte reais", async () => {
    const doc = documentoAleatorio();
    const r = await anonimo().rpc("enviar_solicitacao", pedido(doc));
    expect(r.error).toBeNull();

    const linhas = await linhasDoDocumento(doc);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({
      status: "nova",
      telefone: "11912345678",
      email: "maria@exemplo.test",
      renda_mensal: "2500.00",
      valor_desejado: "1500.00",
      endereco: null,
    });
  });

  it("reenvio do mesmo documento com pedido aberto é ignorado em silêncio", async () => {
    const doc = documentoAleatorio();
    const anon = anonimo();
    expect((await anon.rpc("enviar_solicitacao", pedido(doc))).error).toBeNull();
    expect(
      (await anon.rpc("enviar_solicitacao", pedido(doc, { p_renda_mensal: "9999" }))).error,
    ).toBeNull();

    const linhas = await linhasDoDocumento(doc);
    expect(linhas).toHaveLength(1);
    expect(linhas[0].renda_mensal).toBe("2500.00");
  });

  it.each([
    ["sem consentimento", { p_consentimento: false }, /autorizar/],
    ["documento curto", { p_documento: "123" }, /CPF ou CNPJ/],
    ["telefone sem DDD", { p_telefone: "91234" }, /Telefone/],
    ["renda não numérica", { p_renda_mensal: "muito" }, /Renda/],
    ["renda zero", { p_renda_mensal: "0,00" }, /Renda/],
    ["valor desejado inválido", { p_valor_desejado: "1,2,3" }, /Valor desejado/],
  ])("recusa %s", async (_nome, extra, mensagem) => {
    const doc = documentoAleatorio();
    const r = await anonimo().rpc("enviar_solicitacao", pedido(doc, extra));
    expect(r.error?.code).toBe("22023");
    expect(r.error?.message).toMatch(mensagem);
    expect(await linhasDoDocumento(doc)).toHaveLength(0);
  });

  it("recusa motivo fora da lista (check do banco)", async () => {
    const r = await anonimo().rpc(
      "enviar_solicitacao",
      pedido(documentoAleatorio(), { p_motivo: "viagem" }),
    );
    expect(r.error?.code).toBe("23514");
  });

  it.each([
    ["1.234,56", "1234.56"],
    ["1234,5", "1234.50"],
    ["1234.56", "1234.56"],
    ["R$ 2.500", "2500.00"],
    [" 800 ", "800.00"],
    ["1.2.3", null],
    ["12,345", null],
    ["", null],
  ])("ler_reais(%j) = %j", async (entrada, esperado) => {
    // Função escalar: o PostgREST devolve o numeric como número JSON
    // ("1234.50" chega como 1234.5). Compara em centavos exatos.
    const r = await admin().rpc("ler_reais", { p_texto: entrada });
    expect(r.error).toBeNull();
    expect(r.data === null ? null : centavos(String(r.data))).toBe(
      esperado === null ? null : centavos(esperado),
    );
  });

  it("visitante não lê a tabela, não insere direto e não analisa", async () => {
    const anon = anonimo();
    const leitura = await anon.from("solicitacoes").select("id");
    expect(leitura.error?.code).toBe("42501");

    const insercao = await anon.from("solicitacoes").insert({
      nome: "x",
      documento: documentoAleatorio(),
      telefone: "11912345678",
      nome_comercio: "x",
      cidade: "x",
      renda_mensal: 1,
      motivo: "outro",
      consentimento_em: new Date().toISOString(),
    });
    expect(insercao.error?.code).toBe("42501");

    const analise = await anon.rpc("analisar_solicitacao", {
      p_id: "00000000-0000-0000-0000-000000000000",
      p_status: "aprovada",
      p_observacao: "",
    });
    expect(analise.error?.code).toBe("42501");
  });

  it("motoboy não vê solicitações nem analisa", async () => {
    const doc = documentoAleatorio();
    expect((await anonimo().rpc("enviar_solicitacao", pedido(doc))).error).toBeNull();
    const [linha] = await linhasDoDocumento(doc);

    const m = await como("motoboy1");
    const leitura = await m.from("solicitacoes").select("id");
    expect(leitura.error).toBeNull();
    expect(leitura.data).toEqual([]);

    const analise = await m.rpc("analisar_solicitacao", {
      p_id: linha.id,
      p_status: "aprovada",
      p_observacao: "",
    });
    expect(analise.error?.message).toMatch(/Apenas o dono/);
  });

  it("dono lê, analisa e não volta para 'nova'; depois o documento pode pedir de novo", async () => {
    const doc = documentoAleatorio();
    expect((await anonimo().rpc("enviar_solicitacao", pedido(doc))).error).toBeNull();

    const dono = await como("dono");
    const [linha] = ok(
      await dono
        .from("solicitacoes")
        .select("id, status, renda_mensal::text")
        .eq("documento", doc),
    );
    expect(linha).toMatchObject({ status: "nova", renda_mensal: "2500.00" });

    const r = await dono.rpc("analisar_solicitacao", {
      p_id: linha.id,
      p_status: "recusada",
      p_observacao: "  Renda baixa para o valor  ",
    });
    expect(r.error).toBeNull();

    const { data: perfil } = await dono.auth.getUser();
    const depois = ok(
      await dono
        .from("solicitacoes")
        .select("status, observacao_dono, analisada_por, analisada_em")
        .eq("id", linha.id)
        .single(),
    );
    expect(depois).toMatchObject({
      status: "recusada",
      observacao_dono: "Renda baixa para o valor",
      analisada_por: perfil.user?.id,
    });
    expect(depois.analisada_em).not.toBeNull();

    const volta = await dono.rpc("analisar_solicitacao", {
      p_id: linha.id,
      p_status: "nova",
      p_observacao: "",
    });
    expect(volta.error?.message).toMatch(/não volta a ser nova/);

    // Recusada não conta como aberta: um pedido novo do mesmo documento entra.
    expect((await anonimo().rpc("enviar_solicitacao", pedido(doc))).error).toBeNull();
    expect(await linhasDoDocumento(doc)).toHaveLength(2);
  });
});
