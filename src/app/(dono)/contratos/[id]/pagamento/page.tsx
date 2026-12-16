import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/auth/sessao";
import { FORMAS_PAGAMENTO } from "@/lib/contratos/rotulos";
import { valorParaCampo } from "@/lib/formato";
import { registrarPagamento } from "../../acoes";
import { buscarParcela, uuidValido } from "../../_componentes/dados";
import { FormularioAcao } from "../../_componentes/formulario-acao";
import { ResumoParcela } from "../../_componentes/resumo-parcela";
import estilos from "../../contratos.module.css";

export default function PaginaPagamento({
  params,
  searchParams,
}: PageProps<"/contratos/[id]/pagamento">) {
  return (
    <main>
      <h1>Receber pagamento</h1>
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

  const { parcela, contrato, hoje, erro } = await buscarParcela(id, parcelaId);
  if (erro) return <p role="alert">Erro ao carregar: {erro.message}</p>;
  if (!parcela || !contrato) notFound();

  return (
    <>
      <p className={estilos.voltar}>
        <Link href={`/contratos/${id}`}>← {contrato.clientes?.nome_fantasia ?? "Contrato"}</Link>
      </p>
      <ResumoParcela parcela={parcela} />

      <FormularioAcao
        acao={registrarPagamento}
        rotulo="Registrar pagamento"
        rotuloEnviando="Registrando…"
      >
        <input type="hidden" name="contrato_id" value={id} />
        <input type="hidden" name="parcela_id" value={parcelaId} />
        <div className={estilos.dupla}>
          <label>
            Valor recebido
            <input
              name="valor"
              inputMode="decimal"
              required
              defaultValue={valorParaCampo(parcela.saldo)}
            />
          </label>
          <label>
            Data
            <input name="data" type="date" required max={hoje ?? undefined} defaultValue={hoje ?? ""} />
          </label>
        </div>
        <label>
          Forma
          <select name="forma" required defaultValue="pix">
            {Object.entries(FORMAS_PAGAMENTO).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        <label>
          Observação <span className={estilos.ajuda}>(opcional)</span>
          <input name="observacao" maxLength={500} />
        </label>
        <p className={estilos.ajuda}>
          O valor não pode passar do saldo. Pagamento parcial é aceito.
        </p>
      </FormularioAcao>
    </>
  );
}
