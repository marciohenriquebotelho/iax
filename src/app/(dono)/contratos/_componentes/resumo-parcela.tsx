import { ehPositivo, formatarData, formatarReais } from "@/lib/formato";
import estilos from "../contratos.module.css";

// Colunas de view chegam como anuláveis no tipo gerado.
type Parcela = {
  numero: number | null;
  vencimento: string | null;
  valor_total: string | null;
  encargos: string | null;
  abatido: string | null;
  saldo: string | null;
  dias_atraso: number | null;
};

export function ResumoParcela({ parcela }: { parcela: Parcela }) {
  const atraso = parcela.dias_atraso ?? 0;
  return (
    <dl className={estilos.resumo}>
      <div>
        <dt>Parcela</dt>
        <dd>
          {parcela.numero} · {formatarData(parcela.vencimento)}
        </dd>
      </div>
      <div>
        <dt>Valor</dt>
        <dd>{formatarReais(parcela.valor_total)}</dd>
      </div>
      {ehPositivo(parcela.encargos) ? (
        <div>
          <dt>Multa/juros</dt>
          <dd>{formatarReais(parcela.encargos)}</dd>
        </div>
      ) : null}
      <div>
        <dt>Já pago</dt>
        <dd>{formatarReais(parcela.abatido)}</dd>
      </div>
      <div>
        <dt>Saldo</dt>
        <dd className={atraso > 0 ? estilos.atraso : undefined}>
          {formatarReais(parcela.saldo)}
        </dd>
      </div>
      {atraso > 0 ? (
        <div>
          <dt>Atraso</dt>
          <dd className={estilos.atraso}>{atraso} dias</dd>
        </div>
      ) : null}
    </dl>
  );
}
