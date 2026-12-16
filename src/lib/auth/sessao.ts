import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { destinoDoPapel, type Papel } from "./papel";

export type Perfil = { id: string; nome: string; papel: Papel };

/**
 * Usuário logado e seu papel, lido de public.perfis com a sessão dele
 * (RLS: cada um lê o próprio perfil). Uma consulta por requisição.
 * Devolve null se não há sessão, não há perfil ou o perfil está inativo.
 */
export const obterPerfil = cache(async (): Promise<Perfil | null> => {
  const supabase = await criarClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  const id = claims?.claims?.sub;
  if (!id) return null;

  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, nome, papel, ativo")
    .eq("id", id)
    .maybeSingle();

  if (!perfil || !perfil.ativo) return null;
  return { id: perfil.id, nome: perfil.nome, papel: perfil.papel };
});

/**
 * Exige um papel. Sem sessão → /login; papel errado → página do próprio
 * papel. Chame em toda página e Server Action, perto do dado: o layout
 * sozinho não impede a página de renderizar (ver docs do Next,
 * "Layouts and auth checks"). Quem barra de fato é o Postgres.
 */
export async function exigirPapel(papel: Papel): Promise<Perfil> {
  const perfil = await obterPerfil();
  if (!perfil) redirect("/login");
  if (perfil.papel !== papel) redirect(destinoDoPapel(perfil.papel));
  return perfil;
}
