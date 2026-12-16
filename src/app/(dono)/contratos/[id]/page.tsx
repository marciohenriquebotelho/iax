import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/auth/sessao";
import {
  FORMAS_PAGAMENTO,
  STATUS_CONTRATO,
  TIPOS_LANCAMENTO,
} from "@/lib/contratos/rotulos";
import { ehPositivo, formatarData, formatarReais } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";
import estilos from "../contratos.module.css";

const AVISOS: Record<string, string> = {
  pagamento: "Pagamento registrado.",
  multa: "Multa lançada.",
  estorno: "Lançamento estornado.",
  contrato: "Contrato criado.",
};

export default function PaginaContrato({
  params,
  searchParams,
}: PageProps<"/contratos/[id]">) {
  return (
    <main>
      <p className={estilos.voltar}>
        <Link href="/contratos">← Contratos</Link>
      </p>
      <Suspense fallback={<p>Carregando…</p>}>
        <Detalhe params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Detalhe({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirPapel("dono");
  const [{ id }, { feito }] = await Promise.all([params, searchParams]);
  const supabase = await criarClienteServidor();

  // O dono lê as tabelas e views direto (RLS: eh_dono()). Dinheiro como texto.
  const [contrato, situacao, parcelas, lancamentos] = await Promise.all([
    supabase
      .from("contratos")
      .select(
        "id, status, origem, regra_calculo, qtd_parcelas, dias_entre_parcelas, data_liberacao, primeiro_vencimento, valor_principal::text, valor_total::text, clientes(id, nome_fantasia, telefone)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("v_contratos_situacao")
      .select(
        "parcelas, parcelas_pagas, parcelas_em_atraso, maior_atraso_dias, proximo_vencimento, valor_parcelas::text, encargos::text, abatido::text, saldo::text, saldo_em_atraso::text",
      )
      .eq("contrato_id", id)
      .maybeSingle(),
    supabase
      .from("v_parcelas_situacao")
      .select(
        "parcela_id, numero, vencimento, valor_total::text, encargos::text, abatido::text, saldo::text, dias_atraso",
      )
      .eq("contrato_id", id)
      .order("numero"),
    supabase
      .from("lancamentos")
      .select(
        "id, tipo, valor::text, data_competencia, forma_pagamento, observacao, estorno_de, criado_em, parcelas(numero)",
      )
      .eq("contrato_id", id)
      .order("criado_em"),
  ]);

  const erro = contrato.error ?? situacao.error ?? parcelas.error ?? lancamentos.error;
  if (erro) return <p role="alert">Erro ao carregar: {erro.message}</p>;
  if (!contrato.data) notFound();

  const c = contrato.data;
  const s = situacao.data;
  const ativo = c.status === "ativo";
  const estornados = new Set(
    (lancamentos.data ?? []).flatMap((l) => (l.estorno_de ? [l.estorno_de] : [])),
  );
  const aviso = typeof feito === "string" ? AVISOS[feito] : undefined;

  return (
    <>
      <h1>
        {/* A ficha do cliente (/clientes/[id], D4) é da frente C: ligar quando existir. */}
        {c.clientes?.nome_fantasia ?? "Contrato"}{" "}
        <span className={estilos.selo} data-status={c.status}>
          {STATUS_CONTRATO[c.status]}
        </span>
      </h1>
      {aviso ? <p role="status" className={estilos.emDia}>{aviso}</p> : null}

      <p className={estilos.ajuda}>
        {c.origem === "em_andamento"
          ? `Contrato vindo do caderno · ${c.qtd_parcelas} parcelas`
          : `Emprestado ${formatarReais(c.valor_principal)} em ${formatarData(c.data_liberacao)} · ${c.qtd_parcelas} parcelas a cada ${c.dias_entre_parcelas} dias · total acordado ${formatarReais(c.valor_total)}`}
      </p>

      {s ? (
        <dl className={estilos.resumo}>
          <div>
            <dt>Saldo a receber</dt>
            <dd>{formatarReais(s.saldo)}</dd>
          </div>
          <div>
            <dt>Em atraso</dt>
            <dd className={ehPositivo(s.saldo_em_atraso) ? estilos.atraso : undefined}>
              {formatarReais(s.saldo_em_atraso)}
            </dd>
          </div>
          <div>
            <dt>Recebido</dt>
            <dd>{formatarReais(s.abatido)}</dd>
          </div>
          <div>
            <dt>Parcelas pagas</dt>
            <dd>
              {s.parcelas_pagas} de {s.parcelas}
            </dd>
          </div>
          <div>
            <dt>Próximo vencimento</dt>
            <dd>{formatarData(s.proximo_vencimento)}</dd>
          </div>
        </dl>
      ) : null}

      <h2>Parcelas</h2>
      <div className={estilos.rolagem}>
        <table className={estilos.tabela}>
          <thead>
            <tr>
              <th>Nº</th>
              <th>Vencimento</th>
              <th className={estilos.numero}>Valor</th>
              <th className={estilos.numero}>Multa/juros</th>
              <th className={estilos.numero}>Pago</th>
              <th className={estilos.numero}>Saldo</th>
              <th>Situação</th>
              <th>
                <span className={estilos.oculto}>Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(parcelas.data ?? []).map((p) => {
              const aberta = ehPositivo(p.saldo);
              const atraso = p.dias_atraso ?? 0;
              return (
                <tr key={p.parcela_id ?? p.numero}>
                  <td>{p.numero}</td>
                  <td>{formatarData(p.vencimento)}</td>
                  <td className={estilos.numero}>{formatarReais(p.valor_total)}</td>
                  <td className={estilos.numero}>
                    {ehPositivo(p.encargos) ? formatarReais(p.encargos) : "—"}
                  </td>
                  <td className={estilos.numero}>
                    {ehPositivo(p.abatido) ? formatarReais(p.abatido) : "—"}
                  </td>
                  <td className={estilos.numero}>{formatarReais(p.saldo)}</td>
                  <td>
                    {!aberta ? (
                      <span className={estilos.emDia}>Paga</span>
                    ) : atraso > 0 ? (
                      <span className={estilos.atraso}>
                        {atraso} {atraso === 1 ? "dia" : "dias"} de atraso
                      </span>
                    ) : (
                      "A vencer"
                    )}
                  </td>
                  <td>
                    {ativo && aberta ? (
                      <span className={estilos.acoes}>
                        <Link href={`/contratos/${c.id}/pagamento?parcela=${p.parcela_id}`}>
                          Receber
                        </Link>
                        {atraso > 0 ? (
                          <Link href={`/contratos/${c.id}/multa?parcela=${p.parcela_id}`}>
                            Multa
                          </Link>
                        ) : null}
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2>Extrato</h2>
      <p className={estilos.ajuda}>
        Nada se apaga: uma correção é um estorno, que fica registrado com o motivo.
      </p>
      <div className={estilos.rolagem}>
        <table className={estilos.tabela}>
          <thead>
            <tr>
              <th>Data</th>
              <th>Tipo</th>
              <th>Parcela</th>
              <th className={estilos.numero}>Valor</th>
              <th>Forma</th>
              <th>Observação</th>
              <th>
                <span className={estilos.oculto}>Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(lancamentos.data ?? []).map((l) => {
              const estornado = estornados.has(l.id);
              return (
                <tr key={l.id} className={estornado ? estilos.estornado : undefined}>
                  <td>{formatarData(l.data_competencia)}</td>
                  <td>{TIPOS_LANCAMENTO[l.tipo]}</td>
                  <td>{l.parcelas?.numero ?? "—"}</td>
                  <td className={estilos.numero}>{formatarReais(l.valor)}</td>
                  <td>{l.forma_pagamento ? FORMAS_PAGAMENTO[l.forma_pagamento] : "—"}</td>
                  <td>{l.observacao ?? ""}</td>
                  <td>
                    {estornado ? (
                      "Estornado"
                    ) : l.tipo !== "estorno" ? (
                      <Link href={`/contratos/${c.id}/estorno?lancamento=${l.id}`}>
                        Estornar
                      </Link>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
