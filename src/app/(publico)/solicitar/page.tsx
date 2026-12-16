import type { Metadata } from "next";
import { FormularioSolicitacao } from "./formulario";
import estilos from "./solicitar.module.css";

export const metadata: Metadata = {
  title: "Pedir crédito para o seu comércio",
  description:
    "Preencha os dados do seu comércio e o motivo do empréstimo. A gente analisa e entra em contato.",
};

// Página pública (sem login): liberada em src/proxy.ts.
export default function PaginaSolicitar() {
  return (
    <main className={estilos.pagina}>
      <p className={estilos.marca}>IAX Serviços</p>
      <h1 className={estilos.titulo}>Crédito para o seu comércio</h1>
      <p className={estilos.intro}>
        Conte um pouco sobre você, o seu negócio e para que precisa do
        dinheiro. A gente analisa e entra em contato pelo telefone informado.
        Preencher não compromete você com nada.
      </p>
      <FormularioSolicitacao />
    </main>
  );
}
