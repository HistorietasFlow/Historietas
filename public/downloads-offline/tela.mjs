import { conferirObras, consultarDownloads, excluirObra, lerSessao, listarObras, respostaDaConta, salvarObra, salvarSessao } from "./armazenamento.mjs";

const elemento = id => document.getElementById(id);
const biblioteca = elemento("biblioteca");
const leitor = elemento("leitor");
const aviso = elemento("aviso");
const lista = elemento("obras");
const entrar = elemento("entrar");
const cancelar = elemento("cancelar");
const pedidoInicial = new URL(location.href).searchParams.get("baixar");

let sessao;
let canal;
let sincronizacao;
let download;
let leitura;
let preparouOffline = false;

function decodificarBase64(valor) {
  return new TextDecoder().decode(Uint8Array.from(
    atob(valor.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0),
  ));
}

function sessaoDoCookie(nome) {
  const cookies = new Map(document.cookie.split(";").map(cookie => {
    const [chave, ...valor] = cookie.trim().split("=");
    return [chave, valor.join("=")];
  }));
  let valor = cookies.get(nome);
  if (!valor) {
    valor = "";
    for (let indice = 0; cookies.has(`${nome}.${indice}`); indice += 1) {
      valor += cookies.get(`${nome}.${indice}`);
    }
  }
  try {
    const texto = decodeURIComponent(valor);
    const dados = JSON.parse(texto.startsWith("base64-") ? decodificarBase64(texto.slice(7)) : texto);
    const token = JSON.parse(decodificarBase64(dados.access_token.split(".")[1]));
    return { usuarioId: token.sub, sessionId: token.session_id, cookie: nome };
  } catch {
    return null;
  }
}

function mesmaSessao(primeira, segunda) {
  return Boolean(primeira?.sessionId && primeira.sessionId === segunda?.sessionId &&
    primeira.usuarioId === segunda.usuarioId && primeira.cookie === segunda.cookie);
}

function contaAtiva(esperada) {
  return mesmaSessao(esperada, sessao) && mesmaSessao(esperada, sessaoDoCookie(esperada.cookie));
}

function avisar(mensagem) { aviso.textContent = mensagem; }

function fecharLeitor(moverFoco = false) {
  leitura = undefined;
  biblioteca.hidden = false;
  leitor.hidden = true;
  elemento("texto").textContent = "";
  elemento("capitulo").textContent = "";
  elemento("obra").textContent = "";
  if (moverFoco) elemento("titulo").focus();
}

function esconderContaAnterior() {
  if (sessao && contaAtiva(sessao)) return;
  download?.abort();
  fecharLeitor();
  lista.replaceChildren();
}

function abrirCapitulo(copia, indice) {
  if (!contaAtiva(sessao) || copia.conta !== sessao.usuarioId) {
    esconderContaAnterior();
    return;
  }
  const capitulo = copia.capitulos[indice];
  leitura = { id: copia.id, versao: copia.versao };
  biblioteca.hidden = true;
  leitor.hidden = false;
  elemento("obra").textContent = copia.titulo;
  elemento("capitulo").textContent = capitulo.titulo;
  elemento("texto").textContent = capitulo.texto;
  elemento("anterior").disabled = indice === 0;
  elemento("seguinte").disabled = indice === copia.capitulos.length - 1;
  elemento("anterior").onclick = () => abrirCapitulo(copia, indice - 1);
  elemento("seguinte").onclick = () => abrirCapitulo(copia, indice + 1);
  window.scrollTo(0, 0);
  elemento("capitulo").focus();
}

function botao(rotulo, acao) {
  const controle = document.createElement("button");
  controle.type = "button";
  controle.textContent = rotulo;
  controle.onclick = acao;
  return controle;
}

function tamanho(bytes) {
  const unidade = bytes >= 1024 ** 2 ? ["MB", 1024 ** 2] : ["KB", 1024];
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(bytes / unidade[1])} ${unidade[0]}`;
}

async function mostrarObras(conta) {
  esconderContaAnterior();
  entrar.hidden = contaAtiva(conta);
  if (!contaAtiva(conta)) return;
  const copias = await listarObras(conta.usuarioId);
  if (!contaAtiva(conta)) return;

  if (leitura && !copias.some(copia => copia.id === leitura.id && copia.versao === leitura.versao && copia.estado === "disponivel")) {
    fecharLeitor(true);
    avisar("Este download deixou de estar disponível.");
  }
  const itens = copias.map(copia => {
    const item = document.createElement("li");
    const titulo = document.createElement("h2");
    const detalhes = document.createElement("p");
    const acoes = document.createElement("div");
    titulo.textContent = copia.titulo;
    acoes.className = "acoes";
    if (copia.estado === "disponivel") {
      detalhes.textContent = `${copia.autor} · ${copia.capitulos.length} capítulos · ${tamanho(copia.bytes)} · Disponível offline`;
      acoes.append(botao("Ler offline", () => abrirCapitulo(copia, 0)));
    } else if (copia.estado === "desatualizada") {
      detalhes.textContent = "Há uma versão mais recente da obra.";
      acoes.append(botao("Atualizar download", () => baixar(copia.slug)));
    } else {
      detalhes.textContent = "Download indisponível.";
    }
    acoes.append(botao("Apagar", async () => {
      if (!contaAtiva(conta)) return;
      await excluirObra(conta.usuarioId, copia.id);
      await mostrarObras(conta);
      elemento("titulo").focus();
      avisar("Download apagado.");
    }));
    item.append(titulo, detalhes, acoes);
    return item;
  });
  if (!itens.length) {
    const item = document.createElement("li");
    item.textContent = "Nenhuma obra baixada.";
    itens.push(item);
  }
  lista.replaceChildren(...itens);
}

function acompanharConta(conta) {
  canal?.close();
  canal = new BroadcastChannel(conta.cookie);
  canal.onmessage = () => {
    esconderContaAnterior();
    aoRetomar();
  };
}

function atualizarSessao() {
  esconderContaAnterior();
  sincronizacao ??= sincronizar().finally(() => { sincronizacao = undefined; });
  return sincronizacao;
}

async function sincronizar() {
  let confirmacao;
  if (navigator.onLine) {
    try { confirmacao = await consultarDownloads({}); }
    catch { /* O cookie ainda pode corresponder à sessão offline confirmada. */ }
  }

  if (confirmacao?.http === 200 && confirmacao.estado === "sessao" && confirmacao.conta.cookie) {
    const atual = sessaoDoCookie(confirmacao.conta.cookie);
    if (atual?.sessionId && atual.usuarioId === confirmacao.conta.usuarioId) {
      if (!mesmaSessao(sessao, atual)) {
        lista.replaceChildren();
        fecharLeitor();
        sessao = atual;
        acompanharConta(atual);
        await salvarSessao(atual);
      }
      await conferirObras(atual, contaAtiva);
    }
  } else if (confirmacao?.http === 401 && confirmacao.estado === "sem_sessao") {
    sessao = undefined;
    await salvarSessao(null);
  }
  await mostrarObras(sessao);
  if (!contaAtiva(sessao)) {
    avisar(navigator.onLine ? "Entre na sua conta para acessar os downloads." :
      "Conecte-se à internet e entre na sua conta para acessar os downloads neste aparelho.");
  }
}

async function baixar(slug) {
  if (download || !contaAtiva(sessao)) return;
  if (!navigator.onLine) {
    avisar("Conecte-se à internet para baixar esta obra.");
    return;
  }
  if (!preparouOffline) {
    avisar("Os Downloads offline ainda estão sendo preparados. Reabra a tela e tente novamente.");
    return;
  }
  const conta = sessao;
  const controle = new AbortController();
  download = controle;
  cancelar.hidden = false;
  avisar("Baixando obra…");
  try {
    const resposta = await consultarDownloads({ slug }, controle.signal);
    if (!contaAtiva(conta) || !respostaDaConta(resposta, conta)) {
      throw new Error("Resposta temporariamente indisponível.");
    }
    if (resposta.http === 413 && resposta.estado === "limite_excedido") {
      const limite = new Intl.NumberFormat("pt-BR").format(resposta.limiteBytes / 1_000_000);
      avisar(`Esta obra ultrapassa o limite de ${limite} MB para baixar e ler offline.`);
      return;
    }
    if (resposta.http === 403 && resposta.estado === "indisponivel") {
      await conferirObras(conta, contaAtiva);
      await mostrarObras(conta);
      avisar("Esta obra não está disponível para download.");
      return;
    }
    if (resposta.http !== 200 || resposta.estado !== "completo" ||
      resposta.obra.slug !== slug || !resposta.obra.capitulos?.length) {
      throw new Error("Download incompleto.");
    }
    await salvarObra(conta.usuarioId, resposta.obra, controle.signal);
    await mostrarObras(conta);
    if (contaAtiva(conta)) avisar("Download concluído.");
  } catch (erro) {
    if (!contaAtiva(conta)) return;
    if (controle.signal.aborted && controle.signal.reason?.name === "AbortError") avisar("Download cancelado.");
    else if (erro?.name === "QuotaExceededError") avisar("Espaço insuficiente. Apague um download e tente novamente.");
    else avisar("O download foi interrompido. Tente novamente quando a conexão voltar.");
  } finally {
    download = undefined;
    cancelar.hidden = true;
  }
}

elemento("voltar").onclick = () => fecharLeitor(true);
cancelar.onclick = () => download?.abort();
entrar.href = `/login?redirectTo=${encodeURIComponent(location.pathname === "/" ? "/downloads" : location.pathname + location.search)}`;

function aoRetomar() {
  void atualizarSessao().catch(() => avisar("Os downloads estão temporariamente indisponíveis."));
}

window.addEventListener("online", aoRetomar);
window.addEventListener("focus", aoRetomar);
window.addEventListener("pagehide", () => {
  fecharLeitor();
  lista.replaceChildren();
});
window.addEventListener("pageshow", evento => {
  if (evento.persisted) aoRetomar();
});
window.addEventListener("offline", () => download?.abort(new DOMException("Conexão interrompida.", "NetworkError")));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") aoRetomar();
});

try {
  sessao = await lerSessao();
  if (sessao) acompanharConta(sessao);
  const conferirWorker = () => {
    const url = navigator.serviceWorker?.controller?.scriptURL;
    preparouOffline = Boolean(url && new URL(url).searchParams.get("downloads") === "1");
  };
  conferirWorker();
  navigator.serviceWorker?.addEventListener("controllerchange", conferirWorker);
  if (!preparouOffline && navigator.onLine && navigator.serviceWorker) {
    await navigator.serviceWorker.register("/sw.js?downloads=1", { scope: "/" });
    await navigator.serviceWorker.ready;
    conferirWorker();
  }
  await atualizarSessao();
  if (pedidoInicial && contaAtiva(sessao)) {
    history.replaceState(null, "", "/downloads");
    await baixar(pedidoInicial);
  }
} catch {
  avisar("Não foi possível acessar o armazenamento deste navegador.");
}
