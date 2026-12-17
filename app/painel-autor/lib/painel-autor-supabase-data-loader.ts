import { supabase } from "../../../lib/supabase/client";
import { criarSlugBase } from "../../../lib/utils";
import { carregarMetricasConteudos } from "../../../lib/metricas";
import { carregarComentariosCapitulosUsuarioPainel } from "./painel-autor-chapter-comments-loader";
import { converterObraSupabaseParaLocalPainel } from "./painel-autor-supabase-work-converter";
import {
  aplicarNomeProfileNasObrasPainel,
  obterNomeProfilePainelAutor,
} from "./painel-autor-profile-utils";
import { carregarProfilePainelAutor } from "./painel-autor-profile-loader";
import {
  filtrarObrasDoUsuarioPainel,
  marcarObrasComDonoPainel,
} from "./painel-autor-ownership-utils";
import { filtrarListaPorObrasDoUsuario } from "./painel-autor-collection-utils";
import { carregarObrasPainelAutorSupabase } from "./painel-autor-supabase-works-loader";
import { carregarCapitulosPainelAutorSupabase } from "./painel-autor-supabase-chapters-loader";
import { prepararEstadoMetricasPainel } from "./painel-autor-metrics-state";
import { mesclarResultadoSupabasePainelAutor } from "./painel-autor-supabase-result-merge";
import { normalizarListaIds } from "./painel-autor-storage-utils";
import { obterResumoAudienciaPainel, type ResumoAudienciaPainel } from "./painel-autor-summary-metrics";
import type { ObraLocal, OrientacoesObraPainel } from "./painel-autor-types";
import { confirmarRascunhosPainel, type ConfirmacaoRascunhosPainel } from "./painel-autor-draft-chapters";

export async function carregarPainelAutorSupabase(
  obrasLocais: ObraLocal[],
  obrasFavoritasLocais: string[],
  obrasConcluidasLocais: string[],
  onRascunhosConfirmados?: (confirmacao: ConfirmacaoRascunhosPainel) => void,
  opcoes: {
    usuarioIdEsperado?: string;
    onFalha?: () => void;
    onOrientacoes?: (dados: ReadonlyMap<string, OrientacoesObraPainel>) => void;
    onResumoAudiencia?: (dados: ResumoAudienciaPainel) => void;
  } = {},
) {
  try {
    const { data: usuarioData } = await supabase.auth.getUser();
    const userId = usuarioData.user?.id || "";

    if (opcoes.usuarioIdEsperado && userId !== opcoes.usuarioIdEsperado) {
      throw new Error("A identidade do carregamento do Painel do Autor mudou.");
    }
    if (!userId) {
      return {
        obras: [],
        favoritas: [],
        concluidas: [],
      };
    }

    const profileAutor = await carregarProfilePainelAutor(userId);
    const nomeProfileAutor = obterNomeProfilePainelAutor(profileAutor);
    const obrasLocaisComDono = marcarObrasComDonoPainel(obrasLocais, userId);
    const obrasLocaisUsuario = aplicarNomeProfileNasObrasPainel(
      filtrarObrasDoUsuarioPainel(obrasLocaisComDono, userId),
      userId,
      nomeProfileAutor
    );
    const obrasFavoritasUsuario = filtrarListaPorObrasDoUsuario(
      obrasFavoritasLocais,
      obrasLocaisUsuario
    );
    const obrasConcluidasUsuario = filtrarListaPorObrasDoUsuario(
      obrasConcluidasLocais,
      obrasLocaisUsuario
    );

    const obrasSupabaseBanco = await carregarObrasPainelAutorSupabase(userId);
    const idsPublicados = obrasSupabaseBanco
      .filter(obra => obra.publicado === true && obra.user_id === userId)
      .map(obra => obra.id);
    const obraIds = obrasSupabaseBanco
      .map((obra) => obra.id)
      .filter((obraId) => Boolean(obraId));

    if (obraIds.length === 0) {
      opcoes.onResumoAudiencia?.(obterResumoAudienciaPainel(idsPublicados));
      return {
        obras: obrasLocaisUsuario,
        favoritas: obrasFavoritasUsuario,
        concluidas: obrasConcluidasUsuario,
      };
    }

    let capitulosConfirmados = false;
    const capitulosSupabaseBanco = await carregarCapitulosPainelAutorSupabase(
      userId,
      obraIds,
      () => { capitulosConfirmados = true; },
    );

    const capituloIds = capitulosSupabaseBanco
      .map((capitulo) => capitulo.id)
      .filter(Boolean);

    const [metricas, comentariosCapitulos] = await Promise.all([
      carregarMetricasConteudos({
        obraIds,
        capituloIds,
      }),
      carregarComentariosCapitulosUsuarioPainel(userId, capituloIds),
    ]);
    const { favoritosSupabase, concluidasSupabase, capitulosSalvos, capitulosCurtidos, progressoPorCapitulo, progressoCarregado, capitulosComMetricas } = prepararEstadoMetricasPainel(metricas);
    const orientacoesPorObra = new Map<string, OrientacoesObraPainel>();
    const obrasSupabase = obrasSupabaseBanco.map((obraBanco, index) => {
      const obraLocal = obrasLocaisUsuario.find((obraAtual) => {
        const slugLocal = obraAtual.slug || criarSlugBase(obraAtual.titulo);
        const slugBanco = obraBanco.slug?.trim() || criarSlugBase(obraBanco.titulo || "");

        return Boolean(obraAtual.id && obraAtual.id === obraBanco.id) ||
          ((!obraAtual.id || !obraBanco.id) && slugLocal === slugBanco);
      });

      const capitulosDaObra = capitulosSupabaseBanco.filter(
        (capitulo) => capitulo.obra_id === obraBanco.id
      );

      const obraNormalizada = converterObraSupabaseParaLocalPainel({
        obraBanco,
        capitulosBanco: capitulosDaObra,
        obraLocal,
        capitulosSalvos,
        capitulosCurtidos,
        progressoPorCapitulo,
        progressoCarregado,
        capitulosComMetricas,
        comentariosCapitulos,
        index,
      });

      const metrica = metricas.obras.get(obraBanco.id);
      if (metricas.carregado && metrica && obraBanco.publicado === true && obraBanco.user_id === userId) {
        const capitulosPublicados = capitulosDaObra.filter(
          capitulo => capitulo.publicado === true && capitulo.user_id === userId,
        );
        orientacoesPorObra.set(obraBanco.id, {
          visualizacoes: metrica.visualizacoes,
          seguidores: metrica.interacoesDiretas.seguidores,
          avaliacoes: metrica.avaliacao.total,
          capitulos: capitulosPublicados.map((capitulo) => {
            const metricaCapitulo = metricas.capitulos.get(capitulo.id);
            return {
              id: capitulo.id,
              titulo: capitulo.titulo?.trim() || "",
              visualizacoes: metricaCapitulo?.obraId === obraBanco.id
                ? metricaCapitulo.visualizacoes
                : null,
            };
          }),
        });
      }

      return {
        ...obraNormalizada,
        totalCurtidasPainel: metrica?.audiencia.curtidoresUnicos || 0,
        totalComentariosPainel: metrica?.audiencia.comentaristasUnicos || 0,
        totalSalvosPainel: metrica?.audiencia.salvadoresUnicos || 0,
        totalSeguidoresPainel: metrica?.interacoesDiretas.seguidores || 0,
      };
    });

    const resultado = mesclarResultadoSupabasePainelAutor({ obrasLocaisUsuario, obrasSupabase, userId, nomeProfileAutor, obrasFavoritasUsuario, obrasConcluidasUsuario, favoritosSupabase, concluidasSupabase });
    if (capitulosConfirmados) {
      onRascunhosConfirmados?.(confirmarRascunhosPainel(userId, obrasSupabaseBanco, capitulosSupabaseBanco));
    }
    if (!capitulosConfirmados || metricas.carregado === false) opcoes.onFalha?.();
    opcoes.onOrientacoes?.(orientacoesPorObra);
    opcoes.onResumoAudiencia?.(
      obterResumoAudienciaPainel(idsPublicados, metricas.carregado ? metricas.obras : undefined),
    );
    return resultado;
  } catch (error) {
    opcoes.onFalha?.();
    console.warn("Não consegui acessar o Supabase no Painel do Autor:", error);

    return {
      obras: obrasLocais,
      favoritas: normalizarListaIds(obrasFavoritasLocais),
      concluidas: normalizarListaIds(obrasConcluidasLocais),
    };
  }
}
