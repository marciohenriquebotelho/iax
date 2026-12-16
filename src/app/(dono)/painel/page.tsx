import { Suspense } from "react";
import { DadosCrus } from "@/components/ui/dados-crus";
import { exigirPapel } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export default function PaginaPainel() {
  return (
    <main>
      <h1>Painel</h1>
      <Suspense fallback={<p>Carregando…</p>}>
        <Resumo />
      </Suspense>
    </main>
  );
}

async function Resumo() {
  await exigirPapel("dono");
  const supabase = await criarClienteServidor();

  // A data de hoje vem do banco (hora oficial é a do servidor).
  const { data: hoje, error: erroHoje } = await supabase.rpc("hoje");
  if (erroHoje || !hoje) return <DadosCrus dados={null} erro={erroHoje} />;
  const inicioDoMes = `${hoje.slice(0, 7)}-01`;

  // Dinheiro como texto: nada de number do JavaScript.
  const { data, error } = await supabase
    .rpc("painel_resumo", { p_inicio: inicioDoMes, p_fim: hoje })
    .select(
      "total_na_rua::text, total_em_atraso::text, parcelas_em_atraso, recebido_no_periodo::text",
    );

  return (
    <>
      <p>
        painel_resumo({inicioDoMes}, {hoje})
      </p>
      <DadosCrus dados={data} erro={error} />
    </>
  );
}
