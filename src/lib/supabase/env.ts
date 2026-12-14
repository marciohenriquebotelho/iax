// Só variáveis públicas: este módulo pode ser importado pelo navegador.
// A chave secreta (SUPABASE_SECRET_KEY) nunca entra aqui — ela só existe em
// scripts/ e tests/.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
