import { Suspense } from "react";
import Link from "next/link";
import { DadosCrus } from "@/components/ui/dados-crus";
import { exigirPapel } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export default function PaginaCarteira() {
  return (
    <main>
      <h1>Minha carteira</h1>
      <Suspense fallback={<p>Carregando…</p>}>
        <Carteira />
      </Suspense>
    </main>
  );
}

async function Carteira() {
  await exigirPapel("motoboy");
  const supabase = await criarClienteServidor();

  // O motoboy só lê pela RPC minha_carteira(); nunca select em tabelas.
  const { data, error } = await supabase
    .rpc("minha_carteira")
    .select(
      "cliente_id, nome_fantasia, telefone, endereco, latitude, longitude, parcelas_em_atraso, valor_a_cobrar::text, maior_atraso_dias, ultima_visita_em",
    );

  return (
    <>
      <ul>
        {(data ?? []).map((cliente) => (
          <li key={cliente.cliente_id}>
            <Link href={`/visitas/${cliente.cliente_id}`}>
              {cliente.nome_fantasia}
            </Link>
          </li>
        ))}
      </ul>
      <DadosCrus dados={data} erro={error} />
    </>
  );
}
