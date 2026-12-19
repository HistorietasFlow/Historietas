import { useEffect, useEffectEvent } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { ComentarioCapituloPublico } from "../components/ler-capitulo-comments-sheet";
import {
  execucaoIdentidadeLeitorEstaAtual,
  type IdentidadeAutenticadaLeitor,
} from "../lib/ler-capitulo-auth-identity";
import { carregarComentariosCapituloSupabase } from "../lib/ler-capitulo-comments-read-loader";
import { aplicarCurtidasComentariosCapitulosLocais } from "../lib/ler-capitulo-local-storage";
import type { CapituloLocal } from "../lib/ler-capitulo-work-normalization";

export type MetricasCapituloLeitor = {
  totalVisualizacoes: number;
  totalCurtidas: number;
  totalSalvos: number | null;
  totalComentarios: number;
  curtiu: boolean;
  salvo: boolean;
  carregado: boolean;
};

type DadosInteracaoCapitulo = {
  comentariosLiberados: boolean;
  capituloAtual: CapituloLocal | null;
  comentariosCapitulo: ComentarioCapituloPublico[];
  usuarioIdLogado: string;
  identidadeDadosAplicada: IdentidadeAutenticadaLeitor | null;
  identidadeAutenticadaLeitorRef: RefObject<IdentidadeAutenticadaLeitor>;
  comentariosCapituloCarregadoIdRef: RefObject<string>;
  curtidaCapituloSalvandoRef: RefObject<boolean>;
  salvoCapituloSalvandoRef: RefObject<boolean>;
  setComentariosCapitulo: Dispatch<SetStateAction<ComentarioCapituloPublico[]>>;
  setComentariosCarregando: Dispatch<SetStateAction<boolean>>;
  setMetricasCapitulo: Dispatch<SetStateAction<MetricasCapituloLeitor>>;
  metricasCapituloVazias: MetricasCapituloLeitor;
  criarMetricasCapituloLocais: (capitulo: CapituloLocal | null, totalComentarios?: number) => MetricasCapituloLeitor;
  carregarMetricasCapituloSupabase: (capitulo: CapituloLocal, totalComentariosFallback: number) => Promise<MetricasCapituloLeitor>;
  atualizarCapitulo: (dados: Partial<CapituloLocal>) => void;
  TABELA_COMENTARIOS_CAPITULOS_CURTIDAS: "comentarios_capitulos_curtidas";
};

export function useLerCapituloInteractionData({
  comentariosLiberados,
  capituloAtual,
  comentariosCapitulo,
  usuarioIdLogado,
  identidadeDadosAplicada,
  identidadeAutenticadaLeitorRef,
  comentariosCapituloCarregadoIdRef,
  curtidaCapituloSalvandoRef,
  salvoCapituloSalvandoRef,
  setComentariosCapitulo,
  setComentariosCarregando,
  setMetricasCapitulo,
  metricasCapituloVazias,
  criarMetricasCapituloLocais,
  carregarMetricasCapituloSupabase,
  atualizarCapitulo,
  TABELA_COMENTARIOS_CAPITULOS_CURTIDAS,
}: DadosInteracaoCapitulo) {
  const atualizarCapituloPorMetricas = useEffectEvent(
    (dados: Partial<CapituloLocal>) => atualizarCapitulo(dados),
  );

  useEffect(() => {
    let cancelado = false;
    const identidadeEsperada = identidadeDadosAplicada;

    function execucaoInteracaoEstaAtual() {
      return Boolean(
        identidadeEsperada &&
        execucaoIdentidadeLeitorEstaAtual({
          cancelada: cancelado,
          identidadeEsperada,
          identidadeAtual: identidadeAutenticadaLeitorRef.current,
        }),
      );
    }

    async function carregarComentariosCapitulo() {
      if (!comentariosLiberados) {
        comentariosCapituloCarregadoIdRef.current = "";
        setComentariosCapitulo([]);
        setComentariosCarregando(false);
        return;
      }
      if (!execucaoInteracaoEstaAtual()) {
        comentariosCapituloCarregadoIdRef.current = "";
        setComentariosCapitulo([]);
        setComentariosCarregando(Boolean(capituloAtual?.id));
        return;
      }

      if (!capituloAtual?.id) {
        window.setTimeout(() => {
          if (execucaoInteracaoEstaAtual()) {
            setComentariosCapitulo([]);
            setComentariosCarregando(false);
          }
        }, 0);
        return;
      }

      const deveExibirCarregamentoInicial =
        comentariosCapituloCarregadoIdRef.current !== capituloAtual.id;

      if (deveExibirCarregamentoInicial) {
        setComentariosCarregando(true);
      }

      const comentarios = await carregarComentariosCapituloSupabase(
        capituloAtual.id,
        usuarioIdLogado,
        {
          aplicarCurtidasComentariosCapitulosLocais,
          TABELA_COMENTARIOS_CAPITULOS_CURTIDAS,
        },
      );

      if (execucaoInteracaoEstaAtual()) {
        comentariosCapituloCarregadoIdRef.current = capituloAtual.id;
        setComentariosCapitulo(comentarios);
        setComentariosCarregando(false);
      }
    }

    void carregarComentariosCapitulo();

    return () => {
      cancelado = true;
    };
    // O ref e os setters pertencem à página e são estáveis; preserva-se a dependência original.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    capituloAtual?.id,
    usuarioIdLogado,
    comentariosLiberados,
    identidadeDadosAplicada,
    identidadeAutenticadaLeitorRef,
  ]);

  useEffect(() => {
    let cancelado = false;
    const identidadeEsperada = identidadeDadosAplicada;

    function execucaoInteracaoEstaAtual() {
      return Boolean(
        identidadeEsperada &&
        execucaoIdentidadeLeitorEstaAtual({
          cancelada: cancelado,
          identidadeEsperada,
          identidadeAtual: identidadeAutenticadaLeitorRef.current,
        }),
      );
    }

    async function carregarMetricasCapituloAtual() {
      if (!execucaoInteracaoEstaAtual()) {
        setMetricasCapitulo((metricasAtuais) => ({
          ...metricasAtuais,
          curtiu: false,
          salvo: false,
          carregado: false,
        }));
        return;
      }

      if (
        curtidaCapituloSalvandoRef.current ||
        salvoCapituloSalvandoRef.current
      ) {
        return;
      }

      if (!capituloAtual) {
        setMetricasCapitulo(metricasCapituloVazias);
        return;
      }

      const metricasLocais = criarMetricasCapituloLocais(capituloAtual, 0);

      setMetricasCapitulo(metricasLocais);

      const metricasReais = await carregarMetricasCapituloSupabase(
        capituloAtual,
        0,
      );

      if (!execucaoInteracaoEstaAtual()) {
        return;
      }

      setMetricasCapitulo((metricasAtuais) => ({
        ...metricasReais,
        totalVisualizacoes: Math.max(
          metricasAtuais.totalVisualizacoes,
          metricasReais.totalVisualizacoes,
        ),
        totalComentarios: Math.max(
          metricasAtuais.totalComentarios,
          metricasReais.totalComentarios,
        ),
      }));

      if (
        metricasReais.curtiu !== capituloAtual.curtiu ||
        metricasReais.salvo !== capituloAtual.salvo
      ) {
        atualizarCapituloPorMetricas({
          curtiu: metricasReais.curtiu,
          salvo: metricasReais.salvo,
        });
      }
    }

    void carregarMetricasCapituloAtual();

    return () => {
      cancelado = true;
    };
    // Helpers de módulo, refs e setters são estáveis; preservam-se as dependências originais.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    capituloAtual,
    usuarioIdLogado,
    identidadeDadosAplicada,
    identidadeAutenticadaLeitorRef,
  ]);

  useEffect(() => {
    if (
      !capituloAtual?.id ||
      comentariosCapituloCarregadoIdRef.current !== capituloAtual.id ||
      !identidadeDadosAplicada ||
      !execucaoIdentidadeLeitorEstaAtual({
        cancelada: false,
        identidadeEsperada: identidadeDadosAplicada,
        identidadeAtual: identidadeAutenticadaLeitorRef.current,
      })
    ) {
      return;
    }

    setMetricasCapitulo((metricasAtuais) => {
      const totalComentarios = Math.max(
        metricasAtuais.totalComentarios,
        comentariosCapitulo.length,
      );

      if (totalComentarios === metricasAtuais.totalComentarios) {
        return metricasAtuais;
      }

      return {
        ...metricasAtuais,
        totalComentarios,
      };
    });
  }, [
    capituloAtual?.id,
    comentariosCapitulo,
    comentariosCapituloCarregadoIdRef,
    identidadeDadosAplicada,
    identidadeAutenticadaLeitorRef,
    setMetricasCapitulo,
  ]);
}
