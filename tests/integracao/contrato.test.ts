import { describe, expect, it } from "vitest";
import { centavos, como, criarContrato, ok, parcelas, somarDias } from "./helpers";

describe("criação de contrato (acrescimo-fixo-v1)", () => {
  it("contrato padrão 1000 / 1500 / 6x / 7 dias gera 6 parcelas de 250,00 com o arredondamento na última", async () => {
    const { contratoId, liberacao } = await criarContrato({ valor: "1000", total: "1500", qtd: 6, liberadoHaDias: 0 });
    const ps = await parcelas(contratoId);

    expect(ps).toHaveLength(6);
    expect(ps.map((p) => p.valor_total)).toEqual(Array(6).fill("250.00"));
    expect(ps.map((p) => p.valor_principal)).toEqual([...Array(5).fill("166.67"), "166.65"]);
    expect(ps.map((p) => p.valor_juros)).toEqual([...Array(5).fill("83.33"), "83.35"]);

    // 1º vencimento padrão = liberação + intervalo; depois, a cada 7 dias.
    expect(ps.map((p) => p.vencimento)).toEqual([1, 2, 3, 4, 5, 6].map((n) => somarDias(liberacao, 7 * n)));
  });

  it("calcular_parcelas(1000, 1500, 6, …, 7) soma exatamente 1000,00 de principal e 500,00 de juros", async () => {
    const dono = await como("dono");
    const r = await dono
      .rpc("calcular_parcelas", {
        p_principal: "1000" as unknown as number,
        p_total: "1500" as unknown as number,
        p_qtd: 6,
        p_primeiro_vencimento: "2027-01-07",
        p_dias_entre: 7,
      })
      .select("numero, valor_principal::text, valor_juros::text");
    const linhas = ok(r) as unknown as { numero: number; valor_principal: string; valor_juros: string }[];

    expect(linhas).toHaveLength(6);
    const principal = linhas.reduce((s, l) => s + centavos(l.valor_principal), 0n);
    const juros = linhas.reduce((s, l) => s + centavos(l.valor_juros), 0n);
    expect(principal).toBe(100000n);
    expect(juros).toBe(50000n);
  });
});
