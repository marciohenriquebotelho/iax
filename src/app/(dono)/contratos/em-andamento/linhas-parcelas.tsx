"use client";

import { useState } from "react";
import estilos from "../contratos.module.css";

type Linha = { chave: number; numero: string; vencimento: string };

/** Soma dias a uma data AAAA-MM-DD (calendário, não dinheiro). */
function somarDias(data: string, dias: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return "";
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * Linhas de parcelas do caderno. Só monta campos: o valor vai como o dono
 * digitou e o banco confere tudo. Nada de soma aqui.
 */
export function LinhasParcelas() {
  const [linhas, setLinhas] = useState<Linha[]>([{ chave: 0, numero: "1", vencimento: "" }]);
  const [intervalo, setIntervalo] = useState(7);

  function adicionar() {
    setLinhas((atuais) => {
      const ultima = atuais.at(-1);
      const numero = ultima && /^\d+$/.test(ultima.numero) ? String(Number(ultima.numero) + 1) : "";
      const vencimento = ultima ? somarDias(ultima.vencimento, intervalo) : "";
      return [...atuais, { chave: (ultima?.chave ?? 0) + 1, numero, vencimento }];
    });
  }

  function remover(chave: number) {
    setLinhas((atuais) => (atuais.length > 1 ? atuais.filter((l) => l.chave !== chave) : atuais));
  }

  function alterar(chave: number, campo: "numero" | "vencimento", valor: string) {
    setLinhas((atuais) => atuais.map((l) => (l.chave === chave ? { ...l, [campo]: valor } : l)));
  }

  return (
    <fieldset>
      <legend>Parcelas que faltam receber</legend>
      {linhas.map((l) => (
        <div key={l.chave} className={estilos.linhaParcela}>
          <label>
            Nº
            <input
              name="numero"
              inputMode="numeric"
              required
              value={l.numero}
              onChange={(e) => alterar(l.chave, "numero", e.target.value)}
            />
          </label>
          <label>
            Vencimento
            <input
              name="vencimento"
              type="date"
              required
              value={l.vencimento}
              onChange={(e) => alterar(l.chave, "vencimento", e.target.value)}
            />
          </label>
          <label>
            Valor
            <input name="valor" inputMode="decimal" required placeholder="0,00" />
          </label>
          <button
            type="button"
            className={estilos.botaoSecundario}
            onClick={() => remover(l.chave)}
            disabled={linhas.length === 1}
            aria-label={`Remover parcela ${l.numero}`}
          >
            ×
          </button>
        </div>
      ))}
      <p className={estilos.acoes}>
        <button type="button" className={estilos.botaoSecundario} onClick={adicionar}>
          + Parcela
        </button>
        <label className={estilos.ajuda}>
          próxima a cada{" "}
          <input
            type="number"
            min={1}
            max={365}
            value={intervalo}
            onChange={(e) => setIntervalo(Number(e.target.value) || 7)}
            style={{ display: "inline-block", width: "5rem" }}
          />{" "}
          dias
        </label>
      </p>
    </fieldset>
  );
}
