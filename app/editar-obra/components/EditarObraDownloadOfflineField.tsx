import { useEffect, useState } from "react";
import type { HistorietasLanguage } from "../../../lib/i18n";
import { fieldGroupStyle, hintStyle, labelStyle } from "../styles/editar-obra-shared-styles";

type Permissao = { permitido: boolean; elegivel: boolean };

const textos = {
  "pt-BR": {
    rotulo: "Permitir download para leitura offline",
    publicacao: "Disponível para obras públicas de texto com capítulos publicados.",
    explicacao: "A escolha é salva ao marcar ou desmarcar. Se você retirar a permissão, as cópias deixam de abrir quando os leitores se reconectarem.",
    carregando: "Consultando permissão de download…",
    erro: "Não foi possível confirmar a permissão. Reabra a edição para consultar o estado atual.",
    gravando: "Salvando permissão de download…",
    liberado: "Download permitido.",
    revogado: "Permissão de download retirada.",
  },
  en: {
    rotulo: "Allow download for offline reading",
    publicacao: "Available for public text works with published chapters.",
    explicacao: "Your choice is saved when you change it. If you remove permission, readers lose access to downloaded copies when they reconnect.",
    carregando: "Checking download permission…",
    erro: "Download permission could not be confirmed. Reopen the editor to check its current state.",
    gravando: "Saving download permission…",
    liberado: "Downloads allowed.",
    revogado: "Download permission removed.",
  },
  es: {
    rotulo: "Permitir la descarga para lectura sin conexión",
    publicacao: "Disponible para obras públicas de texto con capítulos publicados.",
    explicacao: "Tu elección se guarda al cambiarla. Si retiras el permiso, los lectores perderán acceso a las copias cuando se vuelvan a conectar.",
    carregando: "Consultando el permiso de descarga…",
    erro: "No se pudo confirmar el permiso. Vuelve a abrir el editor para consultar su estado actual.",
    gravando: "Guardando el permiso de descarga…",
    liberado: "Descarga permitida.",
    revogado: "Permiso de descarga retirado.",
  },
};

async function lerPermissao(resposta: Response): Promise<Permissao> {
  if (!resposta.ok) throw new Error("Permissão indisponível.");
  const dado = await resposta.json();
  if (typeof dado?.permitido !== "boolean" || typeof dado.elegivel !== "boolean") {
    throw new Error("Permissão inválida.");
  }
  return dado;
}

export function EditarObraDownloadOfflineField({ obraId, idioma }: { obraId: string; idioma: HistorietasLanguage }) {
  const rota = `/api/downloads-piloto/permissao?${new URLSearchParams({ obraId })}`;
  const [permissao, setPermissao] = useState<Permissao | null>(null);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro" | "gravando" | "liberado" | "revogado">("carregando");
  const t = textos[idioma];

  useEffect(() => {
    const controle = new AbortController();
    void fetch(rota, { cache: "no-store", signal: controle.signal }).then(lerPermissao).then(dado => {
      if (!controle.signal.aborted) {
        setPermissao(dado);
        setEstado("pronto");
      }
    }).catch(() => {
      if (!controle.signal.aborted) setEstado("erro");
    });
    return () => controle.abort();
  }, [rota]);

  async function salvar(permitido: boolean) {
    setEstado("gravando");
    try {
      const resposta = await fetch(rota, {
        method: "PUT",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permitido }),
      });
      const confirmada = await lerPermissao(resposta);
      setPermissao(confirmada);
      setEstado(confirmada.permitido ? "liberado" : "revogado");
    } catch {
      setEstado("erro");
    }
  }

  return (
    <div style={fieldGroupStyle} data-historietas-i18n-ignore="true">
      <label htmlFor="editar-obra-download-offline" style={{ ...labelStyle, display: "flex", gap: 8, alignItems: "center" }}>
        <input id="editar-obra-download-offline" type="checkbox" checked={permissao?.permitido ?? false}
          disabled={!permissao || estado === "gravando" || estado === "erro" || (!permissao.elegivel && !permissao.permitido)}
          aria-describedby="editar-obra-download-offline-ajuda"
          onChange={event => void salvar(event.target.checked)} />
        {t.rotulo}
      </label>
      <p id="editar-obra-download-offline-ajuda" style={hintStyle}>
        {permissao && !permissao.elegivel && !permissao.permitido ? t.publicacao : t.explicacao}
      </p>
      <p role="status" style={hintStyle}>{estado === "pronto" ? "" : t[estado]}</p>
    </div>
  );
}
