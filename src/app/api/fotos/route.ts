import { obterPerfil } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

// Recebe uma foto da fila do service worker e grava com a sessão do
// motoboy: o Storage (política da pasta) e a RLS de fotos decidem.
// Resposta 2xx = pode apagar da fila; 401/5xx = tentar de novo;
// outros 4xx = recusa definitiva.

const BUCKET = "fotos-visitas";
const TAMANHO_MAXIMO = 3 * 1024 * 1024; // a foto já chega comprimida (~1600 px)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resposta(status: number, corpo: Record<string, unknown>) {
  return Response.json(corpo, { status });
}

function coordenada(valor: FormDataEntryValue | null): number | null {
  if (typeof valor !== "string" || valor === "") return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

export async function POST(request: Request) {
  const perfil = await obterPerfil();
  if (!perfil) return resposta(401, { erro: "Sessão expirada." });
  if (perfil.papel !== "motoboy") {
    return resposta(403, { erro: "Apenas motoboys enviam fotos de visita." });
  }

  const form = await request.formData();
  const id = form.get("id");
  const visitaId = form.get("visita_id");
  const arquivo = form.get("arquivo");
  const capturadaEm = form.get("capturada_no_aparelho_em");

  if (typeof id !== "string" || !UUID.test(id)) {
    return resposta(400, { erro: "id inválido." });
  }
  if (typeof visitaId !== "string" || !UUID.test(visitaId)) {
    return resposta(400, { erro: "visita_id inválido." });
  }
  if (!(arquivo instanceof Blob) || arquivo.type !== "image/jpeg") {
    return resposta(400, { erro: "A foto deve ser JPEG." });
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return resposta(413, { erro: "Foto grande demais." });
  }

  // Pasta = id do motoboy (exigido pela política do bucket).
  const caminho = `${perfil.id}/${visitaId}/${id}.jpg`;
  const supabase = await criarClienteServidor();

  const envio = await supabase.storage
    .from(BUCKET)
    .upload(caminho, arquivo, { contentType: "image/jpeg", upsert: false });
  // Reenvio depois de uma falha no meio: o arquivo já está lá, segue.
  const jaExiste =
    envio.error && /already exists|duplicate/i.test(envio.error.message);
  if (envio.error && !jaExiste) {
    // Política do bucket = recusa definitiva; o resto (instabilidade) = retry.
    const negado = /row-level security|unauthorized|not allowed/i.test(envio.error.message);
    return resposta(negado ? 403 : 502, { erro: `Storage: ${envio.error.message}` });
  }

  const { error } = await supabase.from("fotos").insert({
    visita_id: visitaId,
    // Formato do comentário do schema: fotos-visitas/<motoboy_id>/<visita_id>/<arquivo>
    caminho_storage: `${BUCKET}/${caminho}`,
    latitude: coordenada(form.get("latitude")),
    longitude: coordenada(form.get("longitude")),
    capturada_no_aparelho_em:
      typeof capturadaEm === "string" && capturadaEm ? capturadaEm : null,
  });

  if (error && error.code !== "23505") {
    // 42501 = RLS (visita de outro motoboy). Sem retry.
    const status = error.code === "42501" ? 403 : 500;
    return resposta(status, { erro: error.message });
  }

  return resposta(201, { caminho: `${BUCKET}/${caminho}` });
}
