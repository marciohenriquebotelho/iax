import { Suspense } from "react";
import { DadosCrus } from "@/components/ui/dados-crus";
import { exigirPapel } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export default function PaginaContrato({
  params,
}: PageProps<"/contratos/[id]">) {
  return (
    <main>
      <h1>Contrato</h1>
      <Suspense fallback={<p>Carregando…</p>}>
        <Detalhe params={params} />
      </Suspense>
    </main>
  );
}

async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  await exigirPapel("dono");
  const { id } = await params;
  const supabase = await criarClienteServidor();

  const [contrato, parcelas] = await Promise.all([
    supabase
      .from("contratos")
      .select(
        "id, cliente_id, status, origem, qtd_parcelas, data_liberacao, primeiro_vencimento, dias_entre_parcelas, regra_calculo, valor_principal::text, valor_total::text",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("v_parcelas_situacao")
      .select(
        "parcela_id, numero, vencimento, valor_total::text, encargos::text, abatido::text, saldo::text, dias_atraso",
      )
      .eq("contrato_id", id)
      .order("numero"),
  ]);

  return (
    <>
      <h2>contratos</h2>
      <DadosCrus dados={contrato.data} erro={contrato.error} />
      <h2>v_parcelas_situacao</h2>
      <DadosCrus dados={parcelas.data} erro={parcelas.error} />
    </>
  );
}
