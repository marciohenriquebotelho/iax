import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Cliente do Supabase com a sessão do usuário (Server Components, Server
 * Actions e Route Handlers). Crie um por requisição: nunca reaproveite.
 * Toda regra de acesso é do Postgres (RLS + RPC); este cliente só repassa
 * a sessão.
 */
export async function criarClienteServidor() {
  const cookieStore = await cookies();
  // O auth do Supabase lê Date.now() ao validar a sessão. Com Cache
  // Components isso não pode acontecer no prerender: io() adia o resto
  // para a hora da requisição (em Server Actions resolve na hora).
  await io();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado de um Server Component, que não pode gravar cookies.
          // O proxy (src/proxy.ts) já renova a sessão a cada requisição.
        }
      },
    },
  });
}
