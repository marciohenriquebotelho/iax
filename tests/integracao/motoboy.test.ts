import { beforeAll, describe, expect, it } from "vitest";
import { clienteDoMotoboy, como, criarContrato, hoje, ok, parcelas } from "./helpers";

describe("isolamento do motoboy", () => {
  beforeAll(async () => {
    // Garante que existam linhas financeiras para o motoboy NÃO ver.
    await criarContrato({ valor: "300", total: "450", qtd: 3, liberadoHaDias: 30 });
  });

  it.each(["clientes", "contratos", "parcelas", "lancamentos"] as const)(
    "select direto em %s retorna zero linhas",
    async (tabela) => {
      const m = await como("motoboy1");
      const r = await m.from(tabela).select("id");
      expect(r.error).toBeNull();
      expect(r.data).toEqual([]);
    },
  );

  it("minha_carteira() traz só os clientes dele e nenhuma coluna de valor do contrato", async () => {
    const m1 = await como("motoboy1");
    const m2 = await como("motoboy2");
    const doM1 = await clienteDoMotoboy("motoboy1");
    const doM2 = await clienteDoMotoboy("motoboy2");

    const c1 = ok(await m1.rpc("minha_carteira"));
    const c2 = ok(await m2.rpc("minha_carteira"));
    expect(c1.map((x) => x.cliente_id)).toContain(doM1);
    expect(c1.map((x) => x.cliente_id)).not.toContain(doM2);
    expect(c2.map((x) => x.cliente_id)).toContain(doM2);
    expect(c2.map((x) => x.cliente_id)).not.toContain(doM1);

    const colunas = Object.keys(c1[0]).sort();
    expect(colunas).toEqual(
      [
        "cliente_id",
        "endereco",
        "latitude",
        "longitude",
        "maior_atraso_dias",
        "nome_fantasia",
        "parcelas_em_atraso",
        "telefone",
        "ultima_visita_em",
        "valor_a_cobrar",
      ].sort(),
    );
    for (const proibida of ["valor_principal", "valor_total", "valor_juros", "observacoes_internas", "documento"]) {
      expect(colunas).not.toContain(proibida);
    }
  });

  it("não consegue chamar criar_contrato", async () => {
    const m = await como("motoboy1");
    const r = await m.rpc("criar_contrato", {
      p_cliente_id: await clienteDoMotoboy("motoboy1"),
      p_valor: "1000" as unknown as number,
      p_valor_total: "1500" as unknown as number,
      p_qtd: 6,
      p_data_liberacao: await hoje(m),
      p_forma: "pix",
    });
    expect(r.error?.message).toMatch(/Apenas o dono/);
  });

  it("não consegue chamar registrar_pagamento", async () => {
    const { contratoId } = await criarContrato({ valor: "100", total: "150", qtd: 1, liberadoHaDias: 10 });
    const [p] = await parcelas(contratoId);
    const m = await como("motoboy1");
    const r = await m.rpc("registrar_pagamento", {
      p_parcela_id: p.id,
      p_valor: "10" as unknown as number,
      p_data: await hoje(m),
      p_forma: "especie",
    });
    expect(r.error?.message).toMatch(/Apenas o dono/);
  });

  it("não consegue inserir visita para cliente de outro motoboy", async () => {
    const m1 = await como("motoboy1");
    const r = await m1.from("visitas").insert({ cliente_id: await clienteDoMotoboy("motoboy2"), tipo: "cobranca" });
    expect(r.error?.message).toMatch(/row-level security/i);
  });

  it("visita com registrada_em forjado recebe a hora do servidor", async () => {
    const m1 = await como("motoboy1");
    const forjado = "2000-01-01T00:00:00Z";
    const r = await m1
      .from("visitas")
      .insert({
        cliente_id: await clienteDoMotoboy("motoboy1"),
        tipo: "cobranca",
        registrada_em: forjado,
        capturada_no_aparelho_em: forjado,
      })
      .select("registrada_em, capturada_no_aparelho_em")
      .single();
    const v = ok(r);

    // A hora do aparelho fica registrada como veio; a oficial é a do servidor.
    expect(new Date(v.capturada_no_aparelho_em!).toISOString()).toBe(new Date(forjado).toISOString());
    const diferencaMs = Math.abs(new Date(v.registrada_em).getTime() - Date.now());
    expect(diferencaMs).toBeLessThan(5 * 60 * 1000);
  });
});
