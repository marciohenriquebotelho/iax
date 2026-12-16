import { Suspense, type ReactNode } from "react";
import { sair } from "@/lib/auth/acoes";
import { exigirPapel } from "@/lib/auth/sessao";
import type { Papel } from "@/lib/auth/papel";

/**
 * Cabeçalho das áreas logadas. A parte que lê a sessão fica dentro de
 * <Suspense> (cacheComponents) e também bloqueia o acesso cruzado: papel
 * errado é redirecionado. As páginas repetem a checagem perto do dado.
 */
export function Cabecalho({
  papel,
  children,
}: {
  papel: Papel;
  children: ReactNode;
}) {
  return (
    <header>
      <nav>{children}</nav>
      <Suspense fallback={null}>
        <Usuario papel={papel} />
      </Suspense>
    </header>
  );
}

async function Usuario({ papel }: { papel: Papel }) {
  const perfil = await exigirPapel(papel);
  return (
    <form action={sair}>
      <span>{perfil.nome}</span> <button type="submit">Sair</button>
    </form>
  );
}
