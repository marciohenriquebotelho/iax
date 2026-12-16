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

// ---------- Entrada de valores (texto digitado → texto decimal) ----------
// Só reescreve o texto: nenhuma conta. Espelha public.ler_reais() do banco.

/**
 * Valor em reais digitado por gente → decimal canônico para o banco.
 * "1.234,56" → "1234.56"; "R$ 2.500" → "2500"; "800,5" → "800.5".
 * Devolve null se o texto não for um valor válido.
 */
export function lerValorDigitado(texto: string | null | undefined): string | null {
  let v = (texto ?? "").replace(/R\$/gi, "").replace(/\s/g, "");
  if (v === "") return null;
  if (v.includes(",")) {
    if (!/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(v) && !/^\d+,\d{1,2}$/.test(v)) return null;
    v = v.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(v)) {
    v = v.replace(/\./g, "");
  } else if (!/^\d+(\.\d{1,2})?$/.test(v)) {
    return null;
  }
  return v;
}

/** "1234.5" → "1234,50": para preencher um campo com valor vindo do banco. */
export function valorParaCampo(valor: string | null | undefined): string {
  const formatado = formatarReais(valor);
  return formatado.startsWith("R$ ") ? formatado.slice(3) : "";
}

/** O decimal em texto é maior que zero? Sem converter para number. */
export function ehPositivo(valor: string | null | undefined): boolean {
  return /^\d+(\.\d+)?$/.test(valor ?? "") && /[1-9]/.test(valor ?? "");
}
