// Contrato da fila de fotos, compartilhado entre a página e o service worker.
// public/sw.js é JavaScript puro e repete estas constantes: mude nos dois.
export const BANCO_FILA = "iax-campo";
export const VERSAO_BANCO_FILA = 1;
export const LOJA_FILA = "fila-fotos";
export const TAG_SYNC = "enviar-fotos";
export const ROTA_UPLOAD = "/api/fotos";

export type ItemFila = {
  /** uuid gerado no aparelho; vira o nome do arquivo (reenvio idempotente). */
  id: string;
  visitaId: string;
  arquivo: Blob;
  latitude: number | null;
  longitude: number | null;
  /** Hora do aparelho. A hora oficial (recebida_em) é do servidor. */
  capturadaNoAparelhoEm: string;
  criadoEm: string;
  tentativas: number;
  /** Motivo da última tentativa que falhou e será repetida (rede, 401, 5xx). */
  ultimaFalha?: string;
  /** Preenchido quando o servidor recusa de vez (não adianta reenviar). */
  erro: string | null;
};

export type MensagemDoSW = {
  tipo: "fila-atualizada";
  pendentes: number;
  comErro: number;
};
