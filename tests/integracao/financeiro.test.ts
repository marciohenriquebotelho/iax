import { describe, expect, it } from "vitest";
import { como, criarContrato, estornar, ok, pagar, parcelas, saldo, statusContrato } from "./helpers";

describe("pagamento, estorno, quitação e multa", () => {
  it("pagamento parcial reduz o saldo; pagamento acima do saldo é recusado", async () => {
    const { contratoId } = await criarContrato({ valor: "1000", total: "1500", qtd: 6, liberadoHaDias: 0 });
    const [p1] = await parcelas(contratoId);

    expect(await saldo(p1.id)).toBe("250.00");
    ok(await pagar(p1.id, "100.00"));
    expect(await saldo(p1.id)).toBe("150.00");

    const acima = await pagar(p1.id, "150.01");
    expect(acima.error?.message).toMatch(/acima do saldo/);
    expect(await saldo(p1.id)).toBe("150.00");
  });

  it("estorno devolve o saldo; um segundo estorno do mesmo lançamento é recusado", async () => {
    const { contratoId } = await criarContrato({ valor: "1000", total: "1500", qtd: 6, liberadoHaDias: 0 });
    const [p1] = await parcelas(contratoId);

    const pagamentoId = ok(await pagar(p1.id, "80.00"));
    expect(await saldo(p1.id)).toBe("170.00");

    ok(await estornar(pagamentoId));
    expect(await saldo(p1.id)).toBe("250.00");

    const segundo = await estornar(pagamentoId);
    expect(segundo.error).not.toBeNull();
    expect(await saldo(p1.id)).toBe("250.00");
  });

  it("pagar todas as parcelas quita o contrato; estornar um pagamento depois o reabre", async () => {
    const { contratoId } = await criarContrato({ valor: "100", total: "150", qtd: 3, liberadoHaDias: 0 });
    const ps = await parcelas(contratoId);
    expect(ps.map((p) => p.valor_total)).toEqual(["50.00", "50.00", "50.00"]);

    const ids: string[] = [];
    for (const p of ps) {
      expect(await statusContrato(contratoId)).toBe("ativo");
      ids.push(ok(await pagar(p.id, p.valor_total)));
    }
    expect(await statusContrato(contratoId)).toBe("quitado");

    ok(await estornar(ids[1]));
    expect(await statusContrato(contratoId)).toBe("ativo");
    expect(await saldo(ps[1].id)).toBe("50.00");
  });

  it("multa é recusada em parcela sem atraso e na segunda tentativa na mesma parcela", async () => {
    const dono = await como("dono");

    const emDia = await criarContrato({ valor: "100", total: "150", qtd: 3, liberadoHaDias: 0 });
    const [aVencer] = await parcelas(emDia.contratoId);
    const semAtraso = await dono.rpc("registrar_multa", { p_parcela_id: aVencer.id, p_valor: "10" as unknown as number });
    expect(semAtraso.error?.message).toMatch(/não está em atraso/);

    const atrasado = await criarContrato({ valor: "100", total: "150", qtd: 3, liberadoHaDias: 30 });
    const [vencida] = await parcelas(atrasado.contratoId);
    ok(await dono.rpc("registrar_multa", { p_parcela_id: vencida.id, p_valor: "10" as unknown as number }));
    expect(await saldo(vencida.id)).toBe("60.00");

    const segunda = await dono.rpc("registrar_multa", { p_parcela_id: vencida.id, p_valor: "10" as unknown as number });
    expect(segunda.error?.message).toMatch(/já tem multa/);
    expect(await saldo(vencida.id)).toBe("60.00");
  });
});
