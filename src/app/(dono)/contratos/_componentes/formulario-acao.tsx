"use client";

import { useActionState, type ReactNode } from "react";
import type { EstadoAcao } from "@/lib/contratos/estado";
import estilos from "../contratos.module.css";

const INICIAL: EstadoAcao = { erro: null };

/**
 * Formulário de uma ação do dono. A Server Action devolve { erro } ou
 * redireciona para o contrato. O erro mostrado é o texto que a RPC escreveu.
 */
export function FormularioAcao({
  acao,
  rotulo,
  rotuloEnviando,
  perigo = false,
  children,
}: {
  acao: (anterior: EstadoAcao, dados: FormData) => Promise<EstadoAcao>;
  rotulo: string;
  rotuloEnviando: string;
  perigo?: boolean;
  children: ReactNode;
}) {
  const [estado, executar, enviando] = useActionState(acao, INICIAL);
  return (
    <form action={executar} className={estilos.formulario}>
      {children}
      {estado.erro ? <p role="alert">{estado.erro}</p> : null}
      <button
        type="submit"
        disabled={enviando}
        className={perigo ? estilos.botaoPerigo : undefined}
      >
        {enviando ? rotuloEnviando : rotulo}
      </button>
    </form>
  );
}
