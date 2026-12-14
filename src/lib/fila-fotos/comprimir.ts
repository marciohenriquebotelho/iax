// Compressão no aparelho antes de enfileirar: lado maior ~1600 px, JPEG ~0,7.
const LADO_MAXIMO = 1600;
const QUALIDADE = 0.7;

export async function comprimirFoto(arquivo: Blob): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo, {
    imageOrientation: "from-image",
  });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const largura = Math.round(imagem.width * escala);
  const altura = Math.round(imagem.height * escala);

  try {
    if (typeof OffscreenCanvas !== "undefined") {
      const tela = new OffscreenCanvas(largura, altura);
      tela.getContext("2d")!.drawImage(imagem, 0, 0, largura, altura);
      return await tela.convertToBlob({ type: "image/jpeg", quality: QUALIDADE });
    }
    const tela = document.createElement("canvas");
    tela.width = largura;
    tela.height = altura;
    tela.getContext("2d")!.drawImage(imagem, 0, 0, largura, altura);
    return await new Promise<Blob>((resolve, reject) =>
      tela.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Falha ao gerar JPEG."))),
        "image/jpeg",
        QUALIDADE,
      ),
    );
  } finally {
    imagem.close();
  }
}

/** Posição atual, ou null se negada/indisponível em até 8 s. */
export function obterPosicao(): Promise<{ latitude: number; longitude: number } | null> {
  if (!("geolocation" in navigator)) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });
}
