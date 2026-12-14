"use client";

import { useEffect, useState } from "react";
import type { MensagemDoSW } from "@/lib/fila-fotos/contrato";
import { comprimirFoto, obterPosicao } from "@/lib/fila-fotos/comprimir";
import { contarFila, enfileirar } from "@/lib/fila-fotos/navegador";

type Fila = { pendentes: number; comErro: number };

/**
 * Tira/escolhe a foto, comprime, anota posição e hora do aparelho e põe na
 * fila. O envio é do service worker, com ou sem sinal no momento.
 */
export function EnviarFoto({ visitaId }: { visitaId: string }) {
  const [fila, setFila] = useState<Fila | null>(null);
  const [estado, setEstado] = useState<string>("");

  useEffect(() => {
    contarFila().then(setFila).catch(() => setFila(null));
    if (!("serviceWorker" in navigator)) return;
    const aoReceber = (evento: MessageEvent<MensagemDoSW>) => {
      if (evento.data?.tipo === "fila-atualizada") {
        setFila({ pendentes: evento.data.pendentes, comErro: evento.data.comErro });
      }
    };
    navigator.serviceWorker.addEventListener("message", aoReceber);
    return () => navigator.serviceWorker.removeEventListener("message", aoReceber);
  }, []);

  async function aoEscolher(evento: React.ChangeEvent<HTMLInputElement>) {
    const original = evento.target.files?.[0];
    evento.target.value = "";
    if (!original) return;

    const capturadaNoAparelhoEm = new Date().toISOString();
    setEstado("Preparando foto…");
    try {
      const [arquivo, posicao] = await Promise.all([
        comprimirFoto(original),
        obterPosicao(),
      ]);
      await enfileirar({
        id: crypto.randomUUID(),
        visitaId,
        arquivo,
        latitude: posicao?.latitude ?? null,
        longitude: posicao?.longitude ?? null,
        capturadaNoAparelhoEm,
        criadoEm: new Date().toISOString(),
        tentativas: 0,
        erro: null,
      });
      setFila(await contarFila());
      setEstado(
        `Foto na fila (${Math.round(arquivo.size / 1024)} KB${posicao ? ", com localização" : ", sem localização"}).`,
      );
    } catch (erro) {
      setEstado(`Não foi possível preparar a foto: ${(erro as Error).message}`);
    }
  }

  return (
    <div>
      <label>
        Foto da visita
        <br />
        <input type="file" accept="image/*" capture="environment" onChange={aoEscolher} />
      </label>
      {estado ? <p role="status">{estado}</p> : null}
      {fila ? (
        <p>
          Na fila: {fila.pendentes}
          {fila.comErro > 0 ? ` · recusadas: ${fila.comErro}` : ""}
        </p>
      ) : null}
    </div>
  );
}
