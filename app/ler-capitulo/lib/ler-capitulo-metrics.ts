import { supabase } from "../../../lib/supabase/client";
import { carregarMetricasConteudos } from "../../../lib/metricas";
import type { MetricasCapituloLeitor } from "../hooks/use-ler-capitulo-interaction-data";
import type { CapituloLocal } from "./ler-capitulo-work-normalization";

export const metricasCapituloVazias: MetricasCapituloLeitor = {
  totalVisualizacoes: 0,
  totalCurtidas: 0,
  totalSalvos: null,
  totalComentarios: 0,
  curtiu: false,
  salvo: false,
  carregado: false,
};

export function criarMetricasCapituloLocais(
  capitulo: CapituloLocal | null,
  totalComentarios = 0
): MetricasCapituloLeitor {
  if (!capitulo) {
    return metricasCapituloVazias;
  }

  return {
    totalVisualizacoes: Math.max(0, capitulo.visualizacoes || 0),
    totalCurtidas: capitulo.curtiu ? 1 : 0,
    totalSalvos: null,
    totalComentarios,
    curtiu: capitulo.curtiu,
    salvo: capitulo.salvo,
    carregado: false,
  };
}

async function consultarSalvos(id: string) {
  try {
    const { data, error } = await supabase.rpc("leitor_salvos", { p_capitulo: id }).maybeSingle();
    if (!error && data && typeof data.meu === "boolean") return data;
  } catch {
    // O total é independente da consulta compartilhada.
  }
  return null;
}

export async function carregarMetricasCapituloSupabase(
  capitulo: CapituloLocal,
  totalComentariosFallback: number
): Promise<MetricasCapituloLeitor> {
  const capituloId = capitulo.id.trim();

  if (!capituloId) {
    return criarMetricasCapituloLocais(capitulo, totalComentariosFallback);
  }

  const [contrato, salvos] = await Promise.all([
    carregarMetricasConteudos({ capituloIds: [capituloId] }),
    consultarSalvos(capituloId),
  ]);
  const totalSalvos = typeof salvos?.total === "number" && Number.isSafeInteger(salvos.total) && salvos.total >= 0
    ? salvos.total : null;
  const metrica = contrato.capitulos.get(capituloId);

  if (!contrato.carregado || !metrica) {
    return {
      ...criarMetricasCapituloLocais(capitulo, totalComentariosFallback),
      totalSalvos,
      salvo: salvos?.meu ?? capitulo.salvo,
      carregado: true,
    };
  }

  return {
    totalVisualizacoes: metrica.visualizacoes,
    totalCurtidas: metrica.interacoes.curtidas,
    totalSalvos,
    totalComentarios: Math.max(
      metrica.interacoes.comentarios,
      totalComentariosFallback
    ),
    curtiu: metrica.usuario.curtiu,
    salvo: salvos?.meu ?? metrica.usuario.salvou,
    carregado: true,
  };
}

export function formatarContadorCapituloLeitor(valor: number) {
  return Math.max(0, Math.round(valor)).toLocaleString("pt-BR");
}
