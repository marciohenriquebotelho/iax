/** O mínimo do cliente que um canal de notificação precisa. */
export type ClienteNotificavel = {
  nome_fantasia: string;
  telefone: string | null;
};

/**
 * Dados de cada modelo. Valores em dinheiro chegam como texto já vindo do
 * banco (coluna::text) e são formatados por src/lib/formato.
 */
export type DadosPorModelo = {
  lembrete_vencimento: { valor: string; vencimento: string };
  parcela_em_atraso: { valor: string; dias_atraso: number };
  confirmacao_pagamento: { valor: string; data: string };
};

export type ModeloMensagem = keyof DadosPorModelo;

/** O que o envio produziu. O link é aberto por uma pessoa: nada é enviado sozinho. */
export type ResultadoEnvio = { canal: "whatsapp-link"; url: string; texto: string };

/**
 * Porta de saída das notificações. Hoje só existe o canal que monta link
 * do WhatsApp; uma API oficial, se vier, é outra implementação desta interface.
 */
export interface Notificador {
  enviar<M extends ModeloMensagem>(
    cliente: ClienteNotificavel,
    modelo: M,
    dados: DadosPorModelo[M],
  ): Promise<ResultadoEnvio>;
}
