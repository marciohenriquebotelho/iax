// Formatação para exibição. Dinheiro chega do banco como texto
// (selecione a coluna com ::text, ex.: "1234.50") e é formatado como
// texto: nenhuma conta com number do JavaScript.

const VALOR_DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

/** "1234.5" → "R$ 1.234,50". Valor fora do formato é devolvido como veio. */
export function formatarReais(valor: string | null | undefined): string {
  if (valor == null || valor === "") return "—";
  const partes = VALOR_DECIMAL.exec(valor.trim());
  if (!partes) return valor;
  const [, sinal, inteiro, decimal = ""] = partes;
  const milhares = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const centavos = (decimal + "00").slice(0, 2);
  return `${sinal ? "-" : ""}R$ ${milhares},${centavos}`;
}

/** "2026-12-13" → "13/12/2026". */
export function formatarData(data: string | null | undefined): string {
  if (!data) return "—";
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : data;
}

/** Timestamp ISO → "13/12/2026 14:05" no fuso de São Paulo. */
export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}
