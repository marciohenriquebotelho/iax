import { montarTexto } from "./modelos";
import type { Notificador } from "./tipos";

/**
 * Canal "link do WhatsApp": só monta https://wa.me/<telefone>?text=<texto>.
 * Não chama nenhuma API; quem envia é a pessoa que abre o link.
 * O telefone precisa ter DDI e DDD (ex.: 5511999990001).
 */
export const whatsappLink: Notificador = {
  async enviar(cliente, modelo, dados) {
    const telefone = (cliente.telefone ?? "").replace(/\D/g, "");
    if (telefone.length < 12) {
      throw new Error(
        `Telefone sem DDI/DDD para ${cliente.nome_fantasia}: "${cliente.telefone ?? ""}".`,
      );
    }
    const texto = montarTexto(modelo, cliente.nome_fantasia, dados);
    const url = `https://wa.me/${telefone}?text=${encodeURIComponent(texto)}`;
    return { canal: "whatsapp-link", url, texto };
  },
};
