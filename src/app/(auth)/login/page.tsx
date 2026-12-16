import type { Metadata } from "next";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Entrar" };

export default function PaginaLogin() {
  return (
    <main>
      <h1>Entrar</h1>
      <FormularioLogin />
    </main>
  );
}
