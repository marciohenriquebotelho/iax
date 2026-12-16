import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/auth/sessao";
import { registrarMulta } from "../../acoes";
import { buscarParcela, uuidValido } from "../../_componentes/dados";
import { FormularioAcao } from "../../_componentes/formulario-acao";
import { ResumoParcela } from "../../_componentes/resumo-parcela";
import estilos from "../../contratos.module.css";

export default function PaginaMulta({
  params,
  searchParams,
}: PageProps<"/contratos/[id]/multa">) {
  return (
    <main>
      <h1>Lançar multa</h1>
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
  const [{ id }, { parcela: parcelaId }] = await Promise.all([params, searchParams]);
  if (!uuidValido(id) || !uuidValido(parcelaId)) notFound();

  const { parcela, contrato, erro } = await buscarParcela(id, parcelaId);
  if (erro) return <p role="alert">Erro ao carregar: {erro.message}</p>;
  if (!parcela || !contrato) notFound();

  return (
    <>
      <p className={estilos.voltar}>
        <Link href={`/contratos/${id}`}>← {contrato.clientes?.nome_fantasia ?? "Contrato"}</Link>
      </p>
      <ResumoParcela parcela={parcela} />

      <FormularioAcao acao={registrarMulta} rotulo="Lançar multa" rotuloEnviando="Lançando…">
        <input type="hidden" name="contrato_id" value={id} />
        <input type="hidden" name="parcela_id" value={parcelaId} />
        <label>
          Valor da multa
          <input name="valor" inputMode="decimal" required placeholder="0,00" />
        </label>
        <label>
          Observação <span className={estilos.ajuda}>(opcional)</span>
          <input name="observacao" maxLength={500} />
        </label>
        {/* PENDENTE: regra da multa. Até lá o dono informa o valor. */}
        <p className={estilos.ajuda}>
          Uma multa por parcela. Para trocar o valor, estorne a multa anterior no extrato.
        </p>
      </FormularioAcao>
    </>
  );
}
