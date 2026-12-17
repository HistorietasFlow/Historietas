export type OrigemVisualizacaoObra = "explorar" | "biblioteca";

const parametroOrigem = "origem_visualizacao";
let destinoInterno: string | undefined;

export function normalizarOrigemVisualizacaoObra(valor: unknown): OrigemVisualizacaoObra | null {
  return valor === "explorar" || valor === "biblioteca" ? valor : null;
}

export function adicionarOrigemAoHrefObra(href: string, origem: OrigemVisualizacaoObra) {
  if (!/^\/obra\/[^/?#]+\/?(?:[?#]|$)/.test(href)) return href;

  const url = new URL(href, "https://historietas.invalid");
  url.searchParams.set(parametroOrigem, origem);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function registrarNavegacaoInternaObra(href: string) {
  destinoInterno = new URL(href, window.location.href).href;
}

export function consumirOrigemVisualizacaoObra(): OrigemVisualizacaoObra | null {
  const url = new URL(window.location.href);
  const destino = destinoInterno;
  destinoInterno = undefined;

  const origem = normalizarOrigemVisualizacaoObra(url.searchParams.get(parametroOrigem));
  if (!origem) return null;

  const navegacao = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const referencia = document.referrer ? new URL(document.referrer) : null;
  const aberturaNativa = navegacao?.type === "navigate"
    && navegacao.name.split("#")[0] === url.href.split("#")[0]
    && referencia?.origin === url.origin
    && (origem === "explorar"
      ? referencia.pathname === "/explorar"
      : referencia.pathname === "/perfil-autor" && referencia.searchParams.get("aba") === "biblioteca");
  const navegacaoConfirmada = destino === url.href || aberturaNativa;

  // A categoria vale para esta navegação e não acompanha o endereço compartilhado.
  url.searchParams.delete(parametroOrigem);
  try {
    window.history.replaceState(window.history.state, "", url);
  } catch {
    // Se o navegador bloquear a troca do endereço, a visualização ainda conta.
  }
  return navegacaoConfirmada ? origem : null;
}
