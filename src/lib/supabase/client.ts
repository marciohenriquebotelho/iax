import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Cliente do Supabase para Client Components (ex.: upload de fotos no
 * Bloco D). Usa só a chave publicável; o que ele pode fazer é decidido pela
 * RLS. Telas do motoboy não fazem select em clientes, contratos, parcelas
 * nem lancamentos — leem por minha_carteira().
 */
export function criarClienteNavegador() {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
