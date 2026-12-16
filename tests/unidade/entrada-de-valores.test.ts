import { describe, expect, it } from "vitest";
import { ehPositivo, lerValorDigitado, valorParaCampo } from "@/lib/formato";

describe("lerValorDigitado (mesmas regras de public.ler_reais)", () => {
  it.each([
    ["1.234,56", "1234.56"],
    ["1234,5", "1234.5"],
    ["1234.56", "1234.56"],
    ["R$ 2.500", "2500"],
    [" 800 ", "800"],
    ["0,00", "0.00"],
    ["1.2.3", null],
    ["12,345", null],
    ["-5", null],
    ["abc", null],
    ["", null],
  ])("%j → %j", (entrada, saida) => {
    expect(lerValorDigitado(entrada)).toBe(saida);
  });
});

describe("valorParaCampo e ehPositivo", () => {
  it("formata para o campo sem o símbolo", () => {
    expect(valorParaCampo("1234.5")).toBe("1.234,50");
    expect(valorParaCampo(null)).toBe("");
  });

  it.each([
    ["0.00", false],
    ["0", false],
    ["0.01", true],
    ["250.00", true],
    ["-3.00", false],
    [null, false],
  ])("ehPositivo(%j) = %j", (valor, esperado) => {
    expect(ehPositivo(valor)).toBe(esperado);
  });
});
