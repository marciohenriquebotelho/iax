import { Suspense } from "react";
import Link from "next/link";
import { exigirPapel } from "@/lib/auth/sessao";
import { STATUS_CONTRATO, type StatusContrato } from "@/lib/contratos/rotulos";
import { ehPositivo, formatarData, formatarReais } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";
import estilos from "./contratos.module.css";

const FILTROS = {
  ativos: { rotulo: "Ativos", status: ["ativo"] },
  quitados: { rotulo: "Quitados", status: ["quitado"] },
  outros: { rotulo: "Cancelados e renegociados", status: ["cancelado", "renegociado"] },
} as const satisfies Record<string, { rotulo: string; status: readonly StatusContrato[] }>;
type Filtro = keyof typeof FILTROS;

export default function PaginaContratos({ searchParams }: PageProps<"/contratos">) {
  return (
    <main>
      <h1>Contratos</h1>
      <p className={estilos.acoes}>
        <Link href="/contratos/novo">Novo contrato</Link>
        <Link href="/contratos/em-andamento">Contrato do caderno</Link>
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
    typeof bruto === "string" && bruto in FILTROS ? (bruto as Filtro) : "ativos";

  const supabase = await criarClienteServidor();
  // Totais por contrato somados no banco (v_contratos_situacao).
  const { data, error } = await supabase
    .from("v_contratos_situacao")
    .select(
      "contrato_id, status_contrato, parcelas, parcelas_pagas, maior_atraso_dias, proximo_vencimento, saldo::text, saldo_em_atraso::text, cliente_nome",
    )
    .in("status_contrato", [...FILTROS[filtro].status])
    .order("maior_atraso_dias", { ascending: false })
    .order("proximo_vencimento", { ascending: true, nullsFirst: false })
    .limit(300);

  return (
    <>
      <nav className={estilos.acoes} aria-label="Filtrar contratos">
        {(Object.keys(FILTROS) as Filtro[]).map((chave) => (
          <Link
            key={chave}
            href={chave === "ativos" ? "/contratos" : `/contratos?filtro=${chave}`}
            aria-current={chave === filtro ? "page" : undefined}
          >
            {FILTROS[chave].rotulo}
          </Link>
        ))}
      </nav>
      {error ? <p role="alert">{error.message}</p> : null}
      {data && data.length === 0 ? <p>Nenhum contrato aqui.</p> : null}
      {data && data.length > 0 ? (
        <div className={estilos.rolagem}>
          <table className={estilos.tabela}>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Situação</th>
                <th>Parcelas</th>
                <th>Próximo vencimento</th>
                <th className={estilos.numero}>Saldo</th>
                <th className={estilos.numero}>Em atraso</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.contrato_id}>
                  <td>
                    <Link href={`/contratos/${c.contrato_id}`}>
                      {c.cliente_nome ?? c.contrato_id?.slice(0, 8)}
                    </Link>
                  </td>
                  <td>
                    {c.status_contrato ? STATUS_CONTRATO[c.status_contrato] : "—"}
                    {(c.maior_atraso_dias ?? 0) > 0 ? (
                      <span className={estilos.atraso}> · {c.maior_atraso_dias} dias</span>
                    ) : null}
                  </td>
                  <td>
                    {c.parcelas_pagas}/{c.parcelas}
                  </td>
                  <td>{formatarData(c.proximo_vencimento)}</td>
                  <td className={estilos.numero}>{formatarReais(c.saldo)}</td>
                  <td className={`${estilos.numero} ${ehPositivo(c.saldo_em_atraso) ? estilos.atraso : ""}`}>
                    {ehPositivo(c.saldo_em_atraso) ? formatarReais(c.saldo_em_atraso) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
