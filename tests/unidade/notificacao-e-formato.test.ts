import { describe, expect, it } from "vitest";
import { whatsappLink } from "@/lib/notificacao";
import { formatarData, formatarReais } from "@/lib/formato";

describe("formatarReais (texto → texto, sem number)", () => {
  it.each([
    ["0", "R$ 0,00"],
    ["5.5", "R$ 5,50"],
    ["166.65", "R$ 166,65"],
    ["1234567.89", "R$ 1.234.567,89"],
    ["-250.00", "-R$ 250,00"],
    ["90071992547409.93", "R$ 90.071.992.547.409,93"],
  ])("%s → %s", (entrada, saida) => {
    expect(formatarReais(entrada)).toBe(saida);
  });

  it("data ISO → dd/mm/aaaa", () => {
    expect(formatarData("2026-12-13")).toBe("13/12/2026");
  });
});

describe("whatsappLink", () => {
  const cliente = { nome_fantasia: "Mercadinho do Zé", telefone: "+55 (11) 99999-0001" };

  it("monta só o link wa.me com o texto codificado", async () => {
    const r = await whatsappLink.enviar(cliente, "parcela_em_atraso", {
      valor: "250.00",
      dias_atraso: 3,
    });
    expect(r.canal).toBe("whatsapp-link");
    expect(r.url.startsWith("https://wa.me/5511999990001?text=")).toBe(true);
    const texto = new URL(r.url).searchParams.get("text");
    expect(texto).toBe(r.texto);
    expect(texto).toContain("R$ 250,00");
    expect(texto).toContain("3 dia(s)");
  });

  it("recusa telefone sem DDI/DDD", async () => {
    await expect(
      whatsappLink.enviar({ ...cliente, telefone: "99999-0001" }, "lembrete_vencimento", {
        valor: "1.00",
        vencimento: "2026-12-20",
      }),
    ).rejects.toThrow(/DDI/);
  });
});
