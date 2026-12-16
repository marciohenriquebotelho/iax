// Service worker do app de campo. Escrito à mão, sem dependências.
// Faz uma coisa só: esvaziar a fila de fotos guardada no IndexedDB,
// enviando cada item para /api/fotos quando há conexão.
// Não intercepta requisições (sem cache de páginas): dados financeiros
// nunca ficam guardados no aparelho.
//
// As constantes abaixo repetem src/lib/fila-fotos/contrato.ts: mude nos dois.
const BANCO_FILA = "iax-campo";
const VERSAO_BANCO_FILA = 1;
const LOJA_FILA = "fila-fotos";
const TAG_SYNC = "enviar-fotos";
const ROTA_UPLOAD = "/api/fotos";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Background Sync (Chrome/Android): o navegador chama de novo quando a rede
// volta. Se sobrar item pendente, rejeitamos para ele tentar mais tarde.
self.addEventListener("sync", (event) => {
  if (event.tag !== TAG_SYNC) return;
  event.waitUntil(
    processarFila().then((pendentes) => {
      if (pendentes > 0) throw new Error(`${pendentes} foto(s) ainda na fila`);
    }),
  );
});

// A página pede envio imediato (ao enfileirar e no evento "online").
self.addEventListener("message", (event) => {
  if (event.data && event.data.tipo === "processar-fila") {
    event.waitUntil(processarFila());
  }
});

let emAndamento = null;

function processarFila() {
  // Uma passada por vez: duas abas não enviam o mesmo item em paralelo.
  if (!emAndamento) {
    emAndamento = enviarPendentes().finally(() => {
      emAndamento = null;
    });
  }
  return emAndamento;
}

async function enviarPendentes() {
  const db = await abrirBanco();
  const itens = await lerTodos(db);
  let pendentes = 0;

  for (const item of itens) {
    if (item.erro) continue;
    const resultado = await enviar(item);
    if (resultado === "enviado") {
      await apagar(db, item.id);
    } else if (resultado.tentarDepois) {
      await gravar(db, { ...item, tentativas: item.tentativas + 1, ultimaFalha: resultado.tentarDepois });
      pendentes++;
    } else {
      // Recusa definitiva (dado inválido, sem permissão): guarda o motivo e
      // não tenta de novo; a tela mostra.
      await gravar(db, { ...item, tentativas: item.tentativas + 1, erro: resultado.erro });
    }
  }

  await avisarPaginas(db);
  db.close();
  return pendentes;
}

async function enviar(item) {
  const corpo = new FormData();
  corpo.append("id", item.id);
  corpo.append("visita_id", item.visitaId);
  corpo.append("arquivo", item.arquivo, `${item.id}.jpg`);
  if (item.latitude != null) corpo.append("latitude", String(item.latitude));
  if (item.longitude != null) corpo.append("longitude", String(item.longitude));
  corpo.append("capturada_no_aparelho_em", item.capturadaNoAparelhoEm);

  let resposta;
  try {
    resposta = await fetch(ROTA_UPLOAD, {
      method: "POST",
      body: corpo,
      credentials: "same-origin",
      // Um redirecionamento (ex.: para /login) nunca conta como sucesso.
      redirect: "manual",
    });
  } catch (falha) {
    return { tentarDepois: `sem conexão (${falha && falha.message})` };
  }

  if (resposta.ok) return "enviado";
  // 401: sessão expirou; manter na fila até o motoboy entrar de novo.
  if (resposta.type === "opaqueredirect") return { tentarDepois: "redirecionado" };
  if (resposta.status === 401 || resposta.status >= 500) {
    return { tentarDepois: `HTTP ${resposta.status}` };
  }
  let motivo = `HTTP ${resposta.status}`;
  try {
    const json = await resposta.json();
    if (json && json.erro) motivo = json.erro;
  } catch {
    // corpo sem JSON
  }
  return { erro: motivo };
}

async function avisarPaginas(db) {
  const itens = await lerTodos(db);
  const comErro = itens.filter((i) => i.erro).length;
  const mensagem = { tipo: "fila-atualizada", pendentes: itens.length - comErro, comErro };
  const janelas = await self.clients.matchAll({ type: "window" });
  for (const janela of janelas) janela.postMessage(mensagem);
}

// --- IndexedDB -------------------------------------------------------------

function abrirBanco() {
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

function lerTodos(db) {
  return new Promise((resolve, reject) => {
    const req = db.transaction(LOJA_FILA).objectStore(LOJA_FILA).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function emTransacao(db, acao) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LOJA_FILA, "readwrite");
    acao(tx.objectStore(LOJA_FILA));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function gravar(db, item) {
  return emTransacao(db, (loja) => loja.put(item));
}

function apagar(db, id) {
  return emTransacao(db, (loja) => loja.delete(id));
}
