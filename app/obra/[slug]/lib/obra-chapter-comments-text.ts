import type { HistorietasLanguage } from "../../../../lib/i18n";

export function textosComentariosCapitulo(idioma: HistorietasLanguage, ordem: string) {
  const numero = ordem.replace(/^0+(?=\d)/, "");
  if (idioma === "en") {
    return {
      titulo: `Chapter ${numero} comments`,
      contagem: (total: number) => total === 1 ? "1 comment" : `${total} comments`,
      erro: "Could not load comments. Close and reopen the panel to try again.",
    };
  }

  if (idioma === "es") {
    return {
      titulo: `Comentarios del capítulo ${numero}`,
      contagem: (total: number) => total === 1 ? "1 comentario" : `${total} comentarios`,
      erro: "No se pudieron cargar los comentarios. Cierra y vuelve a abrir el panel para reintentar.",
    };
  }

  return {
    titulo: `Comentários do capítulo ${numero}`,
    contagem: (total: number) => total === 1 ? "1 comentário" : `${total} comentários`,
    erro: "Não foi possível carregar os comentários. Feche e reabra o painel para tentar novamente.",
  };
}
