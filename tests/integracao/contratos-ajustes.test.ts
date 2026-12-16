import { describe, expect, it } from "vitest";
import {
  admin,
  clienteDoMotoboy,
  como,
  criarContrato,
  estornar,
  hoje,
  ok,
  pagar,
  parcelas,
  somarDias,
} from "./helpers";

// numeric aceita texto: o valor vai exato para o banco.
const n = (valor: string) => valor as unknown as number;

describe("ajustes de contrato (20261215120000)", () => {
  it.each(["cancelado", "renegociado"] as const)(
    "contrato %s não recebe pagamento nem multa",
    async (status) => {
      const { contratoId } = await criarContrato({ valor: "300", total: "450", qtd: 3, liberadoHaDias: 30 });
      const [p1] = await parcelas(contratoId);
      ok(await admin().from("contratos").update({ status }).eq("id", contratoId).select("id"));

      const pg = await pagar(p1.id, "10.00");
      expect(pg.error?.message).toMatch(new RegExp(`Contrato ${status}: só contrato ativo`));

      const dono = await como("dono");
      const multa = await dono.rpc("registrar_multa", { p_parcela_id: p1.id, p_valor: n("20.00") });
      expect(multa.error?.message).toMatch(/só contrato ativo recebe multa/);
    },
  );

  it("segundo estorno do mesmo lançamento volta com mensagem clara", async () => {
    const { contratoId } = await criarContrato({ valor: "300", total: "450", qtd: 3, liberadoHaDias: 0 });
    const [p1] = await parcelas(contratoId);
    const pagamentoId = ok(await pagar(p1.id, "50.00"));
    ok(await estornar(pagamentoId));

    const segundo = await estornar(pagamentoId);
    expect(segundo.error?.message).toBe("Este lançamento já foi estornado.");
  });

  it("valor zero em pagamento e multa tem mensagem clara", async () => {
    const { contratoId } = await criarContrato({ valor: "300", total: "450", qtd: 3, liberadoHaDias: 30 });
    const [p1] = await parcelas(contratoId);
    expect((await pagar(p1.id, "0")).error?.message).toMatch(/maior que zero/);

    const dono = await como("dono");
    const multa = await dono.rpc("registrar_multa", { p_parcela_id: p1.id, p_valor: n("0") });
    expect(multa.error?.message).toMatch(/maior que zero/);
  });

  it("simular_contrato devolve o mesmo cronograma que criar_contrato grava", async () => {
    const dono = await como("dono");
    const hj = await hoje(dono);
    const simulacao = ok(
      await dono
        .rpc("simular_contrato", {
          p_valor: n("1000"),
          p_valor_total: n("1500"),
          p_qtd: 6,
          p_data_liberacao: hj,
          p_dias_entre: 7,
        })
        .select("numero, vencimento, valor_principal::text, valor_juros::text, valor_total::text"),
    );

    const { contratoId } = await criarContrato({ valor: "1000", total: "1500", qtd: 6, liberadoHaDias: 0 });
    const gravadas = await parcelas(contratoId);

    expect(simulacao.map((p) => [p.numero, p.vencimento, p.valor_total])).toEqual(
      gravadas.map((p) => [p.numero, p.vencimento, p.valor_total]),
    );
    expect(simulacao[0].vencimento).toBe(somarDias(hj, 7));
    expect(simulacao.at(-1)).toMatchObject({ valor_principal: "166.65", valor_juros: "83.35", valor_total: "250.00" });
  });

  it.each([
    [{ p_valor: n("0") }, /valor emprestado deve ser maior que zero/],
    [{ p_valor_total: n("900") }, /não pode ser menor/],
    [{ p_qtd: 0 }, /entre 1 e 360/],
    [{ p_dias_entre: 0 }, /pelo menos 1 dia/],
  ])("simular_contrato recusa condições inválidas (%o)", async (extra, mensagem) => {
    const dono = await como("dono");
    const r = await dono.rpc("simular_contrato", {
      p_valor: n("1000"),
      p_valor_total: n("1500"),
      p_qtd: 6,
      p_data_liberacao: await hoje(dono),
      ...extra,
    });
    expect(r.error?.message).toMatch(mensagem);
  });

  it("v_contratos_situacao soma no banco; o motoboy não vê nada", async () => {
    const { contratoId } = await criarContrato({ valor: "300", total: "450", qtd: 3, liberadoHaDias: 10 });
    const [p1] = await parcelas(contratoId);
    ok(await pagar(p1.id, "100.00"));

    const dono = await como("dono");
    const linha = ok(
      await dono
        .from("v_contratos_situacao")
        .select("parcelas, parcelas_pagas, parcelas_em_atraso, valor_parcelas::text, abatido::text, saldo::text, saldo_em_atraso::text")
        .eq("contrato_id", contratoId)
        .single(),
    );
    expect(linha).toEqual({
      parcelas: 3,
      parcelas_pagas: 0,
      parcelas_em_atraso: 1,
      valor_parcelas: "450.00",
      abatido: "100.00",
      saldo: "350.00",
      saldo_em_atraso: "50.00",
    });

    const m = await como("motoboy1");
    const doMotoboy = await m.from("v_contratos_situacao").select("contrato_id");
    expect(doMotoboy.data).toEqual([]);
  });

  it("contrato em andamento: parcela repetida ou com valor inválido é recusada", async () => {
    const dono = await como("dono");
    const cliente = await clienteDoMotoboy("motoboy2");
    const hj = await hoje(dono);

    const repetida = await dono.rpc("registrar_contrato_em_andamento", {
      p_cliente_id: cliente,
      p_parcelas: [
        { numero: 4, vencimento: hj, valor: "350.00" },
        { numero: 4, vencimento: somarDias(hj, 7), valor: "350.00" },
      ],
    });
    expect(repetida.error?.message).toBe("Há parcelas com o mesmo número.");

    const semValor = await dono.rpc("registrar_contrato_em_andamento", {
      p_cliente_id: cliente,
      p_parcelas: [{ numero: 1, vencimento: hj, valor: "0" }],
    });
    expect(semValor.error?.message).toBe("Parcela 1: valor inválido.");

    const certo = await dono.rpc("registrar_contrato_em_andamento", {
      p_cliente_id: cliente,
      p_parcelas: [
        { numero: 4, vencimento: hj, valor: "350.00" },
        { numero: 5, vencimento: somarDias(hj, 7), valor: "350.50" },
      ],
    });
    expect(certo.error).toBeNull();
    const ps = await parcelas(certo.data as string);
    expect(ps.map((p) => p.valor_total)).toEqual(["350.00", "350.50"]);
  });

  it("criar_contrato com cliente inexistente tem mensagem clara", async () => {
    const dono = await como("dono");
    const r = await dono.rpc("criar_contrato", {
      p_cliente_id: "00000000-0000-0000-0000-000000000000",
      p_valor: n("100"),
      p_valor_total: n("150"),
      p_qtd: 3,
      p_data_liberacao: await hoje(dono),
      p_forma: "pix",
    });
    expect(r.error?.message).toBe("Cliente não encontrado.");
  });
});
