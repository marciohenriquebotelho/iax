"use client";

import { useActionState } from "react";
import { MOTIVOS } from "@/lib/solicitacoes/rotulos";
import { enviarSolicitacao, type EstadoSolicitacao } from "./acoes";
import estilos from "./solicitar.module.css";

const ESTADO_INICIAL: EstadoSolicitacao = {
  enviado: false,
  erro: null,
  valores: {},
};

export function FormularioSolicitacao() {
  const [estado, acao, enviando] = useActionState(
    enviarSolicitacao,
    ESTADO_INICIAL,
  );
  const v = estado.valores;

  if (estado.enviado) {
    return (
      <section className={estilos.recebido} role="status">
        <h2>Pedido recebido</h2>
        <p>
          Obrigado. Vamos analisar as informações e falar com você pelo
          telefone que informou. Se já tinha mandado um pedido com o mesmo
          CPF ou CNPJ, ele continua valendo: não precisa enviar de novo.
        </p>
      </section>
    );
  }

  return (
    <form action={acao} className={estilos.formulario}>
      <fieldset>
        <legend>Sobre você</legend>
        <label>
          Nome completo
          <input
            name="nome"
            autoComplete="name"
            required
            minLength={3}
            maxLength={120}
            defaultValue={v.nome}
          />
        </label>
        <label>
          CPF ou CNPJ
          <input
            name="documento"
            inputMode="numeric"
            required
            maxLength={18}
            defaultValue={v.documento}
          />
          <small>Só números ou com pontos e traço, como preferir.</small>
        </label>
        <div className={estilos.dupla}>
          <label>
            Telefone / WhatsApp
            <input
              name="telefone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="(11) 91234-5678"
              defaultValue={v.telefone}
            />
          </label>
          <label>
            E-mail <span className={estilos.opcional}>(opcional)</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={160}
              defaultValue={v.email}
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Sobre o seu comércio</legend>
        <div className={estilos.dupla}>
          <label>
            Nome do comércio
            <input
              name="nome_comercio"
              autoComplete="organization"
              required
              minLength={2}
              maxLength={120}
              defaultValue={v.nome_comercio}
            />
          </label>
          <label>
            Ramo <span className={estilos.opcional}>(opcional)</span>
            <input
              name="ramo"
              maxLength={80}
              placeholder="Mercadinho, salão, oficina…"
              defaultValue={v.ramo}
            />
          </label>
        </div>
        <div className={estilos.dupla}>
          <label>
            Cidade
            <input
              name="cidade"
              autoComplete="address-level2"
              required
              minLength={2}
              maxLength={80}
              defaultValue={v.cidade}
            />
          </label>
          <label>
            Endereço <span className={estilos.opcional}>(opcional)</span>
            <input
              name="endereco"
              autoComplete="street-address"
              maxLength={200}
              defaultValue={v.endereco}
            />
          </label>
        </div>
        <label>
          Renda mensal
          <input
            name="renda_mensal"
            inputMode="decimal"
            required
            placeholder="R$ 0,00"
            defaultValue={v.renda_mensal}
          />
          <small>Quanto entra por mês, somando o comércio e outras rendas.</small>
        </label>
      </fieldset>

      <fieldset>
        <legend>O empréstimo</legend>
        <label>
          Para que você precisa do dinheiro?
          {/* key: o reset do formulário não reaplica defaultValue em <select>. */}
          <select
            key={v.motivo ?? ""}
            name="motivo"
            required
            defaultValue={v.motivo ?? ""}
          >
            <option value="" disabled>
              Escolha um motivo
            </option>
            {Object.entries(MOTIVOS).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
        <label>
          Conte mais, se quiser{" "}
          <span className={estilos.opcional}>(opcional)</span>
          <textarea
            name="motivo_detalhe"
            rows={4}
            maxLength={1000}
            defaultValue={v.motivo_detalhe}
          />
        </label>
        <label>
          Valor que precisa{" "}
          <span className={estilos.opcional}>(opcional)</span>
          <input
            name="valor_desejado"
            inputMode="decimal"
            placeholder="R$ 0,00"
            defaultValue={v.valor_desejado}
          />
        </label>
      </fieldset>

      {/* Isca para robôs: fora da tela e fora da ordem de tabulação. */}
      <div className={estilos.isca} aria-hidden="true">
        <label>
          Site
          <input name="site" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <label className={estilos.consentimento}>
        <input
          key={v.consentimento ?? ""}
          type="checkbox"
          name="consentimento"
          value="sim"
          required
          defaultChecked={v.consentimento === "sim"}
        />
        <span>
          Autorizo a IAX Serviços a usar estes dados para analisar meu pedido
          de crédito e entrar em contato comigo.
        </span>
      </label>

      {estado.erro ? <p role="alert">{estado.erro}</p> : null}

      <button type="submit" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar pedido"}
      </button>
    </form>
  );
}
