"use client";

import { useEffect } from "react";
import { pedirEnvio } from "@/lib/fila-fotos/navegador";

/** Registra o service worker e reenvia a fila quando a conexão volta. */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => pedirEnvio())
      .catch(() => {
        // Sem SW (ex.: http fora de localhost): a foto não entra na fila.
      });

    const aoVoltarConexao = () => void pedirEnvio();
    window.addEventListener("online", aoVoltarConexao);
    return () => window.removeEventListener("online", aoVoltarConexao);
  }, []);

  return null;
}
