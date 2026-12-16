import { describe, expect, it } from "vitest";
import { admin, centavos, como, criarContrato, hoje, ok, pagar, parcelas } from "./helpers";

describe("livro-razão imutável", () => {
  it("UPDATE e DELETE em lancamentos e parcelas falham para o dono", async () => {
    const { contratoId } = await criarContrato({ valor: "100", total: "150", qtd: 1, liberadoHaDias: 0 });
    const dono = await como("dono");

    const upParcela = await dono.from("parcelas").update({ valor_juros: 0 }).eq("contrato_id", contratoId).select();
    const delParcela = await dono.from("parcelas").delete().eq("contrato_id", contratoId).select();
    const upLanc = await dono.from("lancamentos").update({ valor: 1 }).eq("contrato_id", contratoId).select();
    const delLanc = await dono.from("lancamentos").delete().eq("contrato_id", contratoId).select();

    for (const r of [upParcela, delParcela, upLanc, delLanc]) {
      expect(r.error?.message).toMatch(/permission denied/);
    }
    expect(await parcelas(contratoId)).toHaveLength(1);
  });

  it("nem a chave secreta (service_role) consegue alterar: o trigger barra", async () => {
    const { contratoId } = await criarContrato({ valor: "100", total: "150", qtd: 1, liberadoHaDias: 0 });
    const sr = admin();

    const upParcela = await sr.from("parcelas").update({ valor_juros: 0 }).eq("contrato_id", contratoId).select();
    const upLanc = await sr.from("lancamentos").update({ valor: 1 }).eq("contrato_id", contratoId).select();
    for (const r of [upParcela, upLanc]) {
      expect(r.error?.message).toMatch(/aceita só inserção/);
    }

    // DELETE: a service_role nem tem o privilégio (e o trigger barraria do mesmo jeito).
    const delLanc = await sr.from("lancamentos").delete().eq("contrato_id", contratoId).select();
    expect(delLanc.error).not.toBeNull();
  });
});

type Painel = {
  total_na_rua: string;
  total_em_atraso: string;
  parcelas_em_atraso: number;
  recebido_no_periodo: string;
};

async function painel(): Promise<Painel> {
  const dono = await como("dono");
  const dia = await hoje(dono);
  const r = await dono
    .rpc("painel_resumo", { p_inicio: dia, p_fim: dia })
    .select("total_na_rua::text, total_em_atraso::text, parcelas_em_atraso, recebido_no_periodo::text")
    .single();
  return ok(r) as unknown as Painel;
}

/** Diferença em centavos entre dois painéis (o banco de dev acumula dados de outras execuções). */
function delta(antes: Painel, depois: Painel) {
  return {
    na_rua: centavos(depois.total_na_rua) - centavos(antes.total_na_rua),
    em_atraso: centavos(depois.total_em_atraso) - centavos(antes.total_em_atraso),
    parcelas: depois.parcelas_em_atraso - antes.parcelas_em_atraso,
    recebido: centavos(depois.recebido_no_periodo) - centavos(antes.recebido_no_periodo),
  };
}

describe("painel_resumo", () => {
  it("reflete contrato novo em atraso e depois os pagamentos", async () => {
    const p0 = await painel();

    // 1000/1500 em 6x semanais, liberado há 60 dias: as 6 parcelas (250,00) estão vencidas.
    const { contratoId } = await criarContrato({ valor: "1000", total: "1500", qtd: 6, liberadoHaDias: 60 });
    const p1 = await painel();
    expect(delta(p0, p1)).toEqual({ na_rua: 150000n, em_atraso: 150000n, parcelas: 6, recebido: 0n });

    const ps = await parcelas(contratoId);
    ok(await pagar(ps[0].id, "250.00")); // quita a parcela 1
    ok(await pagar(ps[1].id, "100.00")); // parcela 2 segue em atraso, com saldo 150,00
    const p2 = await painel();
    expect(delta(p0, p2)).toEqual({ na_rua: 115000n, em_atraso: 115000n, parcelas: 5, recebido: 35000n });
  });

  it("motoboy não vê dados do painel (a RLS zera tudo)", async () => {
    const m = await como("motoboy1");
    const dia = await hoje(m);
    const r = await m
      .rpc("painel_resumo", { p_inicio: dia, p_fim: dia })
      .select("total_na_rua::text, total_em_atraso::text, parcelas_em_atraso, recebido_no_periodo::text")
      .single();
    expect(ok(r)).toEqual({
      total_na_rua: "0",
      total_em_atraso: "0",
      parcelas_em_atraso: 0,
      recebido_no_periodo: "0",
    });
  });
});
