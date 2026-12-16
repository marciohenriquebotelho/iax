import { Suspense } from "react";
import { redirect } from "next/navigation";
import { obterPerfil } from "@/lib/auth/sessao";
import { destinoDoPapel } from "@/lib/auth/papel";

// "/" só decide para onde mandar: dono → /painel, motoboy → /carteira.
export default function Inicio() {
  return (
    <Suspense fallback={<main>Carregando…</main>}>
      <Redirecionar />
    </Suspense>
  );
}

async function Redirecionar(): Promise<never> {
  const perfil = await obterPerfil();
  redirect(perfil ? destinoDoPapel(perfil.papel) : "/login");
}
