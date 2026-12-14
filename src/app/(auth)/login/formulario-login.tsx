"use client";

import { useActionState } from "react";
import { entrar, type EstadoLogin } from "@/lib/auth/acoes";

const ESTADO_INICIAL: EstadoLogin = { erro: null };

export function FormularioLogin() {
  const [estado, acao, enviando] = useActionState(entrar, ESTADO_INICIAL);

  return (
    <form action={acao}>
      <label>
        E-mail
        <br />
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label>
        Senha
        <br />
        <input
          name="senha"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      {estado.erro ? <p role="alert">{estado.erro}</p> : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
