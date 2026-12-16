import { Suspense } from "react";
import Link from "next/link";
import { exigirPapel } from "@/lib/auth/sessao";
import { FORMAS_PAGAMENTO, ehFormaPagamento } from "@/lib/contratos/rotulos";
import { mensagemDoErro } from "@/lib/contratos/estado";
import { formatarData, formatarReais, lerValorDigitado } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarContrato } from "../acoes";
import { clientesParaContrato } from "../_componentes/clientes";
import { uuidValido } from "../_componentes/dados";
import { FormularioAcao } from "../_componentes/formulario-acao";
import estilos from "../contratos.module.css";

type Busca = Record<string, string | string[] | undefined>;

export default function PaginaNovoContrato({ searchParams }: PageProps<"/contratos/novo">) {
  return (
    <main>
      <p className={estilos.voltar}>
        <Link href="/contratos">← Contratos</Link>
      </p>
      <h1>Novo contrato</h1>
      <Suspense fallback={<p>Carregando…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function campo(busca: Busca, nome: string): string {
  const v = busca[nome];
  return typeof v === "string" ? v.trim() : "";
}

async function Conteudo({ searchParams }: { searchParams: Promise<Busca> }) {
  await exigirPapel("dono");
  const busca = await searchParams;
  const supabase = await criarClienteServidor();
  const [{ clientes, erro }, { data: hoje }] = await Promise.all([
    clientesParaContrato(),
    supabase.rpc("hoje"),
  ]);
  if (erro) return <p role="alert">Erro ao carregar clientes: {erro.message}</p>;

  const v = {
    cliente: campo(busca, "cliente"),
    valor: campo(busca, "valor"),
    total: campo(busca, "total"),
    qtd: campo(busca, "qtd") || "6",
    dias: campo(busca, "dias") || "7",
    liberacao: campo(busca, "liberacao") || hoje || "",
    primeiro: campo(busca, "primeiro"),
    forma: ehFormaPagamento(campo(busca, "forma")) ? campo(busca, "forma") : "pix",
  };
  const simular = campo(busca, "simular") === "1";

  return (
    <>
      {/* Passo 1: condições. GET: a simulação vira URL e não grava nada. */}
      <form method="get" action="/contratos/novo" className={estilos.formulario}>
        <input type="hidden" name="simular" value="1" />
        <label>
          Cliente
          <select name="cliente" required defaultValue={v.cliente}>
            <option value="" disabled>
              Escolha o cliente
            </option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome_fantasia}
                {c.status === "prospecto" ? " (prospecto)" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className={estilos.dupla}>
          <label>
            Valor emprestado
            <input name="valor" inputMode="decimal" required placeholder="1.000,00" defaultValue={v.valor} />
          </label>
          <label>
            Total a receber
            <input name="total" inputMode="decimal" required placeholder="1.500,00" defaultValue={v.total} />
          </label>
        </div>
        <div className={estilos.dupla}>
          <label>
            Parcelas
            <input name="qtd" type="number" min={1} max={360} required defaultValue={v.qtd} />
          </label>
          <label>
            Intervalo (dias)
            <input name="dias" type="number" min={1} max={365} required defaultValue={v.dias} />
          </label>
        </div>
        <div className={estilos.dupla}>
          <label>
            Liberação
            <input name="liberacao" type="date" required defaultValue={v.liberacao} />
          </label>
          <label>
            1º vencimento <span className={estilos.ajuda}>(opcional)</span>
            <input name="primeiro" type="date" defaultValue={v.primeiro} />
          </label>
        </div>
        <label>
          Forma de liberação
          <select name="forma" defaultValue={v.forma}>
            {Object.entries(FORMAS_PAGAMENTO).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        <p className={estilos.ajuda}>
          Sem 1º vencimento, ele cai na liberação + intervalo.
        </p>
        <button type="submit" className={simular ? estilos.botaoSecundario : undefined}>
          {simular ? "Simular de novo" : "Simular parcelas"}
        </button>
      </form>

      {simular ? <Simulacao v={v} /> : null}
    </>
  );
}

async function Simulacao({
  v,
}: {
  v: {
    cliente: string;
    valor: string;
    total: string;
    qtd: string;
    dias: string;
    liberacao: string;
    primeiro: string;
    forma: string;
  };
}) {
  const valor = lerValorDigitado(v.valor);
  const total = lerValorDigitado(v.total);
  if (valor === null || total === null) {
    return <p role="alert">Valores inválidos. Use, por exemplo, 1.500,00.</p>;
  }
  if (!uuidValido(v.cliente)) return <p role="alert">Escolha o cliente.</p>;

  // Passo 2: o banco calcula; o front só mostra (valores como texto).
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .rpc("simular_contrato", {
      p_valor: valor as unknown as number,
      p_valor_total: total as unknown as number,
      p_qtd: Number(v.qtd),
      p_data_liberacao: v.liberacao,
      p_primeiro_vencimento: (v.primeiro || null) as string,
      p_dias_entre: Number(v.dias),
    })
    .select("numero, vencimento, valor_principal::text, valor_juros::text, valor_total::text");
  if (error) return <p role="alert">{mensagemDoErro(error)}</p>;

  return (
    <section>
      <h2>Parcelas</h2>
      <p>
        Emprestado {formatarReais(valor)} · total {formatarReais(total)} · regra
        acréscimo fixo (a diferença de arredondamento vai na última parcela).
      </p>
      <div className={estilos.rolagem}>
        <table className={estilos.tabela}>
          <thead>
            <tr>
              <th>Nº</th>
              <th>Vencimento</th>
              <th className={estilos.numero}>Principal</th>
              <th className={estilos.numero}>Acréscimo</th>
              <th className={estilos.numero}>Parcela</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((p) => (
              <tr key={p.numero}>
                <td>{p.numero}</td>
                <td>{formatarData(p.vencimento)}</td>
                <td className={estilos.numero}>{formatarReais(p.valor_principal)}</td>
                <td className={estilos.numero}>{formatarReais(p.valor_juros)}</td>
                <td className={estilos.numero}>{formatarReais(p.valor_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <FormularioAcao acao={criarContrato} rotulo="Confirmar contrato" rotuloEnviando="Criando…">
        <input type="hidden" name="cliente_id" value={v.cliente} />
        <input type="hidden" name="valor" value={valor} />
        <input type="hidden" name="total" value={total} />
        <input type="hidden" name="qtd" value={v.qtd} />
        <input type="hidden" name="dias" value={v.dias} />
        <input type="hidden" name="liberacao" value={v.liberacao} />
        <input type="hidden" name="primeiro" value={v.primeiro} />
        <input type="hidden" name="forma" value={v.forma} />
        <p className={estilos.ajuda}>
          Ao confirmar, o banco grava o contrato, estas parcelas e a liberação de{" "}
          {formatarReais(valor)}. Depois disso nada se apaga; correções são estornos.
        </p>
      </FormularioAcao>
    </section>
  );
}
