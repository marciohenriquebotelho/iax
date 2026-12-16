import { Suspense } from "react";
import Link from "next/link";
import { exigirPapel } from "@/lib/auth/sessao";
import { registrarContratoEmAndamento } from "../acoes";
import { clientesParaContrato } from "../_componentes/clientes";
import { FormularioAcao } from "../_componentes/formulario-acao";
import estilos from "../contratos.module.css";
import { LinhasParcelas } from "./linhas-parcelas";

export default function PaginaContratoEmAndamento({
  searchParams,
}: PageProps<"/contratos/em-andamento">) {
  return (
    <main>
      <p className={estilos.voltar}>
        <Link href="/contratos">← Contratos</Link>
      </p>
      <h1>Contrato do caderno</h1>
      <p>
        Para contratos que já estão correndo: digite só as parcelas que ainda faltam,
        com o valor de cada uma. O que já foi pago antes não entra.
      </p>
      <Suspense fallback={<p>Carregando…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Conteudo({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirPapel("dono");
  const [{ cliente }, { clientes, erro }] = await Promise.all([
    searchParams,
    clientesParaContrato(),
  ]);
  if (erro) return <p role="alert">Erro ao carregar clientes: {erro.message}</p>;

  return (
    <FormularioAcao
      acao={registrarContratoEmAndamento}
      rotulo="Registrar contrato"
      rotuloEnviando="Registrando…"
    >
      <label>
        Cliente
        <select
          name="cliente_id"
          required
          defaultValue={typeof cliente === "string" ? cliente : ""}
        >
          <option value="" disabled>
            Escolha o cliente
          </option>
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome_fantasia}
            </option>
          ))}
        </select>
      </label>
      <LinhasParcelas />
      <p className={estilos.ajuda}>
        Como não se sabe quanto de cada parcela é juros, o valor inteiro entra como
        principal.
      </p>
    </FormularioAcao>
  );
}
