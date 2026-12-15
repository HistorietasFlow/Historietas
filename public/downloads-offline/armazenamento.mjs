function abrirBanco() {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open("historietas-downloads-piloto", 1);
    pedido.onupgradeneeded = () => {
      const banco = pedido.result;
      banco.createObjectStore("obras", { keyPath: ["conta", "id"] }).createIndex("conta", "conta");
      banco.createObjectStore("meta");
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

async function transacao(nome, modo, operar, sinal) {
  sinal?.throwIfAborted();
  const banco = await abrirBanco();
  try {
    sinal?.throwIfAborted();
    return await new Promise((resolve, reject) => {
      const operacao = banco.transaction(nome, modo);
      const cancelar = () => operacao.abort();
      sinal?.addEventListener("abort", cancelar, { once: true });
      let resultado;
      let erro;
      operacao.oncomplete = () => {
        sinal?.removeEventListener("abort", cancelar);
        resolve(resultado?.result);
      };
      operacao.onerror = evento => { erro = evento.target.error; };
      operacao.onabort = () => {
        sinal?.removeEventListener("abort", cancelar);
        reject(sinal?.reason ?? erro ?? operacao.error);
      };
      resultado = operar(operacao.objectStore(nome));
    });
  } finally {
    banco.close();
  }
}

export const lerSessao = () => transacao("meta", "readonly", dados => dados.get("sessao"));
export const salvarSessao = sessao => transacao("meta", "readwrite", dados => dados.put(sessao, "sessao"));
export const listarObras = conta => transacao("obras", "readonly", dados => dados.index("conta").getAll(conta));
export const excluirObra = (conta, id) => transacao("obras", "readwrite", dados => dados.delete([conta, id]));

export function salvarObra(conta, obra, sinal) {
  const bytes = new Blob([JSON.stringify(obra)]).size;
  const copia = { ...obra, conta, bytes, estado: "disponivel" };
  return transacao("obras", "readwrite", dados => dados.put(copia), sinal);
}

export function invalidarObra(obra, estado) {
  return transacao("obras", "readwrite", dados => {
    const pedido = dados.get([obra.conta, obra.id]);
    pedido.onsuccess = () => {
      const atual = pedido.result;
      if (atual?.versao === obra.versao && atual.estado === "disponivel") {
        dados.put({ ...atual, estado, bytes: 0, capitulos: [] });
      }
    };
    return pedido;
  });
}

export async function consultarDownloads(params, sinal = AbortSignal.timeout(8000)) {
  const resposta = await fetch(`/api/downloads-piloto?${new URLSearchParams(params)}`, {
    cache: "no-store",
    credentials: "same-origin",
    signal: sinal,
  });
  return { ...await resposta.json(), http: resposta.status };
}

export function respostaDaConta(resposta, conta) {
  return resposta.conta?.usuarioId === conta.usuarioId && resposta.conta.cookie === conta.cookie;
}

export async function conferirObras(conta, contaAtiva = () => true) {
  const copias = await listarObras(conta.usuarioId);
  for (const copia of copias) {
    if (!contaAtiva(conta)) return;
    if (copia.estado !== "disponivel") continue;
    try {
      const resposta = await consultarDownloads({ slug: copia.slug, modo: "estado" });
      if (!contaAtiva(conta) || !respostaDaConta(resposta, conta)) continue;
      if (resposta.http === 403 && resposta.estado === "indisponivel") {
        await invalidarObra(copia, "indisponivel");
      } else if (resposta.http === 200 && resposta.estado === "autorizado") {
        if (resposta.id !== copia.id) await invalidarObra(copia, "indisponivel");
        else if (resposta.versao !== copia.versao) await invalidarObra(copia, "desatualizada");
      }
    } catch {
      // A ausência de uma resposta confirmada conserva a cópia anterior.
    }
  }
}
