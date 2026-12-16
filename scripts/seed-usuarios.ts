/**
 * Dados de DESENVOLVIMENTO: 1 dono, 2 motoboys e 2 comerciantes (um por motoboy).
 *
 * Usa a chave secreta (service_role) do Supabase local ou do projeto de DESENVOLVIMENTO.
 * Nunca aponte para produção.
 * Idempotente: pode rodar depois de cada `supabase db reset`.
 *
 *   npm run db:seed
 *
 * Senhas abaixo são só para o ambiente local (repetidas em .env.example).
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !secret) {
  throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY em .env.local (veja `npx supabase status`).");
}
// Só roda no Supabase local ou no projeto de DESENVOLVIMENTO na nuvem,
// identificado explicitamente por SUPABASE_AMBIENTE=dev + SUPABASE_PROJECT_REF.
const host = new URL(url).hostname;
const local = ["127.0.0.1", "localhost"].includes(host);
const ref = process.env.SUPABASE_PROJECT_REF;
const devNuvem = process.env.SUPABASE_AMBIENTE === "dev" && !!ref && host === `${ref}.supabase.co`;
if (!local && !devNuvem) {
  throw new Error(`Seed recusado: ${url} não é o Supabase local nem o projeto de desenvolvimento declarado.`);
}

export const USUARIOS_SEED = {
  dono: { email: "dono@iax.test", senha: "dono-local-123", nome: "Dono (dev)", papel: "dono" },
  motoboy1: { email: "motoboy1@iax.test", senha: "motoboy1-local-123", nome: "Motoboy Um (dev)", papel: "motoboy" },
  motoboy2: { email: "motoboy2@iax.test", senha: "motoboy2-local-123", nome: "Motoboy Dois (dev)", papel: "motoboy" },
} as const;

const COMERCIANTES = [
  { nome_fantasia: "Mercadinho do Zé (dev)", telefone: "5511999990001", endereco: "Rua A, 100", motoboy: "motoboy1" },
  { nome_fantasia: "Bazar da Ana (dev)", telefone: "5511999990002", endereco: "Rua B, 200", motoboy: "motoboy2" },
] as const;

const admin = createClient<Database>(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function garantirUsuario(email: string, senha: string): Promise<string> {
  const { data: lista, error: erroLista } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (erroLista) throw erroLista;
  const existente = lista.users.find((u) => u.email === email);
  if (existente) return existente.id;

  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error) throw error;
  return data.user.id;
}

async function main() {
  const ids: Record<keyof typeof USUARIOS_SEED, string> = { dono: "", motoboy1: "", motoboy2: "" };

  for (const chave of Object.keys(USUARIOS_SEED) as (keyof typeof USUARIOS_SEED)[]) {
    const u = USUARIOS_SEED[chave];
    const id = await garantirUsuario(u.email, u.senha);
    ids[chave] = id;
    const { error } = await admin.from("perfis").upsert({ id, nome: u.nome, papel: u.papel }, { onConflict: "id" });
    if (error) throw error;
    console.log(`perfil ok: ${u.email} (${u.papel})`);
  }

  for (const c of COMERCIANTES) {
    const { data: existe, error: erroBusca } = await admin
      .from("clientes")
      .select("id")
      .eq("nome_fantasia", c.nome_fantasia)
      .maybeSingle();
    if (erroBusca) throw erroBusca;
    if (existe) {
      console.log(`cliente já existe: ${c.nome_fantasia}`);
      continue;
    }
    const { error } = await admin.from("clientes").insert({
      nome_fantasia: c.nome_fantasia,
      telefone: c.telefone,
      endereco: c.endereco,
      motoboy_id: ids[c.motoboy],
      criado_por: ids.dono, // auth.uid() é nulo com a chave secreta
    });
    if (error) throw error;
    console.log(`cliente criado: ${c.nome_fantasia} -> ${c.motoboy}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
