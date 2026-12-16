import type { Database } from "@/lib/supabase/database.types";

export type Papel = Database["public"]["Enums"]["papel_usuario"];

/** Página inicial de cada papel. */
export function destinoDoPapel(papel: Papel): "/painel" | "/carteira" {
  return papel === "dono" ? "/painel" : "/carteira";
}
