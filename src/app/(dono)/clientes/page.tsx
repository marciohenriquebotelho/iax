import { Suspense } from "react";
import Link from "next/link";
import { DadosCrus } from "@/components/ui/dados-crus";
import { exigirPapel } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export default function PaginaClientes() {
  return (
    <main>
      <h1>Clientes</h1>
      <Suspense fallback={<p>Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}

async function Lista() {
  await exigirPapel("dono");
  const supabase = await criarClienteServidor();

  // O dono lê as tabelas direto (RLS: eh_dono()).
  const { data, error } = await supabase
    .from("clientes")
    .select(
      "id, nome_fantasia, telefone, status, motoboy_id, contratos(id, status, valor_total::text)",
    )
    .order("nome_fantasia");

  const contratos = (data ?? []).flatMap((c) => c.contratos);

  return (
    <>
      {contratos.length > 0 ? (
        <ul>
          {contratos.map((contrato) => (
            <li key={contrato.id}>
              <Link href={`/contratos/${contrato.id}`}>
                Contrato {contrato.id.slice(0, 8)}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <DadosCrus dados={data} erro={error} />
    </>
  );
}
