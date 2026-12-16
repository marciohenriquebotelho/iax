/**
 * Helpers dos testes de integração.
 *
 * Cada teste fala com o banco como um usuário do seed, pela chave publicável
 * (a mesma do navegador): RLS, GRANTs e checagens das RPCs valem de verdade.
 * O client admin (chave secreta) só aparece para provar que nem ele consegue
 * alterar o livro-razão.
 *
 * Dinheiro: o PostgREST devolve numeric como número JSON. Aqui os valores são
 * pedidos como texto (`coluna::text`) e comparados como texto. Quando um teste
 * precisa somar ou subtrair, usa `centavos()` (BigInt, exato) — só em teste;
 * o app nunca faz conta de dinheiro.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type Cliente = SupabaseClient<Database>;
export type Papel = "dono" | "motoboy1" | "motoboy2";

function env(nome: string): string {
  const v = process.env[nome];
  if (!v) throw new Error(`Variável ${nome} ausente em .env.local`);
  return v;
}

const URL_SB = env("NEXT_PUBLIC_SUPABASE_URL");
const CHAVE_PUBLICA = env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

const CREDENCIAIS: Record<Papel, { email: string; senha: string }> = {
  dono: { email: env("SEED_DONO_EMAIL"), senha: env("SEED_DONO_SENHA") },
  motoboy1: { email: env("SEED_MOTOBOY1_EMAIL"), senha: env("SEED_MOTOBOY1_SENHA") },
  motoboy2: { email: env("SEED_MOTOBOY2_EMAIL"), senha: env("SEED_MOTOBOY2_SENHA") },
};

// Um login por papel e por arquivo de teste (o projeto na nuvem limita logins por IP).
const sessoes = new Map<Papel, Promise<Cliente>>();

export function como(papel: Papel): Promise<Cliente> {
  let s = sessoes.get(papel);
  if (!s) {
    s = (async () => {
      const c = createClient<Database>(URL_SB, CHAVE_PUBLICA, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { email, senha } = CREDENCIAIS[papel];
      const { error } = await c.auth.signInWithPassword({ email, password: senha });
      if (error) throw new Error(`Login de ${papel} falhou: ${error.message}`);
      return c;
    })();
    sessoes.set(papel, s);
  }
  return s;
}

/** Visitante sem login (papel anon), como na página pública /solicitar. */
export function anonimo(): Cliente {
  return createClient<Database>(URL_SB, CHAVE_PUBLICA, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function admin(): Cliente {
  return createClient<Database>(URL_SB, env("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Lança se a resposta do Supabase trouxe erro; devolve os dados. */
export function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  if (r.data === null || r.data === undefined) throw new Error("Resposta sem dados");
  return r.data as NonNullable<T>;
}

// ---------- Datas de negócio (date do Postgres, 'AAAA-MM-DD') ----------

export async function hoje(c: Cliente): Promise<string> {
  return ok(await c.rpc("hoje"));
}

export function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// ---------- Dinheiro em teste: texto e centavos exatos ----------

export function centavos(valor: string): bigint {
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(valor.trim());
  if (!m) throw new Error(`Valor monetário inválido: ${valor}`);
  const [, sinal, inteiro, frac = ""] = m;
  const c = BigInt(inteiro) * 100n + BigInt(frac.padEnd(2, "0"));
  return sinal ? -c : c;
}

// ---------- Cenários ----------

/** Id de um comerciante do seed, pela carteira do motoboy. */
export async function clienteDoMotoboy(papel: "motoboy1" | "motoboy2"): Promise<string> {
  const m = await como(papel);
  const carteira = ok(await m.rpc("minha_carteira"));
  const c = carteira.find((x) => x.nome_fantasia.endsWith("(dev)"));
  if (!c) throw new Error(`Seed sem comerciante para ${papel}`);
  return c.cliente_id;
}

/**
 * Cria um contrato como dono. `liberadoHaDias` > 0 coloca o cronograma no
 * passado (parcelas vencidas); 0 deixa todas a vencer.
 */
export async function criarContrato(opts: {
  valor: string;
  total: string;
  qtd: number;
  liberadoHaDias: number;
  diasEntre?: number;
  clienteId?: string;
}): Promise<{ contratoId: string; liberacao: string }> {
  const dono = await como("dono");
  const liberacao = somarDias(await hoje(dono), -opts.liberadoHaDias);
  const contratoId = ok(
    await dono.rpc("criar_contrato", {
      p_cliente_id: opts.clienteId ?? (await clienteDoMotoboy("motoboy1")),
      // numeric aceita texto: o valor vai exato para o banco.
      p_valor: opts.valor as unknown as number,
      p_valor_total: opts.total as unknown as number,
      p_qtd: opts.qtd,
      p_data_liberacao: liberacao,
      p_forma: "pix",
      p_dias_entre: opts.diasEntre ?? 7,
    }),
  );
  return { contratoId, liberacao };
}

export type ParcelaTexto = {
  id: string;
  numero: number;
  vencimento: string;
  valor_principal: string;
  valor_juros: string;
  valor_total: string;
};

export async function parcelas(contratoId: string): Promise<ParcelaTexto[]> {
  const dono = await como("dono");
  const r = await dono
    .from("parcelas")
    .select("id, numero, vencimento, valor_principal::text, valor_juros::text, valor_total::text")
    .eq("contrato_id", contratoId)
    .order("numero");
  return ok(r) as unknown as ParcelaTexto[];
}

export async function saldo(parcelaId: string): Promise<string> {
  const dono = await como("dono");
  const r = await dono
    .from("v_parcelas_situacao")
    .select("saldo::text")
    .eq("parcela_id", parcelaId)
    .single();
  return (ok(r) as unknown as { saldo: string }).saldo;
}

export async function statusContrato(contratoId: string): Promise<string> {
  const dono = await como("dono");
  const r = await dono.from("contratos").select("status").eq("id", contratoId).single();
  return ok(r).status;
}

export async function pagar(parcelaId: string, valor: string) {
  const dono = await como("dono");
  return dono.rpc("registrar_pagamento", {
    p_parcela_id: parcelaId,
    p_valor: valor as unknown as number,
    p_data: await hoje(dono),
    p_forma: "pix",
  });
}

export async function estornar(lancamentoId: string, motivo = "teste de estorno") {
  const dono = await como("dono");
  return dono.rpc("estornar_lancamento", { p_lancamento_id: lancamentoId, p_motivo: motivo });
}
