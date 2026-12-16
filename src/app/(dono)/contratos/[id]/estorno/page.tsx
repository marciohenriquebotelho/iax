import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/auth/sessao";
import { FORMAS_PAGAMENTO, TIPOS_LANCAMENTO } from "@/lib/contratos/rotulos";
import { formatarData, formatarReais } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";
import { estornarLancamento } from "../../acoes";
import { uuidValido } from "../../_componentes/dados";
import { FormularioAcao } from "../../_componentes/formulario-acao";
import estilos from "../../contratos.module.css";

export default function PaginaEstorno({
  params,
  searchParams,
}: PageProps<"/contratos/[id]/estorno">) {
  return (
    <main>
      <h1>Estornar lançamento</h1>
      <Suspense fallback={<p>Carregando…</p>}>
        <Conteudo params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Conteudo({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirPapel("dono");
  const [{ id }, { lancamento: lancamentoId }] = await Promise.all([params, searchParams]);
  if (!uuidValido(id) || !uuidValido(lancamentoId)) notFound();

  const supabase = await criarClienteServidor();
  const { data: l, error } = await supabase
    .from("lancamentos")
    .select(
      "id, tipo, valor::text, data_competencia, forma_pagamento, observacao, parcelas(numero), contratos(clientes(nome_fantasia))",
    )
    .eq("id", lancamentoId)
    .eq("contrato_id", id)
    .maybeSingle();
  if (error) return <p role="alert">Erro ao carregar: {error.message}</p>;
  if (!l) notFound();

  return (
    <>
      <p className={estilos.voltar}>
        <Link href={`/contratos/${id}`}>
          ← {l.contratos?.clientes?.nome_fantasia ?? "Contrato"}
        </Link>
      </p>
      <dl className={estilos.resumo}>
        <div>
          <dt>Lançamento</dt>
          <dd>{TIPOS_LANCAMENTO[l.tipo]}</dd>
        </div>
        <div>
          <dt>Valor</dt>
          <dd>{formatarReais(l.valor)}</dd>
        </div>
        <div>
          <dt>Data</dt>
          <dd>{formatarData(l.data_competencia)}</dd>
        </div>
        {l.parcelas ? (
          <div>
            <dt>Parcela</dt>
            <dd>{l.parcelas.numero}</dd>
          </div>
        ) : null}
        {l.forma_pagamento ? (
          <div>
            <dt>Forma</dt>
            <dd>{FORMAS_PAGAMENTO[l.forma_pagamento]}</dd>
          </div>
        ) : null}
      </dl>
      {l.observacao ? <p>Observação: {l.observacao}</p> : null}

      <p>
        O estorno anula este lançamento sem apagá-lo: os dois ficam no extrato, com o
        motivo. Um lançamento só pode ser estornado uma vez.
      </p>

      <FormularioAcao
        acao={estornarLancamento}
        rotulo="Estornar"
        rotuloEnviando="Estornando…"
        perigo
      >
        <input type="hidden" name="contrato_id" value={id} />
        <input type="hidden" name="lancamento_id" value={l.id} />
        <label>
          Motivo
          <textarea name="motivo" rows={3} required maxLength={500} />
        </label>
        <label>
          <input type="checkbox" name="confirmo" value="sim" required />
          Confirmo o estorno de {TIPOS_LANCAMENTO[l.tipo].toLowerCase()} de{" "}
          {formatarReais(l.valor)}.
        </label>
      </FormularioAcao>
    </>
  );
}
