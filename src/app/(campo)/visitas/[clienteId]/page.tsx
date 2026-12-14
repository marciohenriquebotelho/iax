import { Suspense } from "react";
import { DadosCrus } from "@/components/ui/dados-crus";
import { EnviarFoto } from "@/components/ui/enviar-foto";
import { exigirPapel } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { registrarVisita } from "../../acoes";

export default function PaginaVisitas({
  params,
}: PageProps<"/visitas/[clienteId]">) {
  return (
    <main>
      <h1>Visitas</h1>
      <Suspense fallback={<p>Carregando…</p>}>
        <Cliente params={params} />
      </Suspense>
    </main>
  );
}

async function Cliente({
  params,
}: {
  params: Promise<{ clienteId: string }>;
}) {
  await exigirPapel("motoboy");
  const { clienteId } = await params;
  const supabase = await criarClienteServidor();

  // Dados do cliente só pela RPC; as visitas são dele (RLS em visitas).
  const [cliente, visitas] = await Promise.all([
    supabase
      .rpc("minha_carteira")
      .select(
        "cliente_id, nome_fantasia, telefone, endereco, parcelas_em_atraso, valor_a_cobrar::text, maior_atraso_dias",
      )
      .eq("cliente_id", clienteId)
      .maybeSingle(),
    supabase
      .from("visitas")
      .select("id, tipo, resultado, registrada_em, capturada_no_aparelho_em")
      .eq("cliente_id", clienteId)
      .order("registrada_em", { ascending: false }),
  ]);

  if (!cliente.data) {
    return <p>Cliente fora da sua carteira.</p>;
  }

  return (
    <>
      <h2>minha_carteira()</h2>
      <DadosCrus dados={cliente.data} erro={cliente.error} />

      <h2>Registrar visita</h2>
      <form action={registrarVisita}>
        <input type="hidden" name="cliente_id" value={clienteId} />
        <label>
          Tipo
          <br />
          <select name="tipo" defaultValue="cobranca">
            <option value="captacao">Captação</option>
            <option value="analise">Análise</option>
            <option value="cobranca">Cobrança</option>
          </select>
        </label>
        <label>
          Resultado
          <br />
          <textarea name="resultado" rows={3} />
        </label>
        <button type="submit">Registrar</button>
      </form>

      {visitas.data?.[0] ? (
        <>
          <h2>Foto da última visita</h2>
          <EnviarFoto visitaId={visitas.data[0].id} />
        </>
      ) : null}

      <h2>visitas</h2>
      <DadosCrus dados={visitas.data} erro={visitas.error} />
    </>
  );
}
