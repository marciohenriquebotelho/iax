import {
  BANCO_FILA,
  LOJA_FILA,
  TAG_SYNC,
  VERSAO_BANCO_FILA,
  type ItemFila,
} from "./contrato";

// Só roda no navegador (Client Components).

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BANCO_FILA, VERSAO_BANCO_FILA);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(LOJA_FILA)) {
        req.result.createObjectStore(LOJA_FILA, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enfileirar(item: ItemFila): Promise<void> {
  const db = await abrirBanco();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(LOJA_FILA, "readwrite");
    tx.objectStore(LOJA_FILA).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  await pedirEnvio();
}

export async function contarFila(): Promise<{ pendentes: number; comErro: number }> {
  const db = await abrirBanco();
  const itens = await new Promise<ItemFila[]>((resolve, reject) => {
    const req = db.transaction(LOJA_FILA).objectStore(LOJA_FILA).getAll();
    req.onsuccess = () => resolve(req.result as ItemFila[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  const comErro = itens.filter((i) => i.erro).length;
  return { pendentes: itens.length - comErro, comErro };
}

type RegistroComSync = ServiceWorkerRegistration & {
  sync?: { register(tag: string): Promise<void> };
};

/**
 * Pede ao service worker para esvaziar a fila. Usa Background Sync quando
 * existe (Chrome/Android: reenvia sozinho quando a rede volta, mesmo com o
 * app fechado) e, em todo caso, manda uma mensagem para tentar já.
 */
export async function pedirEnvio(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registro = (await navigator.serviceWorker.ready) as RegistroComSync;
  try {
    await registro.sync?.register(TAG_SYNC);
  } catch {
    // Sem permissão de background sync: fica a mensagem abaixo e o "online".
  }
  registro.active?.postMessage({ tipo: "processar-fila" });
}
