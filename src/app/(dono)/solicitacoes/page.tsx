import { Suspense } from "react";
import Link from "next/link";
import { exigirPapel } from "@/lib/auth/sessao";
import { formatarDataHora, formatarReais } from "@/lib/formato";
import {
  rotuloMotivo,
  STATUS,
  type StatusSolicitacao,
} from "@/lib/solicitacoes/rotulos";
import { criarClienteServidor } from "@/lib/supabase/server";
import { analisarSolicitacao } from "./acoes";
import estilos from "./solicitacoes.module.css";

const FILTROS = {
  abertas: { rotulo: "Abertas", status: ["nova", "em_analise"] },
  aprovada: { rotulo: "Aprovadas", status: ["aprovada"] },
  recusada: { rotulo: "Recusadas", status: ["recusada"] },
} as const satisfies Record<
  string,
  { rotulo: string; status: readonly StatusSolicitacao[] }
>;
type Filtro = keyof typeof FILTROS;

export default function PaginaSolicitacoes({
  searchParams,
}: PageProps<"/solicitacoes">) {
  return (
    <main>
      <h1>Solicitações</h1>
      <p>
        Pedidos enviados pela página pública{" "}
        <Link href="/solicitar">/solicitar</Link>.
      </p>
      <Suspense fallback={<p>Carregando…</p>}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Lista({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirPapel("dono");
  const { filtro: bruto } = await searchParams;
  const filtro: Filtro =
    typeof bruto === "string" && bruto in FILTROS ? (bruto as Filtro) : "abertas";

  const supabase = await criarClienteServidor();
  // O dono lê a tabela direto (RLS: eh_dono()). Dinheiro como texto.
  const { data, error } = await supabase
    .from("solicitacoes")
    .select(
      "id, nome, documento, telefone, email, nome_comercio, ramo, cidade, endereco, renda_mensal::text, valor_desejado::text, motivo, motivo_detalhe, status, observacao_dono, analisada_em, recebida_em",
    )
    .in("status", [...FILTROS[filtro].status])
    .order("recebida_em", { ascending: false })
    .limit(200);

  return (
    <>
      <nav className={estilos.filtros} aria-label="Filtrar solicitações">
        {(Object.keys(FILTROS) as Filtro[]).map((chave) => (
          <Link
            key={chave}
            href={chave === "abertas" ? "/solicitacoes" : `/solicitacoes?filtro=${chave}`}
            aria-current={chave === filtro ? "page" : undefined}
          >
            {FILTROS[chave].rotulo}
          </Link>
        ))}
      </nav>

      {error ? <p role="alert">{error.message}</p> : null}
      {data && data.length === 0 ? <p>Nenhuma solicitação aqui.</p> : null}

      <ol className={estilos.lista}>
        {(data ?? []).map((s) => (
          <li key={s.id} className={estilos.item}>
            <div className={estilos.topo}>
              <h2>{s.nome_comercio}</h2>
              <span className={estilos.status} data-status={s.status}>
                {STATUS[s.status]}
              </span>
            </div>
            <p className={estilos.meta}>
              Recebida em {formatarDataHora(s.recebida_em)}
              {s.analisada_em
                ? ` · analisada em ${formatarDataHora(s.analisada_em)}`
                : ""}
            </p>

            <dl className={estilos.dados}>
              <dt>Renda mensal</dt>
              <dd className={estilos.numero}>{formatarReais(s.renda_mensal)}</dd>
              <dt>Valor pedido</dt>
              <dd className={estilos.numero}>
                {s.valor_desejado ? formatarReais(s.valor_desejado) : "—"}
              </dd>
              <dt>Motivo</dt>
              <dd>
                {rotuloMotivo(s.motivo)}
                {s.motivo_detalhe ? (
                  <span className={estilos.detalhe}>{s.motivo_detalhe}</span>
                ) : null}
              </dd>
              <dt>Responsável</dt>
              <dd>
                {s.nome} · {formatarDocumento(s.documento)}
              </dd>
              <dt>Contato</dt>
              <dd>
                <a href={`tel:+55${s.telefone}`}>{formatarTelefone(s.telefone)}</a>
                {s.email ? <> · {s.email}</> : null}
              </dd>
              <dt>Local</dt>
              <dd>
                {[s.ramo, s.cidade, s.endereco].filter(Boolean).join(" · ")}
              </dd>
              {s.observacao_dono ? (
                <>
                  <dt>Sua observação</dt>
                  <dd>{s.observacao_dono}</dd>
                </>
              ) : null}
            </dl>

            <form action={analisarSolicitacao} className={estilos.analise}>
              <input type="hidden" name="id" value={s.id} />
              <label>
                Situação
                <select
                  name="status"
                  defaultValue={s.status === "nova" ? "em_analise" : s.status}
                >
                  <option value="em_analise">{STATUS.em_analise}</option>
                  <option value="aprovada">{STATUS.aprovada}</option>
                  <option value="recusada">{STATUS.recusada}</option>
                </select>
              </label>
              <label className={estilos.obs}>
                Observação
                <input
                  name="observacao"
                  maxLength={2000}
                  defaultValue={s.observacao_dono ?? ""}
                />
              </label>
              <button type="submit">Salvar</button>
            </form>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Só formatação de exibição (nada de cálculo). */
function formatarDocumento(d: string): string {
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
}

function formatarTelefone(t: string): string {
  const local = t.length > 11 ? t.slice(-11) : t;
  return local.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3");
}
