import { useCallback, useEffect, useState } from "react";
import { carregarMetricasConteudos } from "../../../../lib/metricas";
import { idObraSupabaseValido } from "../../../../lib/utils";
import type { CapituloDinamico } from "../lib/obra-reading-utils";

export function useObraChapterCommentCounts(
  obraId: string,
  capitulos: CapituloDinamico[],
  versaoIdentidade: number,
  habilitada: boolean,
) {
  const ids = capitulos.filter(capitulo => capitulo.disponivel && idObraSupabaseValido(capitulo.id))
    .map(capitulo => capitulo.id).join(",");
  const escopo = JSON.stringify([obraId, versaoIdentidade, ids]);
  const [revisao, setRevisao] = useState(0);
  const [consulta, setConsulta] = useState<{ escopo: string; contagens: ReadonlyMap<string, number> }>();

  useEffect(() => {
    if (!habilitada || !obraId || !ids) return;
    let cancelada = false;

    void carregarMetricasConteudos({ capituloIds: ids.split(",") }).then(resultado => {
      if (cancelada) return;
      const contagens = new Map<string, number>();
      if (resultado.carregado) {
        for (const [id, metrica] of resultado.capitulos) {
          if (metrica.obraId === obraId && metrica.comentariosConfirmados != null) {
            contagens.set(id, metrica.comentariosConfirmados);
          }
        }
      }
      setConsulta({ escopo, contagens });
    });

    return () => { cancelada = true; };
  }, [habilitada, obraId, ids, revisao, escopo]);

  const atualizarContagens = useCallback(() => setRevisao(atual => atual + 1), []);
  return { contagens: habilitada && consulta?.escopo === escopo ? consulta.contagens : undefined, atualizarContagens };
}
