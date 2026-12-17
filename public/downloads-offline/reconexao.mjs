import { conferirObras, consultarDownloads, lerSessao } from "./armazenamento.mjs";

let conferindo = false;

async function conferirAoReconectar() {
  if (conferindo || !navigator.onLine) return;
  conferindo = true;
  try {
    if (!(await lerSessao())) return;
    const resposta = await consultarDownloads({});
    if (resposta.http === 200 && resposta.estado === "sessao") {
      await conferirObras(resposta.conta);
    }
  } catch {
    // Uma nova conferência será tentada quando houver conexão.
  } finally {
    conferindo = false;
  }
}

window.addEventListener("online", conferirAoReconectar);
void conferirAoReconectar();
